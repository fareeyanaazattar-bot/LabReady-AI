import { NextResponse } from "next/server";

import {
  buildChatRequest,
  callResponses,
  notConfiguredError,
  RESEARCH_TIMEOUT_MS,
} from "@/lib/ai/adaption";
import { readAiConfig } from "@/lib/ai/config";
import { researchToResult, type RawResearch } from "@/lib/ai/research";
import { CIRCUITS } from "@/lib/circuits";

// Research includes a hosted web-search step and can take longer than a normal
// assistant turn. The Vercel deployment uses Fluid Compute, whose configured
// limit for this route is three minutes; the provider call has its own shorter
// timeout so the route can return a structured error before that limit.
export const maxDuration = 180;

/**
 * Research one engineering experiment from the public web.
 *
 * Returns a **draft for review** — never a saved experiment. The route has no
 * access to storage at all, which is what makes "do not publish unreviewed
 * imports" a structural fact: even if the model returned something perfect,
 * this handler could not put it in the library. The student's save is the only
 * write path, and it goes through the existing form.
 *
 * Like the chat route it is inert without a key: `callResponses` refuses, and
 * the handler returns 503 with the reason before any request is built.
 *
 * The prompt is written to make fabrication the hardest thing to do: sections
 * the model cannot support must come back empty, observations are forbidden
 * outright, and a diagram is returned as a *description* rather than an image
 * the app would have to trust.
 */

const MAX_NAME_CHARS = 120;

const RESEARCH_INSTRUCTIONS = [
  "You are researching a laboratory experiment for an undergraduate electronics or electrical engineering student.",
  "Search for reliable sources: university course pages, standard textbooks, manufacturer application notes and datasheets.",
  "Return ONE JSON object and nothing else. No markdown fence, no commentary before or after.",
  "The object must have exactly these keys:",
  '  "title": string.',
  '  "category": "electronics" or "electrical".',
  '  "subject": string, the paper or laboratory it belongs to.',
  '  "level": "core" or "advanced".',
  '  "sections": an object whose keys are overview, aim, objectives, apparatus, theory, connections, procedure, formulas, observationColumns, calculations, result, precautions, viva, components, diagram, circuitTemplate.',
  `  "circuitTemplate": an exact slug from this validated catalogue when the experiment uses that topology, otherwise an empty string: ${CIRCUITS.map((circuit) => circuit.slug).join(", ")}.`,
  '  "uncertain": an array of section names you are not confident about.',
  "Rules you must follow:",
  "  - overview and aim are single sentences. objectives, procedure, precautions, result are arrays of strings.",
  "  - apparatus is an array of objects with name and specification.",
  "  - components is an array of objects with name, role and terminals.",
  "  - connections is an array of objects with from and to, describing real terminal connections.",
  "  - formulas is an array of objects with expression and caption.",
  "  - observationColumns is an array of objects with label and unit: only the quantities this experiment measures.",
  "  - viva is an array of objects with question and answer.",
  "  - NEVER include measured readings, observation values or sample data. The table is filled by the student, not by you.",
  "  - If you cannot support a section from a source, omit it and list it in uncertain. An empty section is correct; an invented one is not.",
  "  - Do not describe an image. In diagram, give a short written description of the circuit connections only.",
  "  - Do not state a result as measured. The result section says what the experiment establishes.",
].join("\n");

function badRequest(message: string) {
  return NextResponse.json({ error: "bad_request", message }, { status: 400 });
}

/**
 * Find the JSON object in a model's reply.
 *
 * Models wrap JSON in a markdown fence or add a sentence before it, so the reply
 * is scanned for the first balanced object rather than assumed to be pure JSON.
 * A reply with no object returns null, which becomes a clear error rather than a
 * half-parsed experiment.
 */
export function extractJsonObject(text: string): unknown {
  const trimmed = text.trim();
  if (trimmed.length === 0) return null;

  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();

  try {
    return JSON.parse(withoutFence);
  } catch {
    // Fall through to a scan.
  }

  const start = withoutFence.indexOf("{");
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = start; index < withoutFence.length; index += 1) {
    const character = withoutFence[index];

    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === '"') inString = false;
      continue;
    }

    if (character === '"') inString = true;
    else if (character === "{") depth += 1;
    else if (character === "}") {
      depth -= 1;
      if (depth === 0) {
        try {
          return JSON.parse(withoutFence.slice(start, index + 1));
        } catch {
          return null;
        }
      }
    }
  }

  return null;
}

export async function POST(request: Request) {
  const config = readAiConfig();

  if (!config.configured) {
    const error = notConfiguredError(config.reason);
    return NextResponse.json(
      {
        error: error.code,
        message: error.message,
        // Said explicitly so no screen can imply research happened.
        researched: false,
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
  const name = typeof record.name === "string" ? record.name.trim() : "";

  if (name.length < 3) {
    return badRequest("Enter the name of the experiment you want researched.");
  }
  if (name.length > MAX_NAME_CHARS) {
    return badRequest("That experiment name is too long.");
  }

  const body = buildChatRequest({
    model: config.model,
    instructions: RESEARCH_INSTRUCTIONS,
    messages: [
      {
        role: "user",
        content: `Research this laboratory experiment and return the JSON object: ${name}`,
      },
    ],
    tools: {
      webSearch: true,
      datasetIds: config.datasetId ? [config.datasetId] : [],
    },
    metadata: { app: "labready-ai", surface: "experiment-research" },
  });

  const outcome = await callResponses(
  body,
  config,
  process.env.ADAPTION_API_KEY,
  { timeoutMs: RESEARCH_TIMEOUT_MS },
);

  if (!outcome.ok) {
    return NextResponse.json(
      { error: outcome.error.code, message: outcome.error.message, researched: false },
      { status: outcome.error.status },
    );
  }

  const parsed = extractJsonObject(outcome.response.text);
  if (parsed === null || typeof parsed !== "object") {
    return NextResponse.json(
      {
        error: "malformed",
        message:
          "The research call returned something that was not a usable experiment. Nothing was saved and nothing is shown as a result.",
        researched: false,
      },
      { status: 502 },
    );
  }

  const result = researchToResult(parsed as RawResearch);

  // Citations from the search tool are authoritative; a JSON "sources" array the
  // model wrote itself is only kept when the tool returned none, and is still
  // validated by `normaliseSources`.
  const sources = outcome.response.sources.length > 0 ? outcome.response.sources : result.sources;
  const draft = {
    ...result.draft,
    sources: sources.map((source) => `${source.title.replace(/[|—]/g, "/")} | ${source.url}`).join("\n"),
  };

  return NextResponse.json(
    {
      researched: true,
      draft,
      sources,
      missing: result.missing,
      present: result.present,
      uncertain: result.uncertain,
      diagramNote: result.diagramNote,
      circuitTemplate: result.circuitTemplate,
      circuitTemplateReason: result.circuitTemplateReason,
      usage: outcome.response.usage,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
