import { renderToStaticMarkup } from "react-dom/server";

import { ToolGrid } from "@/components/dashboard/tool-grid";

import { describe, expect, it } from "../support/harness";

describe("dashboard circuit feature icon", () => {
  it("uses the schematic illustration on the working Circuit Explainer link", () => {
    const html = renderToStaticMarkup(<ToolGrid />);
    const circuitCard = html.match(/<a[^>]*href="\/circuit"[^>]*>[\s\S]*?<\/a>/)?.[0] ?? "";

    expect(circuitCard).toContain("data-tool-id=\"circuit\"");
    expect(circuitCard).toContain("lr-circuit-trace");
    expect(circuitCard).toContain("lr-circuit-signal");
    expect(circuitCard).toContain("Circuit Explainer");
    expect(circuitCard).toContain("Open tool");
  });
});
