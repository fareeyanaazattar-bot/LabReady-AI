import { renderToStaticMarkup } from "react-dom/server";

import { CameraDiagnosis } from "@/components/troubleshoot/camera-diagnosis";

import { describe, expect, it } from "../support/harness";

describe("camera diagnosis setup", () => {
  it("starts with guided configuration and does not render an active camera", () => {
    const html = renderToStaticMarkup(<CameraDiagnosis />);

    expect(html).toContain("Guided setup · step 1 of 6");
    expect(html).toContain("Experiment or circuit");
    expect(html).toContain("Other / Custom Circuit");
    expect(html).toContain("No assumed wiring conventions");
    // The privacy badge must state the truth now that submission is possible.
    expect(html).toContain("Media stays local until you submit");
    expect(html).not.toContain("Media stays in this browser");
    expect(html).not.toContain("Live physical circuit camera preview");
  });
});
