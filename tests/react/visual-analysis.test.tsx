import { renderToStaticMarkup } from "react-dom/server";

import { VisualAnalysisPanel, type VisualEvidence } from "@/components/troubleshoot/visual-analysis-panel";
import type { VisualAnalysisSetup } from "@/lib/ai/vision";

import { describe, expect, it } from "../support/harness";

/**
 * The panel's first paint, and the promises it makes before it sends anything.
 *
 * Only the static state can be asserted here: the harness renders on the server,
 * so effects do not run and no fetch happens. The submitting, failing and
 * succeeding states are driven for real in `scripts/verify-visual-analysis.mjs`
 * against a live browser, which is the only place they can be judged.
 */

function setup(): VisualAnalysisSetup {
  return {
    experiment: "Zener Diode Characteristics",
    symptom: "Output stays at 0 V",
    components: [{ name: "1N4733 zener", value: "5.1 V", confirmed: true }],
    wires: [{ role: "Positive supply (+)", colour: "Red" }],
    instruments: ["CRO"],
    instrumentNotes: "CH1 to the anode",
    scopeInputChannel: "CH1",
    scopeOutputChannel: "CH2",
    layout: "Breadboard",
    layoutNotes: "",
    connectionNarration: "Cathode to the load",
  };
}

function photo(id: string): VisualEvidence {
  return {
    id,
    kind: "photo",
    label: "Circuit overview",
    // The panel only reads `kind`, `label` and `file` for display at this stage.
    file: { size: 240_000, type: "image/jpeg" } as unknown as File,
  };
}

function video(id: string): VisualEvidence {
  return {
    id,
    kind: "video",
    label: "Circuit walkthrough",
    file: { size: 2_400_000, type: "video/webm" } as unknown as File,
  };
}

describe("visual analysis panel", () => {
  it("replaces the old 'not connected' notice", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[photo("a")]} />,
    );

    expect(html).toContain("AI visual analysis");
    expect(html).not.toContain("Visual analysis is not connected");
    expect(html).not.toContain("no visual-analysis backend is configured");
    expect(html).not.toContain("accepts text only");
  });

  it("names the provider and the host in the consent text", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[photo("a")]} />,
    );

    expect(html).toContain("Adaption Labs");
    expect(html).toContain("api.prod.adaptionlabs.ai");
    // The privacy promise: nothing leaves until the box is ticked.
    expect(html).toContain("stay in this browser unless");
  });

  it("cannot be submitted before consent is given", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[photo("a")]} />,
    );

    expect(html).toContain("Submit for analysis");
    // Both the checkbox and the submit button are disabled on first paint.
    expect(html.includes('disabled=""')).toBe(true);
    expect(html).not.toContain('checked=""');
  });

  it("says how many photographs would be sent and that recordings are not", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[photo("a"), photo("b"), video("c")]} />,
    );

    expect(html).toContain("Photographs to send:");
    expect(html).toContain("Recordings (not analysed):");
    expect(html).toContain("Representative video frames are sampled locally");
    expect(html).toContain("original recording is never uploaded");
  });

  it("keeps the consent checkbox clickable when only a video was uploaded", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[video("c")]} />,
    );

    expect(html).toContain('type="checkbox"');
    expect(html).not.toMatch(/type="checkbox"[^>]*disabled/);
    expect(html).toContain("Attach at least one photograph before submitting");
    expect(html).toContain("Videos are preserved locally but are not analysed");
  });

  it("labels the analysis as an interpretation rather than a measurement", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[photo("a")]} />,
    );

    expect(html).toContain("Theoretical · AI interpretation");
  });

  it("offers an offline demonstration workflow", () => {
    const html = renderToStaticMarkup(
      <VisualAnalysisPanel setup={setup()} evidence={[]} />,
    );

    expect(html).toContain("Analyse Demo");
    expect(html).toContain("Nothing is sent until you tick the consent box below.");
  });
});
