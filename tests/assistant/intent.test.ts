import { detectIntent, isExpandRequest, isFollowUp } from "@/lib/assistant/intent";

import { describe, expect, it } from "../support/harness";

/**
 * Intent classification.
 *
 * The seven questions from the phase brief are the acceptance list: each one
 * has to reach the module that can actually answer it, because the answer
 * builder is chosen from this result. The rest of the suite pins the ordering
 * decisions that make those seven work — a calculation before a concept, a
 * fault before a concept, a module noun before the default.
 */

describe("the questions in the brief", () => {
  const cases: ReadonlyArray<readonly [string, string]> = [
    ["Explain Ohm's Law with an example.", "concept"],
    ["What is the purpose of a Zener diode?", "concept"],
    ["How do I perform a PN junction diode experiment?", "experiment"],
    ["Why is my LED not glowing?", "troubleshoot"],
    ["Give me viva questions about rectifiers.", "viva"],
    ["Explain the working of a full-wave rectifier.", "circuit"],
    ["Calculate current when voltage is 12 V and resistance is 1 kΩ.", "calculation"],
  ];

  it.each(cases)("%s", (question, expected) => {
    expect(detectIntent(question).kind).toBe(expected);
  });
});

describe("ordering rules", () => {
  it("treats two measured quantities as a calculation even when it says explain", () => {
    const intent = detectIntent(
      "Explain the current when voltage is 12 V and resistance is 1 kΩ",
    );

    expect(intent.kind).toBe("calculation");
    expect(intent.quantities).toHaveLength(2);
  });

  it("does not treat one measured value as a calculation", () => {
    const intent = detectIntent("What is the purpose of a 5 V zener diode?");

    expect(intent.kind).toBe("concept");
    expect(intent.quantities).toHaveLength(1);
  });

  it("reads a fault symptom as troubleshooting before it reads it as a concept", () => {
    expect(detectIntent("Why is my rectifier output incorrect?").kind).toBe("troubleshoot");
    expect(detectIntent("My zener diode is not regulating").kind).toBe("troubleshoot");
  });

  it("keeps a concept question out of troubleshooting", () => {
    expect(detectIntent("What is not a linear device?").kind).toBe("concept");
  });

  it("prefers the experiment noun over the circuit noun", () => {
    const intent = detectIntent(
      "How do I perform the PN junction diode experiment circuit connections?",
    );

    expect(intent.kind).toBe("experiment");
    expect(intent.marker).toBe("experiment");
  });

  it("sends a circuit question with no module noun to the circuit explainer", () => {
    expect(detectIntent("Explain the working of the bridge rectifier").kind).toBe("circuit");
  });

  it("treats a bare topic as a concept question", () => {
    expect(detectIntent("zener diode").kind).toBe("concept");
    expect(detectIntent("kirchhoff").kind).toBe("concept");
  });

  it("refuses to classify an empty question", () => {
    expect(detectIntent("").kind).toBe("unsupported");
    expect(detectIntent("   ").kind).toBe("unsupported");
  });

  it("drops stop words from the search terms", () => {
    const intent = detectIntent("What is the purpose of a Zener diode?");

    expect(intent.terms).toContain("zener");
    expect(intent.terms).toContain("diode");
    expect(intent.terms).not.toContain("what");
    expect(intent.terms).not.toContain("the");
  });

  it("matches the apostrophe-free spelling of Ohm's law", () => {
    const intent = detectIntent("explain ohms law");

    expect(intent.terms).toContain("ohms");
    expect(intent.terms).toContain("law");
  });
});

describe("follow-ups", () => {
  it("recognises a bare continuation", () => {
    expect(isFollowUp("Another one")).toBe(true);
    expect(isFollowUp("another one")).toBe(true);
    expect(isFollowUp("more")).toBe(true);
    expect(isFollowUp("Next")).toBe(true);
  });

  it("does not treat a new subject as a continuation", () => {
    expect(isFollowUp("more about zener diodes")).toBe(false);
    expect(isFollowUp("Give me viva questions about rectifiers")).toBe(false);
  });

  it("recognises a request to go deeper", () => {
    expect(isExpandRequest("why")).toBe(true);
    expect(isExpandRequest("explain more")).toBe(true);
    expect(isExpandRequest("What is a diode?")).toBe(false);
  });
});
