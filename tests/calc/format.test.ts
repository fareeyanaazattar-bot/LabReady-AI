import { describe, expect, it } from "../support/harness";
import {
  formatEngineering,
  formatNumber,
  parseNumericInput,
} from "../../lib/calc/format";

describe("formatEngineering", () => {
  it("picks the engineering prefix a student reads off the meter", () => {
    expect(formatEngineering(4700, "Ω")).toBe("4.7 kΩ");
    expect(formatEngineering(1e-6, "F")).toBe("1 µF");
    expect(formatEngineering(1e-9, "F")).toBe("1 nF");
    expect(formatEngineering(1e-12, "F")).toBe("1 pF");
    expect(formatEngineering(2_200_000, "Ω")).toBe("2.2 MΩ");
  });

  it("keeps values between 1 and 1000 in the base unit", () => {
    expect(formatEngineering(24, "Ω")).toBe("24 Ω");
    expect(formatEngineering(159.155, "Hz")).toBe("159.2 Hz");
    expect(formatEngineering(0.0005, "A")).toBe("500 µA");
  });

  it("handles zero and negatives", () => {
    expect(formatEngineering(0, "V")).toBe("0 V");
    expect(formatEngineering(-5, "V")).toBe("-5 V");
    expect(formatEngineering(-4700, "Ω")).toBe("-4.7 kΩ");
  });

  it("never returns NaN or Infinity text", () => {
    expect(formatEngineering(Number.NaN, "V")).toBe("—");
    expect(formatEngineering(Number.POSITIVE_INFINITY, "V")).toBe("—");
  });

  it("falls back to the smallest prefix below 1 pico", () => {
    expect(formatEngineering(1e-15, "F")).toBe("0.001 pF");
  });

  it("drops floating-point noise", () => {
    // 0.1 * 3 in binary floating point is 0.30000000000000004
    expect(formatEngineering(0.1 * 3, "V")).toBe("300 mV");
  });
});

describe("formatNumber", () => {
  it("formats plain numbers without a prefix", () => {
    expect(formatNumber(42)).toBe("42");
    expect(formatNumber(0.5)).toBe("0.5");
    expect(formatNumber(Number.NaN)).toBe("—");
  });
});

describe("parseNumericInput", () => {
  it("accepts plain decimals and surrounding whitespace", () => {
    expect(parseNumericInput("4.7")).toBe(4.7);
    expect(parseNumericInput("  12 ")).toBe(12);
    expect(parseNumericInput("-3")).toBe(-3);
    expect(parseNumericInput("0")).toBe(0);
  });

  it("rejects empty, non-numeric and non-finite input", () => {
    expect(parseNumericInput("")).toBeNull();
    expect(parseNumericInput("   ")).toBeNull();
    expect(parseNumericInput("abc")).toBeNull();
    expect(parseNumericInput("Infinity")).toBeNull();
    expect(parseNumericInput("1,5")).toBeNull();
  });
});
