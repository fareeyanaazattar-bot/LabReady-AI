import { normaliseCitations, sourceHost, validateSourceUrl } from "@/lib/ai/sources";
import type { DatasetCitation } from "@/lib/ai/sources";
import type { AnswerBlock, AssistantAnswer } from "./types";

/**
 * The client half of the live provider.
 *
 * The chat interface and `POST /api/ai/chat` were built in the same phase and
 * never met: the route existed and answered 503, and the component computed
 * every reply locally, so adding a key would have changed nothing on screen.
 * This file is the missing connection, and it is deliberately thin — it does
 * three things and nothing else:
 *
 * - asks the server whether a provider is configured;
 * - sends a conversation to it and reads back text plus validated citations;
 * - turns that text into the same `AnswerBlock` union every other answer uses,
 *   so the rendering path is shared rather than forked.
 *
 * It runs in the browser, so it holds no key and could not read one. The
 * route is the only thing that touches `process.env`.
 *
 * Nothing here invents an answer. A failure becomes a message the student can
 * read, never a plausible-looking substitute.
 */

/* -------------------------------------------------------------------------- */
/* Shapes                                                                      */
/* -------------------------------------------------------------------------- */

export type LiveSource = { url: string; title: string; host: string };

/** The subset of `GET /api/ai/status` this module needs. */
export type LiveStatus = {
  configured: boolean;
  model: string;
  webSearch: boolean;
};

export type LiveUsage = {
  inputTokens: number | null;
  outputTokens: number | null;
  /** What the provider charged, as it reported it. Never estimated here. */
  cost: number | null;
};

export type LiveAnswerResult =
  | {
      ok: true;
      text: string;
      sources: readonly LiveSource[];
      /** Dataset rows cited. Absent from a response that cited none. */
      citations?: readonly DatasetCitation[];
      note: string;
      usage: LiveUsage;
    }
  | {
      ok: false;
      code: string;
      message: string;
      /** True when trying the same question again could plausibly work. */
      retryable: boolean;
    };

/** One turn as the route expects it. */
export type LiveTurn = { role: "user" | "assistant"; content: string };

export const LIVE_PROVENANCE =
  "Answers come from LabReady AI's own content first; when it has nothing defensible, the configured model is asked and any citation it returns is checked before display.";

export const LIVE_WELCOME_BODY =
  "I answer from LabReady AI's own content — the calculator engine, the ten experiments, the thirteen circuits, the 83 viva questions and the 24 troubleshooting flows. When the knowledge base has nothing defensible to say, the configured model is asked instead, and every answer says which produced it. I will still tell you when I do not know.";

/* -------------------------------------------------------------------------- */
/* Status                                                                      */
/* -------------------------------------------------------------------------- */

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

/**
 * Ask the server whether a provider is configured.
 *
 * Returns `null` when the question cannot be answered — the route is missing,
 * the network is down, or the body is not what we expect. `null` means "treat
 * this as a knowledge-base-only session", which is the safe direction: it never
 * turns a broken status check into a promise of live answers.
 */
export async function readAiStatus(signal?: AbortSignal): Promise<LiveStatus | null> {
  try {
    const response = await fetch("/api/ai/status", {
      method: "GET",
      headers: { Accept: "application/json" },
      signal,
    });
    if (!response.ok) return null;

    const payload = asRecord(await response.json());
    if (!payload) return null;

    return {
      configured: payload.configured === true,
      model: typeof payload.model === "string" ? payload.model : "",
      webSearch: payload.webSearch === true,
    };
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/* Sending                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Keep only citations that are genuinely clickable web pages.
 *
 * The route already validates, but a client that renders a link is the last
 * place to refuse `javascript:` — so it is checked twice on purpose.
 */
export function normaliseLiveSources(raw: unknown): LiveSource[] {
  if (!Array.isArray(raw)) return [];

  const seen = new Set<string>();
  const sources: LiveSource[] = [];

  for (const item of raw) {
    if (sources.length >= 8) break;
    const record = asRecord(item);
    if (!record || typeof record.url !== "string") continue;

    const validated = validateSourceUrl(record.url);
    if (!validated.ok) continue;

    const key = validated.url.toString();
    if (seen.has(key)) continue;
    seen.add(key);

    const title = typeof record.title === "string" ? record.title.trim() : "";
    sources.push({
      url: key,
      title: title.length > 0 ? title.slice(0, 200) : sourceHost(validated.url),
      host: sourceHost(validated.url),
    });
  }

  return sources;
}

function readUsage(raw: unknown): LiveUsage {
  const record = asRecord(raw);
  const number = (value: unknown): number | null =>
    typeof value === "number" && Number.isFinite(value) ? value : null;

  return {
    inputTokens: number(record?.inputTokens),
    outputTokens: number(record?.outputTokens),
    cost: number(record?.cost),
  };
}

/**
 * Send one conversation to the server and read back an answer.
 *
 * The whole history is sent rather than a `previous_response_id`, because the
 * project asks the provider not to retain anything (`store: false`), so there
 * is no server-side thread to continue. Conversation context therefore lives in
 * the transcript the student can already see — which is also the only thing
 * saved to this browser.
 */
export async function askLiveAssistant(
  turns: readonly LiveTurn[],
  signal?: AbortSignal,
): Promise<LiveAnswerResult> {
  let response: Response;
  try {
    response = await fetch("/api/ai/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ messages: turns }),
      signal,
    });
  } catch {
    return {
      ok: false,
      code: "network",
      message:
        "The assistant could not reach the server. Check the connection and try again — nothing was answered rather than guessed.",
      retryable: true,
    };
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  const record = asRecord(payload);

  if (!response.ok) {
    const code = typeof record?.error === "string" ? record.error : "provider_error";
    const message =
      typeof record?.message === "string" && record.message.trim().length > 0
        ? record.message.trim()
        : "The assistant could not answer that. Nothing was displayed rather than a guess.";

    return {
      ok: false,
      code,
      message,
      retryable: code === "rate_limited" || code === "timeout" || code === "network",
    };
  }

  const text = typeof record?.text === "string" ? record.text.trim() : "";
  if (text.length === 0) {
    return {
      ok: false,
      code: "malformed",
      message:
        "The provider returned no answer text. Nothing was displayed rather than a guess.",
      retryable: false,
    };
  }

  return {
    ok: true,
    text,
    sources: normaliseLiveSources(record?.sources),
    citations: normaliseCitations(Array.isArray(record?.citations) ? record.citations : []),
    note: typeof record?.note === "string" ? record.note.trim() : "",
    usage: readUsage(record?.usage),
  };
}

/* -------------------------------------------------------------------------- */
/* Turning text into blocks                                                    */
/* -------------------------------------------------------------------------- */

const BULLET = /^[-*•]\s+/;
const NUMBERED = /^\d+[.)]\s+/;
const FENCE = /^\s*```\s*([\w+-]+)?\s*$/;
const HEADING = /^\s*(#{1,6})\s+(.+?)\s*#*\s*$/;
const HORIZONTAL_RULE = /^\s*(?:(?:-\s*){3,}|(?:\*\s*){3,}|(?:_\s*){3,})$/;

function flushTextSegment(text: string, blocks: AnswerBlock[]) {
  for (const chunk of text.split(/\n\s*\n/)) {
    const paragraph = chunk.trim();
    if (paragraph.length === 0) continue;

    const rawLines = paragraph.split(/\r?\n/).filter((line) => !HORIZONTAL_RULE.test(line));
    const lines = rawLines.map((line) => line.trim()).filter((line) => line.length > 0);
    if (lines.length === 0) continue;

    const heading = lines[0].match(HEADING);
    if (heading) {
      blocks.push({
        kind: "heading",
        level: Math.min(heading[1].length + 1, 4) as 2 | 3 | 4,
        text: heading[2].trim(),
      });
      lines.shift();
      if (lines.length === 0) continue;
    }

    const bullets = lines.filter((line) => BULLET.test(line));
    const numbered = lines.filter((line) => NUMBERED.test(line));

    if (lines.length >= 2 && bullets.length === lines.length) {
      blocks.push({
        kind: "list",
        items: bullets.map((line) => line.replace(BULLET, "")),
      });
      continue;
    }

    if (lines.length >= 2 && numbered.length === lines.length) {
      blocks.push({
        kind: "list",
        ordered: true,
        items: numbered.map((line) => line.replace(NUMBERED, "")),
      });
      continue;
    }

    blocks.push({ kind: "paragraph", text: lines.join("\n") });
  }
}

/**
 * Split a model's plain text into the block union the UI already renders.
 *
 * No Markdown library and no `dangerouslySetInnerHTML`: the model's output is
 * untrusted text, and the design system decides what a list or a formula looks
 * like. A paragraph is a paragraph, a run of `-` lines is a list, and anything
 * stranger stays a paragraph — which is safe, not clever.
 */
export function textToBlocks(text: string): AnswerBlock[] {
  const trimmed = text.trim();
  if (trimmed.length === 0) return [];

  const blocks: AnswerBlock[] = [];

  let textLines: string[] = [];
  let codeLines: string[] | null = null;
  let codeLanguage: string | undefined;

  const flushText = () => {
    if (textLines.length > 0) flushTextSegment(textLines.join("\n"), blocks);
    textLines = [];
  };

  const flushCode = () => {
    if (codeLines !== null) {
      blocks.push({ kind: "code", language: codeLanguage, text: codeLines.join("\n") });
      codeLines = null;
      codeLanguage = undefined;
    }
  };

  for (const line of trimmed.split(/\r?\n/)) {
    const fence = line.match(FENCE);
    if (fence) {
      if (codeLines === null) {
        flushText();
        codeLines = [];
        codeLanguage = fence[1];
      } else {
        flushCode();
      }
      continue;
    }

    if (codeLines !== null) codeLines.push(line);
    else textLines.push(line);
  }

  flushText();
  flushCode();

  return blocks.length > 0 ? blocks : [{ kind: "paragraph", text: trimmed }];
}

/**
 * A live answer, shaped like every other answer.
 *
 * The headline states who wrote it. A student should never have to guess
 * whether a sentence came from the catalogues or from a model.
 */
export function liveAnswer(result: Extract<LiveAnswerResult, { ok: true }>): AssistantAnswer {
  const blocks: AnswerBlock[] = textToBlocks(result.text);
  const citations = result.citations ?? [];

  if (result.sources.length > 0) {
    blocks.push({ kind: "sources", items: result.sources });
  }

  // A dataset citation is a real row the answer drew on, so it is shown even
  // though there is no URL to link to. Only when nothing at all was cited does
  // the answer admit it.
  if (citations.length > 0) {
    blocks.push({ kind: "citations", title: "Dataset rows cited", items: citations });
  }

  if (result.sources.length === 0 && citations.length === 0) {
    blocks.push({
      kind: "notice",
      tone: "info",
      text: "No sources were returned with this answer, so treat it as the assistant's explanation rather than a cited fact.",
    });
  }

  return {
    intent: "live",
    headline: "Answered by the configured model",
    blocks,
    sources: [],
    followUps: [],
  };
}

/** A failure, shown as an answer so the transcript stays in order. */
export function failedAnswer(message: string): AssistantAnswer {
  return {
    intent: "live",
    headline: "No answer",
    blocks: [{ kind: "notice", tone: "warn", text: message }],
    sources: [],
    followUps: [],
    unresolved: true,
  };
}

/**
 * Flatten an answer back to text, for the history the route receives.
 *
 * A model needs the previous answer as a string, not as blocks. Only the parts
 * that carry meaning are kept; a citation list is not a claim the model made,
 * so it is left out.
 */
export function answerToText(answer: AssistantAnswer): string {
  return answer.blocks
    .map((block) => {
      switch (block.kind) {
        case "paragraph":
          return block.text;
        case "heading":
          return block.text;
        case "code":
          return block.text;
        case "list":
          return block.items.join("\n");
        case "formula":
          return block.expression;
        case "notice":
          return block.text;
        case "values":
          return block.items.map((item) => `${item.label}: ${item.formatted}`).join("\n");
        case "working":
          return block.steps.map((step) => `${step.formula} → ${step.result}`).join("\n");
        case "viva":
          return block.items.map((item) => `${item.question} ${item.answer}`).join("\n");
        default:
          return "";
      }
    })
    .filter((part) => part.length > 0)
    .join("\n\n");
}
