import { SUGGESTED_QUESTIONS, answerQuestion } from "@/lib/assistant/answer";
import type { AnswerBlock, AssistantAnswer } from "@/lib/assistant/types";

import { describe, expect, it } from "../support/harness";

/**
 * The answer engine, end to end.
 *
 * These assertions are about honesty as much as about content: every answer
 * carries the provenance statement, an unsupported question is refused rather
 * than filled, an experiment answer contains no numbers dressed up as results,
 * and a calculation's headline number equals the engine's.
 */

function ofKind<K extends AnswerBlock["kind"]>(
  answer: AssistantAnswer,
  kind: K,
): Extract<AnswerBlock, { kind: K }>[] {
  return answer.blocks.filter(
    (block): block is Extract<AnswerBlock, { kind: K }> => block.kind === kind,
  );
}

function notices(answer: AssistantAnswer) {
  return ofKind(answer, "notice");
}

const PROVENANCE_FRAGMENT = "LabReady AI content · Deterministic retrieval and calculations";

describe("the seven questions from the brief", () => {
  const questions = [
    "Explain Ohm's Law with an example.",
    "What is the purpose of a Zener diode?",
    "How do I perform a PN junction diode experiment?",
    "Why is my LED not glowing?",
    "Give me viva questions about rectifiers.",
    "Explain the working of a full-wave rectifier.",
    "Calculate current when voltage is 12 V and resistance is 1 kΩ.",
  ];

  it.each(questions.map((question) => [question] as const))(
    "answers %s",
    (question) => {
      const answer = answerQuestion(question);

      expect(answer.blocks.length).toBeGreaterThan(1);
      expect(answer.unresolved).toBeUndefined();
      expect(answer.sources.length).toBeGreaterThan(0);
      expect(answer.sources[0].href.startsWith("/")).toBe(true);
    },
  );

  it("states its provenance on every answer", () => {
    for (const question of questions) {
      const answer = answerQuestion(question);
      const stated = notices(answer).some((notice) =>
        notice.text.includes(PROVENANCE_FRAGMENT),
      );

      expect(stated).toBe(true);
    }
  });

  it("offers follow-ups that are real questions", () => {
    for (const question of questions) {
      const answer = answerQuestion(question);

      expect(answer.followUps.length).toBeGreaterThan(0);
      for (const followUp of answer.followUps) {
        expect(answerQuestion(followUp).blocks.length).toBeGreaterThan(0);
      }
    }
  });
});

describe("concept answers", () => {
  const answer = answerQuestion("Explain Ohm's Law with an example.");

  it("leads with a written explanation", () => {
    const paragraphs = ofKind(answer, "paragraph");

    expect(paragraphs.length).toBeGreaterThan(0);
    expect(paragraphs[0].text.length).toBeGreaterThan(40);
    expect(answer.intent).toBe("concept");
  });

  it("includes the formula", () => {
    const formulas = ofKind(answer, "formula");

    expect(formulas.length).toBeGreaterThan(0);
    expect(formulas[0].expression.length).toBeGreaterThan(0);
  });

  it("links to the modules it drew on", () => {
    const hrefs = answer.sources.map((source) => source.href);

    expect(hrefs).toContain("/viva");
  });
});

describe("experiment answers", () => {
  const answer = answerQuestion("How do I perform the PN junction diode experiment?");

  it("names the experiment and links to its page", () => {
    expect(answer.intent).toBe("experiment");
    expect(answer.headline).toContain("PN Junction Diode");
    expect(answer.sources[0].href).toMatch(/^\/experiments\//);
  });

  it("gives objectives, apparatus and numbered procedure", () => {
    const lists = ofKind(answer, "list");
    const titles = lists.map((list) => list.title);

    expect(titles).toContain("Objectives");
    expect(titles).toContain("Apparatus");
    expect(titles).toContain("Procedure");

    const procedure = lists.find((list) => list.title === "Procedure");
    expect(procedure?.ordered).toBe(true);
    expect(procedure?.items.length).toBeGreaterThan(0);
  });

  it("presents no measurement as a result", () => {
    // An observation table is empty until the student fills it, so an
    // experiment answer must not contain a computed-value block at all.
    expect(ofKind(answer, "values")).toHaveLength(0);
    expect(ofKind(answer, "working")).toHaveLength(0);
  });
});

describe("circuit answers", () => {
  const answer = answerQuestion("Explain the working of a full-wave rectifier.");

  it("names the circuit and links to its page", () => {
    expect(answer.intent).toBe("circuit");
    expect(answer.headline).toContain("Full-Wave Bridge Rectifier");
    expect(answer.sources[0].href).toBe("/circuit/bridge-rectifier");
  });

  it("lists the components and the operating steps", () => {
    const lists = ofKind(answer, "list");
    const titles = lists.map((list) => list.title);

    expect(titles).toContain("Components");
    expect(titles).toContain("How it works");
    expect(titles).toContain("Assumptions behind those numbers");
  });

  it("shows the governing equation", () => {
    expect(ofKind(answer, "formula").length).toBeGreaterThan(0);
  });
});

describe("viva answers", () => {
  const answer = answerQuestion("Give me viva questions about rectifiers.");

  it("returns questions with their answers", () => {
    const [viva] = ofKind(answer, "viva");

    expect(viva).toBeDefined();
    expect(viva.items.length).toBeGreaterThan(0);

    for (const item of viva.items) {
      expect(item.question.length).toBeGreaterThan(10);
      expect(item.answer.length).toBeGreaterThan(20);
      expect(item.topic.length).toBeGreaterThan(0);
    }
  });

  it("says the questions are written, not generated", () => {
    expect(
      notices(answer).some((notice) => notice.text.includes("not a university question bank")),
    ).toBe(true);
  });

  it("continues to a different page of questions on 'another one'", () => {
    const next = answerQuestion("Another one", { previous: answer });

    const first = ofKind(answer, "viva")[0].items.map((item) => item.id);
    const second = ofKind(next, "viva")[0].items.map((item) => item.id);

    expect(second.length).toBeGreaterThan(0);
    for (const id of second) expect(first).not.toContain(id);
  });
});

describe("troubleshooting answers", () => {
  const answer = answerQuestion("Why is my LED not glowing?");

  it("finds the written flow for the fault", () => {
    expect(answer.intent).toBe("troubleshoot");
    expect(answer.headline).toContain("LED not glowing");
    expect(answer.sources[0].href).toBe("/troubleshoot");
  });

  it("ranks causes without calling any of them confirmed", () => {
    const lists = ofKind(answer, "list");
    const causes = lists.find((list) => list.title?.startsWith("Ranked causes"));

    expect(causes).toBeDefined();
    expect(causes?.items.length).toBeGreaterThan(1);
    expect(
      notices(answer).some((notice) =>
        notice.text.includes("Nothing is confirmed yet"),
      ),
    ).toBe(true);
  });

  it("carries a safety line", () => {
    expect(notices(answer).some((notice) => notice.tone === "safety")).toBe(true);
  });

  it("refuses to guess when no flow matches", () => {
    const unknown = answerQuestion("Why is my flux capacitor not working?");

    expect(unknown.intent).toBe("troubleshoot");
    expect(unknown.blocks.length).toBeGreaterThan(0);
    expect(ofKind(unknown, "paragraph")[0].text).toContain("will not guess");
  });
});

describe("calculation answers", () => {
  const answer = answerQuestion(
    "Calculate current when voltage is 12 V and resistance is 1 kΩ.",
  );

  it("leads with the computed quantity, not an input", () => {
    const [values] = ofKind(answer, "values");

    expect(values.primary).toBe("I");
    expect(values.items.find((item) => item.symbol === "I")?.formatted).toBe("12 mA");
  });

  it("shows the working and the formula behind it", () => {
    const [working] = ofKind(answer, "working");

    expect(working.steps.length).toBeGreaterThan(0);
    expect(working.steps[0].formula.length).toBeGreaterThan(0);
    expect(working.steps[0].substitution.length).toBeGreaterThan(0);
  });

  it("links to the calculator that produced it", () => {
    expect(answer.sources[0].href).toBe("/calculator/ohms-law");
  });

  it("warns about stored energy when a capacitor is involved", () => {
    const rc = answerQuestion("Calculate the time constant of 10 kΩ and 10 µF");

    expect(
      notices(rc).some(
        (notice) => notice.tone === "safety" && notice.text.includes("Discharge"),
      ),
    ).toBe(true);
  });

  it("warns above 50 V", () => {
    const mains = answerQuestion(
      "Calculate current when voltage is 240 V and resistance is 1 kΩ",
    );

    expect(
      notices(mains).some((notice) => notice.text.includes("above 50 V")),
    ).toBe(true);
  });

  it("says what it read when the quantities do not fit a calculator", () => {
    const confused = answerQuestion("Calculate with 10 V and 5 V");
    const lists = ofKind(confused, "list");

    expect(lists.some((list) => list.title === "What I read from your question")).toBe(true);
  });
});

describe("refusals", () => {
  it("says the knowledge base does not cover an unrelated question", () => {
    const answer = answerQuestion("What is the weather in Chennai?");

    expect(answer.unresolved).toBe(true);
    expect(answer.sources).toHaveLength(0);
    expect(ofKind(answer, "paragraph")[0].text).toContain("will not fill the gap");
  });

  it("points at the modules that do exist", () => {
    const answer = answerQuestion("Who won the 1998 world cup?");
    const lists = ofKind(answer, "list");

    expect(lists.some((list) => list.title === "What I can help with")).toBe(true);
  });

  it("asks for a question when the input is empty", () => {
    const answer = answerQuestion("   ");

    expect(answer.headline).toBe("Type a question first");
    expect(answer.followUps).toEqual([...SUGGESTED_QUESTIONS]);
  });

  it("asks which part when a continuation has nothing to continue", () => {
    const answer = answerQuestion("Another one");

    expect(answer.headline).toContain("Which part");
  });
});

describe("follow-up handling", () => {
  it("does not treat a new subject as a continuation", () => {
    const viva = answerQuestion("Give me viva questions about rectifiers.");
    const next = answerQuestion("Explain the working of the bridge rectifier", {
      previous: viva,
    });

    expect(next.intent).toBe("circuit");
  });

  it("goes deeper into the previous circuit on 'explain more'", () => {
    const circuit = answerQuestion("Explain the working of a full-wave rectifier.");
    const deeper = answerQuestion("explain more", { previous: circuit });

    expect(deeper.intent).toBe("circuit");
    expect(deeper.blocks.length).toBeGreaterThan(1);
  });
});
