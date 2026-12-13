import {
  detectTarget,
  groupQuantities,
  parseQuantities,
} from "@/lib/assistant/quantities";

import { describe, expect, it } from "../support/harness";

/**
 * Reading units out of a typed question.
 *
 * The calculator's own unit table is a set of dropdown options; this one has to
 * survive whatever a student types, which is a different problem. The cases
 * below are the ones that would produce a wrong answer rather than an error if
 * they were mishandled — a megaohm read as a milliohm is a factor of a billion.
 */

function only(text: string) {
  const quantities = parseQuantities(text);
  expect(quantities).toHaveLength(1);
  return quantities[0];
}

describe("SI prefixes", () => {
  it("reads a plain unit at scale 1", () => {
    expect(only("12 V").value).toBe(12);
    expect(only("12 V").kind).toBe("voltage");
    expect(only("470 Ω").value).toBe(470);
  });

  it("keeps MΩ and mΩ apart", () => {
    expect(only("2.2 MΩ").value).toBeCloseTo(2.2e6, 6);
    expect(only("2.2 mΩ").value).toBeCloseTo(2.2e-3, 9);
  });

  it("scales every prefix the calculator offers", () => {
    expect(only("500 mV").value).toBeCloseTo(0.5, 12);
    expect(only("5 kV").value).toBe(5000);
    expect(only("250 mA").value).toBeCloseTo(0.25, 12);
    expect(only("40 µA").value).toBeCloseTo(40e-6, 12);
    expect(only("4.7 kΩ").value).toBe(4700);
    expect(only("30 mW").value).toBeCloseTo(0.03, 12);
    expect(only("2 kW").value).toBe(2000);
    expect(only("10 mF").value).toBeCloseTo(0.01, 12);
    expect(only("10 µF").value).toBeCloseTo(10e-6, 12);
    expect(only("10 nF").value).toBeCloseTo(10e-9, 12);
    expect(only("10 pF").value).toBeCloseTo(10e-12, 15);
    expect(only("100 mH").value).toBeCloseTo(0.1, 12);
    expect(only("10 µH").value).toBeCloseTo(10e-6, 12);
    expect(only("1 kHz").value).toBe(1000);
    expect(only("2.4 MHz").value).toBeCloseTo(2.4e6, 6);
  });

  it("accepts the micro sign and the Greek mu as the same prefix", () => {
    expect(only("10 µF").value).toBeCloseTo(only("10 μF").value, 15);
  });

  it("accepts spelled-out unit names", () => {
    expect(only("4.7 kiloohm").value).toBe(4700);
    expect(only("220 ohms").value).toBe(220);
    expect(only("1.5 volts").value).toBe(1.5);
    expect(only("100 microfarads").value).toBeCloseTo(100e-6, 12);
  });

  it("accepts the shorthand an engineer writes on a parts list", () => {
    expect(only("10 k").value).toBe(10000);
    expect(only("2.2 M").value).toBeCloseTo(2.2e6, 6);
    expect(only("100 R").value).toBe(100);
  });
});

describe("what it refuses to guess", () => {
  it("ignores a number with no unit", () => {
    expect(parseQuantities("100 and 220 ohms")).toHaveLength(1);
    expect(parseQuantities("3 resistors")).toHaveLength(0);
  });

  it("ignores an unknown unit word", () => {
    expect(parseQuantities("5 bananas")).toHaveLength(0);
  });

  it("does not read a bare metric length as an electrical quantity", () => {
    expect(parseQuantities("5 m of wire")).toHaveLength(0);
  });

  it("returns nothing for a question with no numbers", () => {
    expect(parseQuantities("Explain Ohm's law")).toHaveLength(0);
  });
});

describe("reading a whole question", () => {
  it("finds both quantities in the brief's example", () => {
    const quantities = parseQuantities(
      "Calculate current when voltage is 12 V and resistance is 1 kΩ",
    );

    expect(quantities).toHaveLength(2);
    expect(quantities[0].kind).toBe("voltage");
    expect(quantities[0].value).toBe(12);
    expect(quantities[1].kind).toBe("resistance");
    expect(quantities[1].value).toBe(1000);
  });

  it("groups repeated quantities of the same kind in order", () => {
    const grouped = groupQuantities(parseQuantities("100 Ω and 220 Ω and 330 Ω"));

    expect(grouped.resistance).toEqual([100, 220, 330]);
  });

  it("keeps scientific notation", () => {
    expect(only("1e3 Ω").value).toBe(1000);
    expect(only("2.5e-6 F").value).toBeCloseTo(2.5e-6, 15);
  });
});

describe("the quantity the student asked for", () => {
  it("recognises a named target", () => {
    expect(detectTarget("calculate the current")).toBe("current");
    expect(detectTarget("what is the power dissipated")).toBe("power");
    expect(detectTarget("find the time constant")).toBe("time");
  });

  it("returns nothing when no target is named", () => {
    expect(detectTarget("calculate with 12 V and 1 kΩ")).toBeUndefined();
  });
});
