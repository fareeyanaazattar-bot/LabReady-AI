import { NextResponse } from "next/server";

import {
  ASSISTANT_INSTRUCTIONS,
  buildChatRequest,
  callResponses,
  notConfiguredError,
  type ChatTurn,
} from "@/lib/ai/adaption";
import { readAiConfig } from "@/lib/ai/config";
import { NO_LIVE_RESEARCH_NOTE } from "@/lib/ai/sources";

/**
 * One conversational turn against the configured provider.
 *
 * The key is read here, on the server, and never leaves this file. The client
 * sends a question and the recent turns; it receives text and validated
 * citations.
 *
 * The route is **inert until a key is deliberately added**: `callResponses`
 * refuses when the app is not configured, so an unconfigured deployment returns
 * a 503 with the reason instead of reaching for the network. That is the only
 * outcome this deployment can currently produce, and it is the honest one.
 *
 * Deliberate choices:
 *
 * - **Bounded input.** The turn count, each turn's length and the total are
 *   capped, so a long conversation cannot become an unbounded request or an
 *   unbounded bill.
 * - **`store: false`.** Nothing of the student's is retained provider-side.
 * - **No arithmetic.** The system instructions forbid presenting a computed
 *   value as measured data, and the deterministic engine remains the only source
 *   of a number the app displays as an answer.
 */

/** Turns kept for context. Older turns are dropped, not summarised. */
const MAX_TURNS = 12;

/** Characters per turn, and in total. */
const MAX_TURN_CHARS = 2000;
const MAX_TOTAL_CHARS = 12000;

function badRequest(message: string) {
  return NextResponse.json({ error: "bad_request", message }, { status: 400 });
}

function asTurns(value: unknown): ChatTurn[] | null {
  if (!Array.isArray(value)) return null;

  const turns: ChatTurn[] = [];
  for (const item of value.slice(-MAX_TURNS)) {
    if (typeof item !== "object" || item === null) return null;
    const record = item as Record<string, unknown>;
    const role = record.role === "assistant" ? "assistant" : record.role === "user" ? "user" : null;
    const content = typeof record.content === "string" ? record.content.trim() : "";
    if (role === null || content.length === 0) return null;
    turns.push({ role, content: content.slice(0, MAX_TURN_CHARS) });
  }

  return turns;
}

export async function POST(request: Request) {
  const config = readAiConfig();

  // Checked before the body is even parsed: an unconfigured app has nothing to
  // say about a question, and saying that plainly is the whole answer.
  if (!config.configured) {
    const error = notConfiguredError(config.reason);
    return NextResponse.json(
      {
        error: error.code,
        message: error.message,
        live: false,
        note: NO_LIVE_RESEARCH_NOTE,
      },
      { status: error.status },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return badRequest("The request body was not valid JSON.");
  }

  const record = typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : {};
  const turns = asTurns(record.messages);

  if (turns === null || turns.length === 0) {
    return badRequest("Send at least one message with a role and non-empty content.");
  }

  if (turns[turns.length - 1].role !== "user") {
    return badRequest("The last message must be from the user.");
  }

  const total = turns.reduce((sum, turn) => sum + turn.content.length, 0);
  if (total > MAX_TOTAL_CHARS) {
    return badRequest("That conversation is too long to send. Start a new one or shorten it.");
  }

  const body = buildChatRequest({
    model: config.model,
    messages: turns,
    instructions: ASSISTANT_INSTRUCTIONS,
    // Web search is offered so a question needing a source can be cited. The
    // dataset is added only when one is configured, so an unindexed dataset is
    // not silently requested.
    tools: {
      webSearch: config.webSearch,
      datasetIds: config.datasetId ? [config.datasetId] : [],
    },
    metadata: { app: "labready-ai", surface: "assistant" },
  });

  const outcome = await callResponses(body, config, process.env.ADAPTION_API_KEY);

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error.code, message: outcome.error.message, live: true },
      { status: outcome.error.status },
    );
  }

  return NextResponse.json(
    {
      live: true,
      text: outcome.response.text,
      sources: outcome.response.sources,
      // Dataset rows the answer drew on. They carry no URL, so the client shows
      // them as citations rather than links.
      citations: outcome.response.citations,
      responseId: outcome.response.responseId,
      incomplete: outcome.response.incompleteReason,
      // Reported so the cost of a call is visible rather than mysterious.
      usage: outcome.response.usage,
      note: config.webSearch
        ? "Answered by the configured model, which may search the web. Check any citation before relying on it."
        : NO_LIVE_RESEARCH_NOTE,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
