import { describe, expect, it } from "../support/harness";

import {
  MAX_IMAGES,
  MAX_IMAGE_BYTES,
  MAX_SETUP_CHARS,
  MAX_TOTAL_BYTES,
  VISION_SECTIONS,
  buildSetupContext,
  buildVisionRequest,
  headingOf,
  normaliseHeadingLine,
  parseImageDataUrl,
  parseVisionSections,
  sectionCount,
  validateImages,
  type VisualAnalysisSetup,
} from "@/lib/ai/vision";

/**
 * The vision layer, without a network.
 *
 * The two things that go wrong in a provider integration are the request body
 * and the parsing, so both are pinned here. The third is the boundary: a client
 * can send anything as a "data URL", and the allowlist is the only thing
 * stopping a document being forwarded as a photograph.
 */

const PNG_3_BYTES = "data:image/png;base64,AAAA";

function base64OfBytes(bytes: number): string {
  // 4 base64 characters carry 3 bytes; rounding up is harmless because the
  // decoder below computes from the string, which is what the route does too.
  return "A".repeat(Math.ceil((bytes * 4) / 3));
}

function setup(overrides: Partial<VisualAnalysisSetup> = {}): VisualAnalysisSetup {
  return {
    experiment: "Zener Diode Characteristics",
    symptom: "",
    components: [],
    wires: [],
    instruments: [],
    instrumentNotes: "",
    scopeInputChannel: "",
    scopeOutputChannel: "",
    layout: "",
    layoutNotes: "",
    connectionNarration: "",
    ...overrides,
  };
}

describe("buildVisionRequest", () => {
  it("sends one user message carrying the text first and then each image", () => {
    const body = buildVisionRequest({
      model: "qwen3.5-397b",
      setup: setup(),
      images: [
        { label: "Circuit overview", dataUrl: PNG_3_BYTES },
        { label: "Instrument readings", dataUrl: PNG_3_BYTES },
      ],
    });

    expect(body.model).toBe("qwen3.5-397b");
    // Nothing of the student's is retained provider-side.
    expect(body.store).toBe(false);
    // No tool is offered: an analysis needs no search and no dataset.
    expect(Object.keys(body).includes("tools")).toBe(false);

    const input = body.input as { type: string; role: string; content: Record<string, unknown>[] }[];
    expect(input).toHaveLength(1);
    expect(input[0].type).toBe("message");
    expect(input[0].role).toBe("user");

    const content = input[0].content;
    expect(content).toHaveLength(3);
    expect(content[0].type).toBe("input_text");
    expect(content[1].type).toBe("input_image");
    expect(content[1].image_url).toBe(PNG_3_BYTES);
    expect(content[2].type).toBe("input_image");
  });

  it("names every image in the text so the model knows what it is looking at", () => {
    const body = buildVisionRequest({
      setup: setup(),
      images: [
        { label: "Circuit overview", dataUrl: PNG_3_BYTES },
        { label: "Suspected fault close-up", dataUrl: PNG_3_BYTES },
      ],
    });

    const text = (body.input as { content: { text?: string }[] }[])[0].content[0].text ?? "";
    expect(text).toContain("Image 1 — Circuit overview");
    expect(text).toContain("Image 2 — Suspected fault close-up");
  });

  it("tells the model a recording exists without sending one", () => {
    const body = buildVisionRequest({
      setup: setup(),
      images: [{ label: "Circuit overview", dataUrl: PNG_3_BYTES }],
      videoCount: 2,
    });

    const text = (body.input as { content: { text?: string }[] }[])[0].content[0].text ?? "";
    expect(text).toContain("recorded 2 videos");
    expect(text).toContain("Video was NOT analysed");
    // The request itself must carry no video part of any kind.
    const content = (body.input as { content: Record<string, unknown>[] }[])[0].content;
    expect(content.filter((part) => part.type === "input_image")).toHaveLength(1);
    expect(content.filter((part) => String(part.type).includes("video"))).toHaveLength(0);
  });

  it("carries the instructions that forbid invented readings", () => {
    const body = buildVisionRequest({
      setup: setup(),
      images: [{ label: "Circuit overview", dataUrl: PNG_3_BYTES }],
    });

    const instructions = String(body.instructions);
    expect(instructions).toContain("Never report a measured value");
    expect(instructions).toContain("cannot be confirmed");
    for (const section of VISION_SECTIONS) {
      expect(instructions).toContain(`## ${section.heading}`);
    }
  });
});

describe("buildSetupContext", () => {
  it("omits a field the student left blank instead of sending an empty value", () => {
    const text = buildSetupContext(setup({ experiment: "Half Wave Rectifier" }), []);
    expect(text).toContain("Experiment: Half Wave Rectifier");
    expect(text).not.toContain("Problem the student reports");
    expect(text).not.toContain("Wire colours");
  });

  it("sends both the symptom and the connection narration when both are present", () => {
    const text = buildSetupContext(
      setup({
        symptom: "Output stays at 0 V",
        connectionNarration: "Cathode to the load, anode to the transformer",
      }),
      [],
    );
    expect(text).toContain("Problem the student reports: Output stays at 0 V");
    expect(text).toContain(
      "Connections the student personally confirmed: Cathode to the load, anode to the transformer",
    );
  });

  it("separates confirmed bench items from unconfirmed catalogue items", () => {
    const text = buildSetupContext(
      setup({
        components: [
          { name: "1N4007 diode", value: "1N4007", confirmed: true },
          { name: "100 µF capacitor", value: "", confirmed: false },
        ],
      }),
      [],
    );
    expect(text).toContain("Components confirmed on the bench: 1N4007 diode (1N4007)");
    expect(text).toContain("Catalogue items the student did NOT confirm: 100 µF capacitor");
  });

  it("includes only wire colours the student actually recorded", () => {
    const text = buildSetupContext(
      setup({
        wires: [
          { role: "Positive supply (+)", colour: "Red" },
          { role: "Ground / reference", colour: "" },
        ],
      }),
      [],
    );
    expect(text).toContain("Positive supply (+) = Red");
    expect(text).not.toContain("Ground / reference =");
  });

  it("is bounded, so a long narration cannot become an unbounded request", () => {
    const text = buildSetupContext(setup({ connectionNarration: "x".repeat(20_000) }), []);
    expect(text.length).toBeLessThanOrEqual(MAX_SETUP_CHARS);
  });
});

describe("parseImageDataUrl", () => {
  it("accepts the three image types the model can read", () => {
    for (const mime of ["image/png", "image/jpeg", "image/webp"]) {
      const parsed = parseImageDataUrl(`data:${mime};base64,AAAA`);
      expect(parsed.ok).toBe(true);
      if (parsed.ok) {
        expect(parsed.mime).toBe(mime);
        // Four base64 characters are exactly three bytes.
        expect(parsed.bytes).toBe(3);
      }
    }
  });

  it("refuses a document dressed up as an image", () => {
    const parsed = parseImageDataUrl("data:text/html;base64,PGgxPmhpPC9oMT4=");
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toBe("unsupported-type");
  });

  it("refuses an SVG, which can carry script", () => {
    const parsed = parseImageDataUrl("data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=");
    expect(parsed.ok).toBe(false);
    if (!parsed.ok) expect(parsed.reason).toBe("unsupported-type");
  });

  it("distinguishes a missing data URL from one that is not base64", () => {
    const plain = parseImageDataUrl("https://example.com/circuit.png");
    expect(plain.ok).toBe(false);
    if (!plain.ok) expect(plain.reason).toBe("not-a-data-url");

    const notBase64 = parseImageDataUrl("data:image/png;notbase64,AAAA");
    expect(notBase64.ok).toBe(false);
    if (!notBase64.ok) expect(notBase64.reason).toBe("not-base64");

    const empty = parseImageDataUrl("");
    expect(empty.ok).toBe(false);
    if (!empty.ok) expect(empty.reason).toBe("empty");
  });
});

describe("validateImages", () => {
  it("refuses a request with no photographs", () => {
    const result = validateImages([]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain("Attach at least one photograph");
  });

  it("refuses more than the per-request limit", () => {
    const many = Array.from({ length: MAX_IMAGES + 1 }, () => ({
      label: "view",
      dataUrl: PNG_3_BYTES,
    }));
    const result = validateImages(many);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("too-many");
      expect(result.message).toContain(String(MAX_IMAGES));
    }
  });

  it("refuses a single photograph over the size limit and names the limit", () => {
    const result = validateImages([
      { label: "huge", dataUrl: `data:image/png;base64,${base64OfBytes(MAX_IMAGE_BYTES + 2000)}` },
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.reason).toBe("too-large");
      expect(result.message).toContain("KB");
    }
  });

  it("refuses a set that is individually legal but collectively too large", () => {
    // Each image is under the per-image cap; together they exceed the total.
    const each = Math.floor(MAX_TOTAL_BYTES / 3) + 1000;
    const result = validateImages(
      Array.from({ length: 3 }, () => ({
        label: "view",
        dataUrl: `data:image/jpeg;base64,${base64OfBytes(each)}`,
      })),
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("total-too-large");
  });

  it("accepts a normal request and reports the decoded total", () => {
    const result = validateImages([
      { label: "Circuit overview", dataUrl: PNG_3_BYTES },
      { label: "Close-up", dataUrl: PNG_3_BYTES },
    ]);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.images).toHaveLength(2);
      expect(result.totalBytes).toBe(6);
      expect(result.images[0].label).toBe("Circuit overview");
    }
  });
});

describe("headingOf", () => {
  it("recognises the canonical headings in the shapes a model writes them", () => {
    expect(headingOf("## Observed symptoms")).toBe("observed");
    expect(headingOf("**Identified components**")).toBe("components");
    expect(headingOf("3. Step-by-step verification")).toBe("verification");
    expect(headingOf("## SAFETY WARNINGS:")).toBe("safety");
  });

  it("does not mistake a body line for a heading", () => {
    expect(headingOf("Components: R1 and R2 in series")).toBeNull();
    expect(headingOf("- Check the diode orientation")).toBeNull();
    expect(headingOf("")).toBeNull();
  });

  it("normalises markdown away before comparing", () => {
    expect(normaliseHeadingLine("## **Observed symptoms**")).toBe("observed symptoms");
    expect(normaliseHeadingLine("  2) Expected measurements ")).toBe("expected measurements");
  });
});

describe("parseVisionSections", () => {
  const complete = [
    "## Observed symptoms",
    "The output is a flat line.",
    "",
    "## Identified components",
    "[visible] 1N4007 diode",
    "[cannot confirm] transformer secondary rating",
    "",
    "## Possible fault and reasoning",
    "The diode is reversed.",
    "",
    "## Step-by-step verification",
    "1. Disconnect the supply.",
    "",
    "## Expected measurements",
    "V_peak = 1.414 × 12 V ≈ 17 V (expected).",
    "",
    "## Corrective action",
    "Reverse the diode.",
    "",
    "## Safety warnings",
    "Discharge the capacitor first.",
  ].join("\n");

  it("splits a well-formed answer into all seven sections", () => {
    const parsed = parseVisionSections(complete);
    expect(parsed.missing).toHaveLength(0);
    expect(sectionCount(parsed)).toBe(7);
    expect(parsed.sections.observed).toContain("flat line");
    expect(parsed.sections.components).toContain("[visible] 1N4007 diode");
    expect(parsed.sections.safety).toContain("Discharge the capacitor");
    expect(parsed.unstructured).toBe("");
  });

  it("reports the sections a model left out rather than inventing them", () => {
    const parsed = parseVisionSections(
      ["## Observed symptoms", "A flat trace.", "## Safety warnings", "Switch off first."].join("\n"),
    );
    expect(parsed.sections.observed).toContain("flat trace");
    expect(parsed.sections.safety).toContain("Switch off");
    expect(parsed.sections.components).toBe("");
    expect(parsed.missing).toContain("components");
    expect(parsed.missing).toContain("measurements");
    expect(parsed.missing).not.toContain("observed");
  });

  it("keeps prose that used no headings as prose", () => {
    const parsed = parseVisionSections("The diode looks reversed. Check it with a multimeter.");
    expect(parsed.unstructured).toContain("diode looks reversed");
    expect(parsed.missing).toHaveLength(7);
    // Nothing is filed into a section the model never wrote.
    expect(parsed.sections.fault).toBe("");
  });

  it("keeps an unrecognised heading inside the section it follows", () => {
    const parsed = parseVisionSections(
      ["## Possible fault and reasoning", "Reversed diode.", "## Notes", "Photo is blurry."].join("\n"),
    );
    expect(parsed.sections.fault).toContain("Reversed diode.");
    expect(parsed.sections.fault).toContain("Photo is blurry.");
  });

  it("survives an empty answer without throwing", () => {
    const parsed = parseVisionSections("");
    expect(parsed.missing).toHaveLength(7);
    expect(parsed.unstructured).toBe("");
  });
});
