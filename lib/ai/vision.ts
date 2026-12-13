import { DEFAULT_MODEL } from "./config";

/**
 * Vision analysis: the request we build, and the answer we accept.
 *
 * Everything here is a pure function over plain data, for the same reason
 * `adaption.ts` is split the same way — the request body and the parsing are the
 * two places a provider integration actually goes wrong, and both are covered by
 * tests without a network, a key or a credit.
 *
 * The request shape is taken from the published reference, not inferred:
 * multimodal models accept a message whose `content` carries `input_text` and
 * `input_image` parts, and the image may be a base64 data URL. See
 * `docs/PHASE-7-VISUAL-ANALYSIS.md` for the citation.
 *
 * The parser is deliberately strict about structure and forgiving about
 * formatting. A model that answers in the seven sections gets a clean panel; a
 * model that answers in prose gets the prose, labelled as unstructured. What it
 * never gets is a section invented on the model's behalf.
 */

/* -------------------------------------------------------------------------- */
/* Limits                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Images per request.
 *
 * Four is a deliberate ceiling: the model has to look at every one of them, and
 * a student photographing a breadboard needs an overview, one close-up, one
 * instrument reading and one spare — not a gallery. It also bounds the token
 * cost of a single analysis.
 */
export const MAX_IMAGES = 4;

/** Decoded bytes per image. A 1400 px JPEG is typically 150–400 KB. */
export const MAX_IMAGE_BYTES = 1_800_000;

/** Decoded bytes across the request, so four large images cannot add up badly. */
export const MAX_TOTAL_BYTES = 5_000_000;

/** Characters of setup context. Long enough for a real narration, bounded. */
export const MAX_SETUP_CHARS = 8000;

/** Characters of the model's answer that are kept. */
export const MAX_ANSWER_CHARS = 20000;

/** Image types accepted. Anything else is refused before a call is made. */
const ALLOWED_IMAGE_MIME = new Set(["image/png", "image/jpeg", "image/webp"]);

/* -------------------------------------------------------------------------- */
/* The seven sections                                                          */
/* -------------------------------------------------------------------------- */

export const VISION_SECTION_IDS = [
  "observed",
  "components",
  "fault",
  "verification",
  "measurements",
  "corrective",
  "safety",
] as const;

export type VisionSectionId = (typeof VISION_SECTION_IDS)[number];

export type VisionSectionMeta = {
  id: VisionSectionId;
  /** The heading the model is told to emit. */
  heading: string;
  /** How the panel labels it. */
  label: string;
  /** One line under the heading, so a student knows what belongs there. */
  blurb: string;
  /** Accepted spellings, normalised. The first is the canonical one. */
  aliases: readonly string[];
};

export const VISION_SECTIONS: readonly VisionSectionMeta[] = [
  {
    id: "observed",
    heading: "Observed symptoms",
    label: "Observed symptoms",
    blurb: "What the image itself shows, and what the student reported.",
    aliases: ["observed symptoms", "observed symptom", "symptoms", "observations"],
  },
  {
    id: "components",
    heading: "Identified components",
    label: "Identified components",
    blurb: "Each part the image makes identifiable, marked visible or unconfirmed.",
    aliases: ["identified components", "components identified", "components"],
  },
  {
    id: "fault",
    heading: "Possible fault and reasoning",
    label: "Possible fault and reasoning",
    blurb: "The most likely fault, with the visual evidence that supports it.",
    aliases: [
      "possible fault and reasoning",
      "possible fault",
      "possible faults",
      "likely fault",
      "likely faults",
      "fault and reasoning",
    ],
  },
  {
    id: "verification",
    heading: "Step-by-step verification",
    label: "Step-by-step verification",
    blurb: "Ordered checks that confirm or rule the fault out, with the supply off where possible.",
    aliases: [
      "step-by-step verification",
      "step by step verification",
      "verification steps",
      "verification",
    ],
  },
  {
    id: "measurements",
    heading: "Expected measurements",
    label: "Expected measurements",
    blurb: "Values a correct circuit should show, calculated rather than observed.",
    aliases: ["expected measurements", "expected measurement", "measurements", "expected values"],
  },
  {
    id: "corrective",
    heading: "Corrective action",
    label: "Corrective action",
    blurb: "What to change, in the order to change it.",
    aliases: ["corrective action", "corrective actions", "correction", "fix"],
  },
  {
    id: "safety",
    heading: "Safety warnings",
    label: "Safety warnings",
    blurb: "Hazards specific to this circuit, and the general bench rules that still apply.",
    aliases: ["safety warnings", "safety warning", "safety"],
  },
];

export type VisionSections = Record<VisionSectionId, string>;

export type ParsedVision = {
  /** The seven sections, in order. Missing ones are empty strings. */
  sections: VisionSections;
  /** Sections the model did not produce, so the panel can say so. */
  missing: VisionSectionId[];
  /**
   * The whole answer, when the model used none of the headings. Shown instead of
   * seven empty sections; never redistributed into them.
   */
  unstructured: string;
};

/* -------------------------------------------------------------------------- */
/* Request                                                                     */
/* -------------------------------------------------------------------------- */

export type VisualAnalysisSetup = {
  /** Experiment title, or the student's own circuit name. */
  experiment: string;
  /** What the student says is wrong. Optional; empty when they said nothing. */
  symptom: string;
  components: readonly { name: string; value: string; confirmed: boolean }[];
  /** Wire role → the colour the student observed. Unconfirmed roles are absent. */
  wires: readonly { role: string; colour: string }[];
  instruments: readonly string[];
  instrumentNotes: string;
  scopeInputChannel: string;
  scopeOutputChannel: string;
  layout: string;
  layoutNotes: string;
  connectionNarration: string;
};

export type VisionImage = { label: string; dataUrl: string };

export type VisionRequestInput = {
  model?: string;
  setup: VisualAnalysisSetup;
  images: readonly VisionImage[];
  /** Recordings that were captured but are not analysed. Listed, never sent. */
  videoCount?: number;
};

/**
 * The instructions every vision call carries.
 *
 * The rules are the product here. A vision model asked to "diagnose this
 * circuit" will produce confident prose about parts it cannot see, so the
 * instructions make the boundary between visible and unconfirmable part of the
 * output format rather than a matter of good behaviour.
 */
export const VISION_INSTRUCTIONS = [
  "You are helping an undergraduate electronics student diagnose a physical laboratory circuit from photographs.",
  "Describe only what is actually visible in the images. If a value, marking, wire route or connection cannot be read from the image, say it cannot be confirmed — never fill the gap with a plausible guess.",
  "Never report a measured value. You have not measured anything. A reading visible on an instrument display may be quoted as what the display shows, and nothing more.",
  "Never invent a component value, part number, instrument model or terminal label. If the student's description supplies it, attribute it to them.",
  "Where the student's description conflicts with the image, trust the image and say plainly that the description and the photograph disagree.",
  "If the images do not show a circuit, say so in the first section and keep the rest short. Do not invent a circuit.",
  "Do not give instructions for working on live or mains-voltage equipment. Verification steps must begin with the supply disconnected wherever the check allows it.",
  "Answer in plain technical English, using SI units.",
  "Use exactly these seven markdown headings, in this order, each starting with '## ', and put nothing outside them:",
  "## Observed symptoms",
  "## Identified components",
  "## Possible fault and reasoning",
  "## Step-by-step verification",
  "## Expected measurements",
  "## Corrective action",
  "## Safety warnings",
  "In 'Identified components', begin every line with [visible] or [cannot confirm].",
  "In 'Expected measurements', give the formula and the expected value with units, and label it as expected or calculated.",
  "Keep the whole answer under 600 words.",
].join("\n");

/** A sentence a student can act on, shown under every analysis. */
export const VISION_DISCLOSURE =
  "This is an AI interpretation of the photographs, not a measurement. It can miss a component, misread a marking, or be wrong about a connection. Confirm anything you act on with a multimeter and your laboratory instructor.";

/** The provider, named in the consent text so it is never vague. */
export const VISION_PROVIDER_NAME = "Adaption Labs";

/**
 * Build the text half of the request.
 *
 * Only fields the student actually filled in are included, and each one says
 * whether it is student-confirmed or catalogue. An empty field is omitted rather
 * than sent as a blank, so the model cannot mistake "unknown" for "none".
 */
export function buildSetupContext(setup: VisualAnalysisSetup, images: readonly VisionImage[], videoCount = 0): string {
  const lines: string[] = [];

  const push = (label: string, value: string) => {
    const text = typeof value === "string" ? value.trim() : "";
    if (text.length > 0) lines.push(`${label}: ${text}`);
  };

  lines.push("STUDENT-CONFIRMED SETUP");
  lines.push(
    "The student entered the following about the physical bench. It may be incomplete or wrong.",
  );

  push("Experiment", setup.experiment);
  push("Problem the student reports", setup.symptom);

  const confirmed = setup.components.filter((item) => item.confirmed);
  const unconfirmed = setup.components.filter((item) => !item.confirmed);
  if (confirmed.length > 0) {
    push(
      "Components confirmed on the bench",
      confirmed
        .map((item) => (item.value.trim().length > 0 ? `${item.name} (${item.value.trim()})` : item.name))
        .join("; "),
    );
  }
  if (unconfirmed.length > 0) {
    push(
      "Catalogue items the student did NOT confirm",
      unconfirmed.map((item) => item.name).join("; "),
    );
  }

  if (setup.instruments.length > 0) push("Instruments in use", setup.instruments.join("; "));
  push("Instrument terminals and cable routing (student's words)", setup.instrumentNotes);
  push("Scope channel on the input", setup.scopeInputChannel);
  push("Scope channel on the output", setup.scopeOutputChannel);
  push("Physical layout", setup.layout);
  push("Layout notes", setup.layoutNotes);
  push("Connections the student personally confirmed", setup.connectionNarration);

  const wires = setup.wires.filter((wire) => wire.colour.trim().length > 0);
  if (wires.length > 0) {
    push(
      "Wire colours as observed by the student",
      wires.map((wire) => `${wire.role} = ${wire.colour.trim()}`).join("; "),
    );
  }

  lines.push("");
  lines.push("IMAGES IN THIS REQUEST");
  if (images.length === 0) {
    lines.push("No images were attached.");
  } else {
    images.forEach((image, index) => {
      lines.push(`Image ${index + 1} — ${image.label || "unlabelled view"}`);
    });
  }

  if (videoCount > 0) {
    lines.push("");
    lines.push(
      `The student also recorded ${videoCount} video${videoCount === 1 ? "" : "s"}. Video was NOT analysed and is not in this request; do not describe it or claim to have seen it.`,
    );
  }

  return lines.join("\n").slice(0, MAX_SETUP_CHARS);
}

/**
 * The exact JSON body sent to `POST /responses`.
 *
 * One user message whose content is the setup text followed by the images. The
 * images are base64 data URLs, so nothing has to be uploaded to a public host
 * first — which also means the photograph never sits at a guessable URL.
 */
export function buildVisionRequest(input: VisionRequestInput): Record<string, unknown> {
  const prompt = buildSetupContext(input.setup, input.images, input.videoCount ?? 0);

  const content: Record<string, unknown>[] = [{ type: "input_text", text: prompt }];
  for (const image of input.images) {
    content.push({ type: "input_image", image_url: image.dataUrl });
  }

  return {
    model: input.model ?? DEFAULT_MODEL,
    // Nothing of the student's is retained provider-side.
    store: false,
    instructions: VISION_INSTRUCTIONS,
    input: [{ type: "message", role: "user", content }],
  };
}

/* -------------------------------------------------------------------------- */
/* Image validation                                                            */
/* -------------------------------------------------------------------------- */

export type ParsedDataUrl =
  | { ok: true; mime: string; base64: string; bytes: number }
  | { ok: false; reason: "not-a-data-url" | "unsupported-type" | "empty" | "not-base64" };

const DATA_URL = /^data:([a-z0-9.+/-]+);base64,([A-Za-z0-9+/=\s]+)$/i;

/**
 * Validate one base64 image before it reaches the provider.
 *
 * The mime type is checked against an allowlist rather than trusted, because a
 * data URL is client-supplied: `data:text/html;base64,…` is a document, not an
 * image, and there is no reason to forward one. The decoded size is computed
 * from the base64 length, so a 20 MB payload is rejected without being decoded.
 */
export function parseImageDataUrl(value: string): ParsedDataUrl {
  const text = typeof value === "string" ? value.trim() : "";
  if (text.length === 0) return { ok: false, reason: "empty" };

  const match = DATA_URL.exec(text);
  if (!match) {
    return { ok: false, reason: text.startsWith("data:") ? "not-base64" : "not-a-data-url" };
  }

  const mime = match[1].toLowerCase();
  if (!ALLOWED_IMAGE_MIME.has(mime)) return { ok: false, reason: "unsupported-type" };

  const base64 = match[2].replace(/\s+/g, "");
  if (base64.length === 0) return { ok: false, reason: "empty" };

  // 4 base64 characters carry 3 bytes; padding is subtracted exactly.
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  const bytes = Math.floor((base64.length * 3) / 4) - padding;

  return { ok: true, mime, base64, bytes };
}

/** Every reason a request can be refused, so the route maps one union to statuses. */
export type ImageRejection =
  | "too-large"
  | "total-too-large"
  | "too-many"
  | "not-a-data-url"
  | "unsupported-type"
  | "empty"
  | "not-base64";

export type ValidatedImages =
  | { ok: true; images: VisionImage[]; totalBytes: number }
  | { ok: false; reason: ImageRejection; message: string };

/**
 * Validate the whole image list.
 *
 * Returns the images in the shape the request builder wants, or the single
 * reason the request was refused. Every message names the limit, because "too
 * large" without a number is not something a student can act on.
 */
export function validateImages(raw: readonly { label?: unknown; dataUrl?: unknown }[]): ValidatedImages {
  if (raw.length === 0) {
    return {
      ok: false,
      reason: "empty",
      message: "Attach at least one photograph before requesting an analysis.",
    };
  }
  if (raw.length > MAX_IMAGES) {
    return {
      ok: false,
      reason: "too-many",
      message: `Send at most ${MAX_IMAGES} photographs per analysis; ${raw.length} were attached.`,
    };
  }

  const images: VisionImage[] = [];
  let totalBytes = 0;

  for (const item of raw) {
    const parsed = parseImageDataUrl(typeof item.dataUrl === "string" ? item.dataUrl : "");
    if (!parsed.ok) {
      const message =
        parsed.reason === "unsupported-type"
          ? "Only PNG, JPEG and WebP photographs can be analysed."
          : "One of the attached photographs was not a valid base64 image.";
      return { ok: false, reason: parsed.reason, message };
    }

    if (parsed.bytes > MAX_IMAGE_BYTES) {
      return {
        ok: false,
        reason: "too-large",
        message: `A photograph was ${Math.round(parsed.bytes / 1024)} KB after decoding; the limit is ${Math.round(MAX_IMAGE_BYTES / 1024)} KB.`,
      };
    }

    totalBytes += parsed.bytes;
    if (totalBytes > MAX_TOTAL_BYTES) {
      return {
        ok: false,
        reason: "total-too-large",
        message: `The photographs total ${Math.round(totalBytes / 1024)} KB; the limit is ${Math.round(MAX_TOTAL_BYTES / 1024)} KB. Analyse fewer at once.`,
      };
    }

    images.push({
      label: typeof item.label === "string" ? item.label.slice(0, 80) : "",
      dataUrl: `data:${parsed.mime};base64,${parsed.base64}`,
    });
  }

  return { ok: true, images, totalBytes };
}

/* -------------------------------------------------------------------------- */
/* Parsing                                                                     */
/* -------------------------------------------------------------------------- */

/**
 * Normalise a line so headings can be compared exactly.
 *
 * Markdown emphasis, leading list markers, numbering, trailing colons and case
 * are all removed. What is left is compared against the alias list by equality,
 * so a body line such as "Components: R1 and R2" cannot be mistaken for the
 * "Components" heading — its normalised form is longer than any alias.
 */
export function normaliseHeadingLine(line: string): string {
  return line
    .replace(/^[\s>]*/, "")
    .replace(/^#{1,6}\s*/, "")
    .replace(/^\d+[.)]\s*/, "")
    .replace(/^[-*+]\s+/, "")
    .replace(/[*_`]/g, "")
    .replace(/[:\s]+$/, "")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

const ALIAS_TO_ID: ReadonlyMap<string, VisionSectionId> = new Map(
  VISION_SECTIONS.flatMap((section) => section.aliases.map((alias) => [alias, section.id] as const)),
);

/** The section a line introduces, or null when it is body text. */
export function headingOf(line: string): VisionSectionId | null {
  const normalised = normaliseHeadingLine(line);
  if (normalised.length === 0 || normalised.length > 60) return null;
  return ALIAS_TO_ID.get(normalised) ?? null;
}

/**
 * Split the model's answer into the seven sections.
 *
 * A section's body runs until the next recognised heading, so a model that
 * adds a stray "## Notes" between two sections keeps those notes attached to
 * the section they follow rather than losing them.
 */
export function parseVisionSections(answer: string): ParsedVision {
  const text = typeof answer === "string" ? answer.slice(0, MAX_ANSWER_CHARS) : "";
  const sections = Object.fromEntries(VISION_SECTION_IDS.map((id) => [id, ""])) as VisionSections;

  const buckets: Record<string, string[]> = Object.fromEntries(
    VISION_SECTION_IDS.map((id) => [id, [] as string[]]),
  );

  let current: VisionSectionId | null = null;
  let sawHeading = false;

  for (const line of text.split(/\r?\n/)) {
    const heading = headingOf(line);
    if (heading) {
      current = heading;
      sawHeading = true;
      continue;
    }
    if (current) buckets[current].push(line);
  }

  if (!sawHeading) {
    return {
      sections,
      missing: [...VISION_SECTION_IDS],
      unstructured: text.trim(),
    };
  }

  for (const id of VISION_SECTION_IDS) {
    sections[id] = buckets[id].join("\n").trim();
  }

  return {
    sections,
    missing: VISION_SECTION_IDS.filter((id) => sections[id].length === 0),
    unstructured: "",
  };
}

/** How many of the seven sections carry content. Used by tests and the panel. */
export function sectionCount(parsed: ParsedVision): number {
  return VISION_SECTION_IDS.length - parsed.missing.length;
}
