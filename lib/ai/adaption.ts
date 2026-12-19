import { ADAPTION_BASE_URL, DEFAULT_MODEL, type AiConfig } from "./config";
import {
  normaliseCitations,
  normaliseSources,
  type DatasetCitation,
  type WebSource,
} from "./sources";

/**
 * The Adaption Responses API adapter.
 *
 * Everything except `callResponses` is a pure function over plain data, so the
 * request body and the response parsing — the two places a provider integration
 * actually goes wrong — are covered by tests without a network, a key or a
 * credit.
 *
 * `callResponses` is the only function in the project that can spend money. It
 * is exported for the route handlers and nothing else imports it. It refuses to
 * run when `config.configured` is false, so the code path is inert until a key
 * is deliberately added.
 *
 * Request shapes here are taken from the published reference, not inferred:
 * `model` + `input`, the hosted tools `{"type":"web_search"}` and
 * `{"type":"file_search","dataset_ids":[...]}`, `store` (which Adaption
 * defaults to **false**, unlike OpenAI), `previous_response_id`, and a response
 * carrying `output_text`, `output[].content[].annotations`, `usage.cost` and
 * `incomplete_details`.
 */

/* -------------------------------------------------------------------------- */
/* Request                                                                     */
/* -------------------------------------------------------------------------- */

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type ToolRequest = {
  /** Search the public web and cite the pages used. */
  webSearch?: boolean;
  /** Ground the answer in these adapted datasets. */
  datasetIds?: readonly string[];
};

export type ChatRequestInput = {
  model?: string;
  /** The conversation so far, oldest first. The last turn must be the question. */
  messages: readonly ChatTurn[];
  instructions?: string;
  tools?: ToolRequest;
  /** Cap on tool calls, so a model cannot loop. */
  maxToolCalls?: number;
  metadata?: Record<string, string>;
};

/** The exact JSON body sent to `POST /responses`. */
export function buildChatRequest(input: ChatRequestInput): Record<string, unknown> {
  const tools: Record<string, unknown>[] = [];

  if (input.tools?.webSearch) {
    tools.push({ type: "web_search" });
  }

  const datasetIds = (input.tools?.datasetIds ?? []).filter((id) => id.trim().length > 0);
  if (datasetIds.length > 0) {
    tools.push({ type: "file_search", dataset_ids: [...datasetIds] });
  }

  const body: Record<string, unknown> = {
    model: input.model ?? DEFAULT_MODEL,
    input: input.messages.map((turn) => ({ role: turn.role, content: turn.content })),
    // Adaption does not retain responses unless asked. Not retaining means
    // nothing of the student's is stored on the provider's side.
    store: false,
  };

  if (input.instructions && input.instructions.trim().length > 0) {
    body.instructions = input.instructions.trim();
  }
  if (tools.length > 0) {
    body.tools = tools;
    // Bounded: the model may search, but it cannot search forever.
    body.max_tool_calls = input.maxToolCalls ?? 3;
  }
  if (input.metadata) body.metadata = input.metadata;

  return body;
}

/** The instructions every assistant call carries. Shared so it cannot drift. */
export const ASSISTANT_INSTRUCTIONS = [
  "You are LabReady AI, a study companion for undergraduate electronics and electrical engineering students.",
  "Answer in plain, technically correct English. Show formulas with their symbols and SI units.",
  "Answer the exact question that was asked. Do not substitute a related topic you happen to know more about — if the student asks about high-pass and low-pass filters, answer about filters, not about rectifiers or amplifiers.",
  "Excerpts returned by file_search may be only loosely related to the question. Use an excerpt only when it directly supports the answer, and ignore the rest. Never pad an answer with unrelated retrieved material just because it was returned.",
  "If no retrieved excerpt is relevant, answer from general engineering knowledge and say so explicitly — for example 'This is not covered by the project dataset; here is the general explanation.' Make it clear which parts of an answer came from the dataset and which are general knowledge.",
  "Cite only sources you were actually given in this conversation. Never invent a citation, URL, dataset row or reference, and never claim the dataset says something it does not.",
  "Never invent component specifications, measured values, or references. If you are not sure, say so plainly.",
  "Never present a calculation as measured data. If you compute a value, say it is calculated.",
  "Do not give instructions for working on live or mains circuits. Tell the student to switch off, isolate, and work under supervision.",
  "Speak like a patient engineering tutor, not a report generator. For a simple question, answer in one to three natural paragraphs with no heading, list, table, separator or restatement of the question.",
  "Use a short heading only when it genuinely separates distinct parts of a detailed explanation. Use bullets or numbered steps only for a small set of actions, comparisons or a procedure; do not turn every sentence into a list.",
  "Do not use horizontal rules or Markdown tables. For comparisons, use a compact sentence or a short list unless a structured table is essential and explicitly requested.",
  "If an engineering term is genuinely ambiguous, ask one concise clarification question instead of answering several unrelated interpretations. Prefer the electronics/ECE meaning when the context is an ECE lab.",
  "Keep formulas, mathematical notation, units and code accurate. Put multi-line code in a fenced code block and keep detailed experiment procedures structured when that improves safety or readability.",
].join(" ");

/* -------------------------------------------------------------------------- */
/* Response                                                                    */
/* -------------------------------------------------------------------------- */

/** A response, reduced to what the app can actually display. */
export type ParsedResponse = {
  /** The text the model produced. Empty when it produced none. */
  text: string;
  /** Validated web citations. Empty when the model cited nothing usable. */
  sources: WebSource[];
  /**
   * Dataset rows the answer drew on. Empty when `file_search` returned nothing
   * or was not offered. Kept apart from `sources` because these have no URL.
   */
  citations: DatasetCitation[];
  /** The provider's id, for `previous_response_id` continuation. */
  responseId: string | null;
  /** Set when the provider stopped early. */
  incompleteReason: string | null;
  usage: {
    inputTokens: number | null;
    outputTokens: number | null;
    /** What the call cost, as the provider reported it. Never estimated here. */
    cost: number | null;
  };
};

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function asString(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function textFromContent(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (!Array.isArray(value)) return [];

  return value.flatMap((part) => {
    const record = asRecord(part);
    if (!record) return [];
    if (typeof record.text === "string") return [record.text];
    if (typeof record.output_text === "string") return [record.output_text];
    return [];
  });
}

/**
 * Extract visible assistant text when a gateway omits the convenience
 * `output_text` field. The documented Responses shape stores it on message
 * content parts, while compatible gateways may return a chat-completions-like
 * message or a plain `text`/`answer` field.
 */
function responseText(root: Record<string, unknown> | null, output: unknown[]): string {
  const direct = [root?.output_text, root?.text, root?.answer]
    .find((value) => typeof value === "string" && value.trim().length > 0);
  if (typeof direct === "string") return direct.trim();

  const responseParts = output.flatMap((item) => {
    const record = asRecord(item);
    if (!record || record.type === "reasoning") return [];
    return textFromContent(record.content);
  });
  if (responseParts.length > 0) return responseParts.join("\n").trim();

  const message = asRecord(root?.message);
  const messageText = textFromContent(message?.content);
  if (messageText.length > 0) return messageText.join("\n").trim();

  const choices = asArray(root?.choices);
  const choiceParts = choices.flatMap((choice) => {
    const record = asRecord(choice);
    const choiceMessage = asRecord(record?.message);
    return textFromContent(choiceMessage?.content);
  });
  return choiceParts.join("\n").trim();
}

/**
 * Pull citations out of the response.
 *
 * Citations arrive as `annotations` on an output text item. A model may also
 * mention URLs in prose; those are deliberately **not** harvested, because a URL
 * in a sentence has not been checked by the search tool and is exactly the kind
 * of thing that gets invented. Only annotations from a real `web_search` call
 * are treated as sources.
 */
function annotationsOf(output: unknown[]): Record<string, unknown>[] {
  const found: Record<string, unknown>[] = [];

  for (const item of output) {
    const record = asRecord(item);
    if (!record) continue;

    for (const part of asArray(record.content)) {
      const content = asRecord(part);
      if (!content) continue;

      for (const annotation of asArray(content.annotations)) {
        const entry = asRecord(annotation);
        if (!entry) continue;
        // Kept whole: a web citation carries a URL, a `file_citation` carries a
        // dataset row and no URL at all, so the two are split downstream rather
        // than collapsed here.
        found.push(entry);
      }
    }
  }

  return found;
}

/**
 * Parse a response body.
 *
 * Tolerant by design: a provider that changes shape, returns `output` without
 * `output_text`, or omits `usage` must produce a usable answer or a clear
 * failure — never a crash and never an invented value.
 */
export function parseResponse(payload: unknown): ParsedResponse {
  const root = asRecord(payload);
  const output = asArray(root?.output);

  const text = responseText(root, output);
  const usage = asRecord(root?.usage);
  const incomplete = asRecord(root?.incomplete_details);
  const annotations = annotationsOf(output);

  return {
    text,
    sources: normaliseSources(
      annotations.map((annotation) => {
        const urlCitation = asRecord(annotation.url_citation);
        return {
          url: annotation.url ?? annotation.uri ?? urlCitation?.url,
          title: annotation.title ?? urlCitation?.title,
        };
      }),
    ),
    citations: normaliseCitations(annotations),
    responseId: asString(root?.id) || null,
    incompleteReason: asString(incomplete?.reason) || null,
    usage: {
      inputTokens: asNumber(usage?.input_tokens),
      outputTokens: asNumber(usage?.output_tokens),
      cost: asNumber(usage?.cost),
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Errors                                                                      */
/* -------------------------------------------------------------------------- */

export type AiErrorCode =
  | "not_configured"
  | "unauthorized"
  | "forbidden"
  | "rate_limited"
  | "provider_error"
  | "malformed"
  | "timeout"
  | "network";

/** A failure the UI can render. `message` is written for a student. */
export type AiError = {
  code: AiErrorCode;
  /** HTTP status the route should return. */
  status: number;
  message: string;
  /** Whether trying again later could help. */
  retryable: boolean;
};

export function aiError(code: AiErrorCode, status: number, message: string): AiError {
  return { code, status, message, retryable: code === "rate_limited" || code === "timeout" || code === "network" };
}

/** The failure returned whenever the provider is not set up. */
export function notConfiguredError(reason: string): AiError {
  return aiError(
    "not_configured",
    503,
    reason.length > 0
      ? reason
      : "No AI provider is configured, so this answer comes from LabReady AI's own content only.",
  );
}

/** Map an HTTP failure from the provider onto something a student can read. */
export function errorFromStatus(status: number, detail?: string): AiError {
  void detail;

  if (status === 401) {
    return aiError("unauthorized", 502, "The AI provider rejected the server configuration. Check the API key and try again.");
  }
  if (status === 403) {
    return aiError("forbidden", 502, "The AI provider refused this request. Check the account permissions and try again.");
  }
  if (status === 429) {
    return aiError("rate_limited", 429, "The AI provider is busy. Try again shortly.");
  }
  if (status >= 500) {
    return aiError("provider_error", 502, "The AI provider could not complete the request. Try again later.");
  }
  return aiError("provider_error", 502, "The AI provider refused the request. Check the question and try again.");
}

/* -------------------------------------------------------------------------- */
/* The call                                                                    */
/* -------------------------------------------------------------------------- */

/** How long a call may take before it is abandoned. */
export const REQUEST_TIMEOUT_MS = 45_000;
// Keep this below the route's 180-second Vercel maxDuration so a slow provider
// produces a useful 504 response instead of the platform terminating the call.
export const RESEARCH_TIMEOUT_MS = 150_000;

/**
 * Image analysis takes longer than a text turn: the model reads every
 * photograph before it writes anything, and a four-image request measured at
 * roughly three times a text call. The cap is raised for that path only, so the
 * chat route keeps its tighter bound.
 */
export const VISION_TIMEOUT_MS = 120_000;

export type CallOptions = {
  /** Overrides `REQUEST_TIMEOUT_MS`. Used by the image route. */
  timeoutMs?: number;
};

export type CallOutcome =
  | { ok: true; response: ParsedResponse }
  | { ok: false; error: AiError };

/**
 * POST a body to the provider.
 *
 * The only function here that touches the network, and the only one that can
 * spend a credit. It refuses outright when the app is not configured, which is
 * checked before any request is built — so an unconfigured deployment cannot
 * accidentally make one.
 */
export async function callResponses(
  body: Record<string, unknown>,
  config: AiConfig,
  apiKey: string | undefined,
  options?: CallOptions,
): Promise<CallOutcome> {
  if (!config.configured) return { ok: false, error: notConfiguredError(config.reason) };

  const key = typeof apiKey === "string" ? apiKey.trim() : "";
  if (key.length === 0) return { ok: false, error: notConfiguredError(config.reason) };

  let res: Response;
  try {
    res = await fetch(`${ADAPTION_BASE_URL}/responses`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(options?.timeoutMs ?? REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut = error instanceof Error && error.name === "TimeoutError";
    return {
      ok: false,
      error: timedOut
        ? aiError("timeout", 504, "The provider did not answer in time. Try again.")
        : aiError("network", 502, "The provider could not be reached from this server."),
    };
  }

  const raw = await res.text().catch(() => "");
  let payload: unknown = null;
  try {
    payload = raw.length > 0 ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }

  if (!res.ok) {
    const root = asRecord(payload);
    const detail = asString(asRecord(root?.error)?.message) || asString(root?.message) || raw;
    return { ok: false, error: errorFromStatus(res.status, detail) };
  }

  const response = parseResponse(payload);
  if (response.text.length === 0) {
    return {
      ok: false,
      error: aiError(
        "malformed",
        502,
        "The provider returned no answer text. Nothing was displayed rather than a guess.",
      ),
    };
  }

  return { ok: true, response };
}
