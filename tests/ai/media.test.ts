import { describe, expect, it } from "../support/harness";

import { MAX_EDGE_PX, dataUrlBytes, fitWithin, formatKilobytes } from "@/lib/ai/media";

/**
 * The pure half of the browser-side preparation.
 *
 * `prepareImage` needs a canvas and is exercised for real by
 * `scripts/verify-visual-analysis.mjs`, which measures the payload that actually
 * went over the wire. What is pinned here is the arithmetic behind it: the byte
 * count and the scaling rule, which decide whether a photograph fits the budget.
 */

describe("dataUrlBytes", () => {
  it("counts base64 padding exactly", () => {
    // "AAAA" is 3 bytes, "AAA=" is 2, "AA==" is 1.
    expect(dataUrlBytes("data:image/png;base64,AAAA")).toBe(3);
    expect(dataUrlBytes("data:image/png;base64,AAA=")).toBe(2);
    expect(dataUrlBytes("data:image/png;base64,AA==")).toBe(1);
  });

  it("ignores whitespace inside the payload", () => {
    expect(dataUrlBytes("data:image/jpeg;base64,AA AA")).toBe(3);
  });

  it("returns zero for something that is not a data URL", () => {
    expect(dataUrlBytes("https://example.com/a.png")).toBe(0);
    expect(dataUrlBytes("")).toBe(0);
  });
});

describe("fitWithin", () => {
  it("scales the longest edge down to the limit and keeps the aspect ratio", () => {
    const size = fitWithin(3200, 2400, MAX_EDGE_PX);
    expect(size.width).toBe(MAX_EDGE_PX);
    expect(size.height).toBe(1050);
  });

  it("scales a portrait photograph by its height", () => {
    const size = fitWithin(1200, 3000, MAX_EDGE_PX);
    expect(size.height).toBe(MAX_EDGE_PX);
    expect(size.width).toBe(560);
  });

  it("never enlarges a photograph that already fits", () => {
    expect(fitWithin(800, 600, MAX_EDGE_PX)).toEqual({ width: 800, height: 600 });
  });

  it("never produces a zero dimension", () => {
    const size = fitWithin(10_000, 3, 100);
    expect(size.height).toBeGreaterThanOrEqual(1);
    expect(size.width).toBe(100);
  });
});

describe("formatKilobytes", () => {
  it("switches to megabytes at a megabyte", () => {
    expect(formatKilobytes(240 * 1024)).toBe("240 KB");
    expect(formatKilobytes(2.4 * 1024 * 1024)).toBe("2.4 MB");
  });
});
