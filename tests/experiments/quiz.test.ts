import { EXPERIMENTS } from "@/lib/experiments";
import {
  filterExperimentQuizQuestions,
  isExperimentQuizAnswerCorrect,
  selectExperimentQuizQuestions,
  validateExperimentQuizQuestion,
} from "@/lib/experiments/quiz";

import { describe, expect, it } from "../support/harness";

describe("experiment-specific viva quiz bank", () => {
  it("provides unique, validated questions at all three difficulty levels for every guide", () => {
    const ids = new Set<string>();

    for (const experiment of EXPERIMENTS) {
      const questions = experiment.vivaQuiz ?? [];
      expect(questions.length).toBeGreaterThan(0);

      for (const difficulty of ["Beginner", "Intermediate", "Advanced"] as const) {
        expect(filterExperimentQuizQuestions(questions, difficulty).length).toBeGreaterThan(0);
      }

      for (const question of questions) {
        expect(validateExperimentQuizQuestion(question)).toBe(true);
        expect(ids.has(question.id)).toBe(false);
        ids.add(question.id);
      }
    }
  });

  it("filters by the selected experiment's difficulty and never repeats a question", () => {
    const experiment = EXPERIMENTS[0];
    const questions = experiment.vivaQuiz ?? [];
    const beginner = filterExperimentQuizQuestions(questions, "Beginner");
    const selected = selectExperimentQuizQuestions(beginner, 20, () => 0);

    expect(selected.length).toBe(beginner.length);
    expect(new Set(selected.map((question) => question.id)).size).toBe(selected.length);
    expect(selected.every((question) => question.difficulty === "Beginner")).toBe(true);
  });

  it("marks only the declared answer as correct and rejects an unknown option", () => {
    const question = EXPERIMENTS[0].vivaQuiz?.[0];
    if (!question) throw new Error("expected a curated experiment quiz question");

    expect(isExperimentQuizAnswerCorrect(question, question.correctOptionId)).toBe(true);
    expect(isExperimentQuizAnswerCorrect(question, "not-an-option")).toBe(false);
    expect(isExperimentQuizAnswerCorrect(question, question.options[1].id)).toBe(false);
  });

  it("does not reuse exact Viva or quiz question text across experiments", () => {
    const seen = new Set<string>();
    for (const experiment of EXPERIMENTS) {
      for (const question of [
        ...experiment.viva.map((item) => item.question),
        ...(experiment.vivaQuiz ?? []).map((item) => item.question),
      ]) {
        expect(seen.has(question)).toBe(false);
        seen.add(question);
      }
    }
  });

  it("keeps the op-amp explanations conditional on linear negative feedback", () => {
    const experiment = EXPERIMENTS.find((entry) => entry.slug === "opamp-amplifiers");
    if (!experiment) throw new Error("missing op-amp experiment");
    const virtualGround = experiment.viva.find((item) => item.question.startsWith("What is a virtual ground"));
    const bandwidth = experiment.viva.find((item) => item.question.startsWith("What is the gain-bandwidth product"));
    expect(virtualGround?.answer).toContain("linear region");
    expect(virtualGround?.answer).toContain("saturating");
    expect(bandwidth?.answer).toContain("noise gain");
    expect(bandwidth?.answer).toContain("1 + R_f/R₁");
  });
});
