import { NextResponse } from "next/server";

import { VISION_TIMEOUT_MS, callResponses, notConfiguredError } from "@/lib/ai/adaption";
import { readAiConfig } from "@/lib/ai/config";
import {
  MAX_SETUP_CHARS,
  VISION_DISCLOSURE,
  buildVisionRequest,
  parseVisionSections,
  validateImages,
  type VisualAnalysisSetup,
} from "@/lib/ai/vision";

/**
 * Analyse photographs of a physical circuit.
 *
 * This is the endpoint the troubleshooting assistant was missing: the chat route
 * builds `input` as plain strings, so it cannot carry an image at all. The key is
 * read here, on the server, and never leaves this file — the client sends base64
 * photographs and receives text.
 *
 * Deliberate choices, each matching something the app already does elsewhere:
 *
 * - **Refuses before it reads the body** when the provider is not configured, so
 *   an unconfigured deployment cannot be tricked into a call, and the student
 *   gets the reason instead of a generic failure.
 * - **Validates every image here**, not in the browser. A client-side check is a
 *   courtesy; this one is the boundary. Mime type, decoded size and count are all
 *   enforced before anything is built or sent.
 * - **`store: false`** (in `buildVisionRequest`), so nothing of the student's is
 *   retained provider-side.
 * - **Reports real usage**, including the cost the provider actually charged, so
 *   the price of an analysis is visible rather than mysterious.
 * - **No video.** A recording cannot be analysed by this route, so it is counted
 *   and stated rather than silently ignored or implied to have been read.
 */

/** Components, wires and instruments are capped so a body cannot grow unbounded. */
const MAX_COMPONENTS = 40;
const MAX_WIRES = 12;
const MAX_INSTRUMENTS = 12;
const MAX_FIELD_CHARS = 1200;

function badRequest(message: string, code = "bad_request", status = 400) {
  return NextResponse.json({ error: code, message, live: false }, { status });
}

function text(value: unknown, limit = MAX_FIELD_CHARS): string {
  return typeof value === "string" ? value.trim().slice(0, limit) : "";
}

function asRecord(value: unknown): Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

/**
 * Read the setup block defensively.
 *
 * Every field is optional: a student may capture a photograph before describing
 * anything, and refusing that would be worse than sending less context. What is
 * absent stays absent, so the model is told "unknown" rather than "none".
 */
function readSetup(value: unknown): VisualAnalysisSetup {
  const root = asRecord(value);

  const components = Array.isArray(root.components) ? root.components.slice(0, MAX_COMPONENTS) : [];
  const wires = Array.isArray(root.wires) ? root.wires.slice(0, MAX_WIRES) : [];
  const instruments = Array.isArray(root.instruments) ? root.instruments.slice(0, MAX_INSTRUMENTS) : [];

  return {
    experiment: text(root.experiment, 200),
    symptom: text(root.symptom),
    components: components.map((item) => {
      const entry = asRecord(item);
      return {
        name: text(entry.name, 120),
        value: text(entry.value, 120),
        confirmed: entry.confirmed === true,
      };
    }).filter((item) => item.name.length > 0),
    wires: wires
      .map((item) => {
        const entry = asRecord(item);
        return { role: text(entry.role, 120), colour: text(entry.colour, 80) };
      })
      .filter((item) => item.role.length > 0),
    instruments: instruments.map((item) => text(item, 80)).filter((item) => item.length > 0),
    instrumentNotes: text(root.instrumentNotes),
    scopeInputChannel: text(root.scopeInputChannel, 120),
    scopeOutputChannel: text(root.scopeOutputChannel, 120),
    layout: text(root.layout, 120),
    layoutNotes: text(root.layoutNotes),
    connectionNarration: text(root.connectionNarration),
  };
}

export async function POST(request: Request) {
  const config = readAiConfig();

  if (!config.configured) {
    const error = notConfiguredError(config.reason);
    return NextResponse.json(
      { error: error.code, message: error.message, live: false, retryable: false },
      { status: error.status },
    );
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return badRequest("The request body was not valid JSON.");
  }

  const root = asRecord(payload);
  const rawImages = Array.isArray(root.images) ? root.images : [];

  const images = validateImages(
    rawImages.map((item) => {
      const entry = asRecord(item);
      return { label: entry.label, dataUrl: entry.dataUrl };
    }),
  );

  if (!images.ok) {
    // A payload that is simply too big is a different failure from a malformed
    // one, and the student needs a different fix, so the status says which.
    const status = images.reason === "too-large" || images.reason === "total-too-large" ? 413 : 400;
    return badRequest(images.message, images.reason, status);
  }

  // A setup with no description is still analysable — the photographs carry the
  // evidence — so nothing here is required. What is absent stays absent, and the
  // prompt tells the model it is unknown rather than empty.
  const setup = readSetup(root.setup);

  const setupChars =
    setup.symptom.length +
    setup.connectionNarration.length +
    setup.instrumentNotes.length +
    setup.layoutNotes.length;
  if (setupChars > MAX_SETUP_CHARS) {
    return badRequest(
      "The setup description is too long to send. Shorten the notes and try again.",
      "setup_too_long",
    );
  }

  const videoCount =
    typeof root.videoCount === "number" && Number.isFinite(root.videoCount)
      ? Math.max(0, Math.min(6, Math.floor(root.videoCount)))
      : 0;

  const body = buildVisionRequest({
    model: config.model,
    setup,
    images: images.images,
    videoCount,
  });

  const outcome = await callResponses(body, config, process.env.ADAPTION_API_KEY, {
    timeoutMs: VISION_TIMEOUT_MS,
  });

  if (!outcome.ok) {
    return NextResponse.json(
      {
        error: outcome.error.code,
        message: outcome.error.message,
        live: true,
        retryable: outcome.error.retryable,
      },
      { status: outcome.error.status },
    );
  }

  const parsed = parseVisionSections(outcome.response.text);

  return NextResponse.json(
    {
      live: true,
      sections: parsed.sections,
      missing: parsed.missing,
      unstructured: parsed.unstructured,
      disclosure: VISION_DISCLOSURE,
      model: config.model,
      imagesAnalysed: images.images.length,
      // Stated so the UI can say a recording exists without implying it was read.
      videoCount,
      // The provider's own numbers. `cost` is what it charged, never an estimate.
      usage: outcome.response.usage,
      responseId: outcome.response.responseId,
      incomplete: outcome.response.incompleteReason,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } },
  );
}
