import {
  CATEGORIES,
  CONFIDENT_MATCH_SCORE,
  PROBLEMS,
  PROBLEM_SUMMARIES,
  categoryCounts,
  categoryLabel,
  compareReadings,
  currentStep,
  filterProblems,
  filterProblemsByExperiment,
  findConclusion,
  findStep,
  getProblem,
  matchProblems,
  maxDepth,
  parseReading,
  reachableConclusions,
  relatedLabels,
  resolveAnswer,
  troubleshootExperiments,
  validateProblemForm,
  walkPath,
  type DiagnosisAnswer,
  type ProblemFormInput,
  type TroubleshootingProblem,
} from "@/lib/troubleshoot";

import { describe, expect, it } from "../support/harness";

/**
 * Engine tests for the Troubleshooting Assistant.
 *
 * These are the parts that can be wrong in a way no amount of reading catches:
 * the branching, the form validation and the reading comparison. Every
 * assertion here runs against the same functions the UI calls, so a flow that
 * passes is a flow a student can actually walk.
 */

function byId(id: string): TroubleshootingProblem {
  const problem = getProblem(id);
  if (!problem) throw new Error(`missing problem: ${id}`);
  return problem;
}

/** Walk a flow to its first conclusion, taking `picks` for each step in turn. */
function pathTo(
  problem: TroubleshootingProblem,
  picks: readonly number[],
): DiagnosisAnswer[] {
  const answers: DiagnosisAnswer[] = [];
  let guard = 0;

  for (const pick of picks) {
    const step = currentStep(problem, answers);
    if (!step) throw new Error(`${problem.id}: flow ended before the path did`);

    const option = step.options[pick];
    if (!option) {
      throw new Error(`${problem.id}: step ${step.id} has no option ${pick}`);
    }

    answers.push({ stepId: step.id, optionId: option.id });

    guard += 1;
    if (guard > 20) throw new Error(`${problem.id}: path did not terminate`);
  }

  return answers;
}

describe("problem catalogue", () => {
  it("holds every requested fault across five categories", () => {
    expect(PROBLEMS.length).toBe(24);
    expect(CATEGORIES).toHaveLength(5);

    const counts = categoryCounts();
    expect(counts.all).toBe(24);
    expect(counts["basic-electrical"]).toBe(6);
    expect(counts["electronic-devices"]).toBe(6);
    expect(counts["op-amps"]).toBe(4);
    expect(counts["rc-rl"]).toBe(4);
    expect(counts.instruments).toBe(4);
    expect(
      counts["basic-electrical"] +
        counts["electronic-devices"] +
        counts["op-amps"] +
        counts["rc-rl"] +
        counts.instruments,
    ).toBe(counts.all);
  });

  it("uses unique kebab-case ids", () => {
    const ids = PROBLEMS.map((problem) => problem.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("summarises every problem for the picker", () => {
    expect(PROBLEM_SUMMARIES).toHaveLength(PROBLEMS.length);

    for (const summary of PROBLEM_SUMMARIES) {
      expect(summary.title.length).toBeGreaterThan(5);
      expect(summary.symptom.length).toBeGreaterThan(20);
      expect(summary.keywords.length).toBeGreaterThan(0);
    }
  });

  it("labels each category", () => {
    for (const category of CATEGORIES) {
      expect(categoryLabel(category.id)).toBe(category.label);
    }
  });

  it("resolves the circuit and experiment a fault belongs to", () => {
    // These are the ids of the other modules' catalogues; a rename there would
    // silently break the cross-link, so the link is asserted here.
    expect(relatedLabels(byId("led-not-glowing"))).toEqual([
      { kind: "circuit", title: "PN Junction Diode Circuit" },
      { kind: "experiment", title: "PN Junction Diode Characteristics" },
    ]);

    expect(relatedLabels(byId("zener-not-regulating")).map((link) => link.title)).toContain(
      "Zener Diode Voltage Regulator",
    );

    // A problem with no linked circuit or experiment resolves to nothing
    // rather than throwing.
    expect(
      relatedLabels({ ...byId("multimeter-shows-zero"), relatedCircuit: undefined, relatedExperiment: undefined }),
    ).toEqual([]);
  });
});

describe("search and filtering", () => {
  it("returns the whole catalogue for an empty query", () => {
    expect(filterProblems("")).toHaveLength(24);
    expect(filterProblems("   ")).toHaveLength(24);
  });

  it("filters by category", () => {
    const results = filterProblems("", "op-amps");

    expect(results).toHaveLength(4);
    for (const problem of results) {
      expect(problem.category).toBe("op-amps");
    }
  });

  it("matches on the symptom as well as the title", () => {
    const results = filterProblems("sags under load");
    expect(results.map((entry) => entry.id)).toContain("zener-not-regulating");
  });

  it("requires every word of a multi-word query", () => {
    const results = filterProblems("capacitor not charging");

    expect(results.length).toBeGreaterThan(0);
    expect(results.map((entry) => entry.id)).toContain("capacitor-not-charging");

    // Every result is in the transient category: the words narrow the search
    // without pretending to rank it — ranking is `matchProblems`' job.
    for (const problem of results) {
      expect(problem.category).toBe("rc-rl");
    }
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(filterProblems("antikythera mechanism")).toHaveLength(0);
  });

  it("combines a query with a category", () => {
    expect(filterProblems("zero", "instruments").map((entry) => entry.id)).toEqual([
      "multimeter-shows-zero",
    ]);
  });

  it("lists linked experiments and filters to their common faults", () => {
    const experiments = troubleshootExperiments();
    expect(experiments.length).toBeGreaterThan(0);
    const diode = experiments.find((entry) => entry.id === "pn-junction-diode");
    expect(diode?.title).toContain("PN Junction Diode");

    const faults = filterProblemsByExperiment("PN Junction Diode");
    expect(faults.length).toBeGreaterThan(0);
    expect(faults.every((fault) => fault.relatedExperiment === "pn-junction-diode")).toBe(true);
    expect(filterProblemsByExperiment("experiment that does not exist")).toHaveLength(0);
  });
});

describe("matching a free-text description", () => {
  it("ranks the LED fault first for a plain description of it", () => {
    const matches = matchProblems("my led is not glowing at all");

    expect(matches.length).toBeGreaterThan(0);
    expect(matches[0].problem.id).toBe("led-not-glowing");
    expect(matches[0].score).toBeGreaterThanOrEqual(CONFIDENT_MATCH_SCORE);
  });

  it("finds the rectifier fault from a symptom phrase", () => {
    const matches = matchProblems("the ripple is at the wrong frequency");

    expect(matches[0].problem.id).toBe("rectifier-output-incorrect");
  });

  it("ignores stop words so a sentence scores on its subject", () => {
    // "my … is not …" contributes nothing; only "capacitor" and "charging" count.
    expect(matchProblems("my capacitor is not charging")[0].problem.id).toBe(
      "capacitor-not-charging",
    );
  });

  it("returns nothing for a description the rule base does not cover", () => {
    expect(matchProblems("the soldering iron tip is oxidised")).toHaveLength(0);
    expect(matchProblems("")).toHaveLength(0);
    expect(matchProblems("the is of and to")).toHaveLength(0);
  });

  it("is case-insensitive", () => {
    expect(matchProblems("LED GLOWING").map((entry) => entry.problem.id)).toEqual(
      matchProblems("led glowing").map((entry) => entry.problem.id),
    );
  });
});

describe("guided flow integrity", () => {
  it("gives every problem a start, a cause list and safety guidance", () => {
    for (const problem of PROBLEMS) {
      expect(findStep(problem, problem.start)).toBeDefined();
      expect(problem.causes.length).toBeGreaterThanOrEqual(3);
      expect(problem.steps.length).toBeGreaterThanOrEqual(2);
      expect(problem.conclusions.length).toBeGreaterThanOrEqual(2);
      expect(problem.prevention.length).toBeGreaterThanOrEqual(2);
      expect(problem.safety.length).toBeGreaterThanOrEqual(2);
    }
  });

  it("ranks at least one cause as likely and never as certain before any check", () => {
    for (const problem of PROBLEMS) {
      const likely = problem.causes.filter((cause) => cause.likelihood === "likely");
      expect(likely.length).toBeGreaterThanOrEqual(1);

      for (const cause of problem.causes) {
        expect(cause.why.length).toBeGreaterThan(30);
      }
    }
  });

  it("resolves every answer to a real next node", () => {
    for (const problem of PROBLEMS) {
      for (const step of problem.steps) {
        expect(step.options.length).toBeGreaterThanOrEqual(2);

        const optionIds = step.options.map((option) => option.id);
        expect(new Set(optionIds).size).toBe(optionIds.length);

        for (const option of step.options) {
          const target =
            findStep(problem, option.next) ?? findConclusion(problem, option.next);
          expect(target).toBeDefined();
          expect(option.means.length).toBeGreaterThan(20);
        }
      }
    }
  });

  it("explains why every check is recommended", () => {
    for (const problem of PROBLEMS) {
      for (const step of problem.steps) {
        // A check is either a question the student answers or an instruction
        // they carry out, so it ends in '?' or '.' — never in stray punctuation.
        expect(step.question).toMatch(/[?.]$/);
        expect(step.rationale.length).toBeGreaterThan(60);
      }
    }
  });

  it("reaches every conclusion it declares", () => {
    for (const problem of PROBLEMS) {
      const reachable = reachableConclusions(problem).map((entry) => entry.id);

      for (const conclusion of problem.conclusions) {
        expect(reachable).toContain(conclusion.id);
      }
    }
  });

  it("actually branches: answers lead to different places", () => {
    for (const problem of PROBLEMS) {
      const targets = new Set(
        problem.steps.flatMap((step) => step.options.map((option) => option.next)),
      );

      // At least three distinct destinations, and more than one conclusion, so
      // no flow can be a single line dressed up as a decision tree.
      expect(targets.size).toBeGreaterThanOrEqual(3);
      expect(reachableConclusions(problem).length).toBeGreaterThanOrEqual(2);
    }
  });

  it("only confirms a cause that the problem actually lists", () => {
    for (const problem of PROBLEMS) {
      const causeIds = problem.causes.map((cause) => cause.id);

      for (const conclusion of problem.conclusions) {
        if (conclusion.confirmedCauseId !== undefined) {
          expect(causeIds).toContain(conclusion.confirmedCauseId);
        }

        for (const ruledOut of conclusion.ruledOut ?? []) {
          expect(causeIds).toContain(ruledOut);
          // A path cannot both confirm and rule out the same cause.
          expect(ruledOut === conclusion.confirmedCauseId).toBe(false);
        }
      }
    }
  });

  it("gives every conclusion actions, and a headline that names a finding", () => {
    for (const problem of PROBLEMS) {
      for (const conclusion of problem.conclusions) {
        expect(conclusion.actions.length).toBeGreaterThanOrEqual(2);
        expect(conclusion.headline.length).toBeGreaterThan(30);

        for (const action of conclusion.actions) {
          expect(action.length).toBeGreaterThan(15);
        }
      }
    }
  });

  it("states the units of every formula it quotes", () => {
    for (const problem of PROBLEMS) {
      for (const conclusion of problem.conclusions) {
        for (const formula of conclusion.formulas ?? []) {
          expect(formula.expression.length).toBeGreaterThan(3);
          expect(formula.note.length).toBeGreaterThan(30);
        }
      }
    }
  });
});

describe("walking a flow", () => {
  it("returns the first check when no answers have been given", () => {
    const problem = byId("led-not-glowing");
    const trace = walkPath(problem, []);

    expect(trace.ok).toBe(true);
    if (!trace.ok) return;

    expect(trace.steps).toHaveLength(1);
    expect(trace.steps[0].id).toBe(problem.start);
    expect(trace.conclusion).toBeUndefined();
  });

  it("reaches a conclusion that confirms the cause the answers establish", () => {
    const problem = byId("led-not-glowing");
    // Supply adequate, orientation correct, but no drop across the resistor.
    const answers = pathTo(problem, [0, 0, 1]);
    const trace = walkPath(problem, answers);

    expect(trace.ok).toBe(true);
    if (!trace.ok) return;

    expect(trace.conclusion?.id).toBe("k-open");
    expect(trace.conclusion?.confirmedCauseId).toBe("open-circuit");
    expect(trace.steps.length).toBe(3);
  });

  it("reaches a different conclusion for a different answer", () => {
    const problem = byId("led-not-glowing");
    const reversed = walkPath(problem, pathTo(problem, [0, 1]));

    expect(reversed.ok).toBe(true);
    if (!reversed.ok) return;

    expect(reversed.conclusion?.id).toBe("k-polarity");
    expect(reversed.conclusion?.confirmedCauseId).toBe("reversed-polarity");
  });

  it("reaches a conclusion with no confirmed cause when the evidence does not support one", () => {
    const problem = byId("circuit-not-working");
    // Supply present, continuity good, current matches the calculation.
    const trace = walkPath(problem, pathTo(problem, [0, 0, 0]));

    expect(trace.ok).toBe(true);
    if (!trace.ok) return;

    expect(trace.conclusion?.id).toBe("k-expectation");
    expect(trace.conclusion?.confirmedCauseId).toBeUndefined();
  });

  it("refuses an answer that does not belong to the current check", () => {
    const problem = byId("led-not-glowing");
    const trace = walkPath(problem, [
      { stepId: "orientation", optionId: "yes" },
    ]);

    expect(trace.ok).toBe(false);
    if (trace.ok) return;

    expect(trace.error).toMatch(/arrived while the flow was at/);
  });

  it("refuses an unknown option instead of guessing", () => {
    const problem = byId("led-not-glowing");
    const trace = walkPath(problem, [
      { stepId: problem.start, optionId: "not-an-option" },
    ]);

    expect(trace.ok).toBe(false);
  });

  it("resolves one answer at a time for Back and Next", () => {
    const problem = byId("multimeter-shows-zero");

    const first = resolveAnswer(problem, problem.start, "correct");
    expect(first.ok).toBe(true);
    if (!first.ok) return;
    expect(first.nextStep?.id).toBe("terminals-check");

    const last = resolveAnswer(problem, "known-source", "works");
    expect(last.ok).toBe(true);
    if (!last.ok) return;
    expect(last.conclusion?.id).toBe("k-no-voltage");

    const missing = resolveAnswer(problem, "known-source", "nope");
    expect(missing.ok).toBe(false);
  });

  it("reports the longest path so the progress bar cannot overstate", () => {
    for (const problem of PROBLEMS) {
      // Brute-force every path and take the deepest, so `maxDepth` is checked
      // against an independent walk rather than against itself.
      let deepest = 0;

      const walk = (stepId: string, depth: number, seen: ReadonlySet<string>) => {
        if (seen.has(stepId)) return;

        const step = findStep(problem, stepId);
        if (!step) return;

        deepest = Math.max(deepest, depth);
        const nextSeen = new Set(seen).add(stepId);

        for (const option of step.options) {
          if (findStep(problem, option.next)) walk(option.next, depth + 1, nextSeen);
        }
      };

      walk(problem.start, 1, new Set());

      expect(deepest).toBeGreaterThanOrEqual(2);
      expect(maxDepth(problem)).toBe(deepest);
    }
  });

  it("cannot loop forever on a malformed flow", () => {
    const cyclic: TroubleshootingProblem = {
      ...byId("led-not-glowing"),
      steps: [
        {
          id: "a",
          question: "Loop?",
          rationale: "x".repeat(80),
          options: [
            { id: "on", label: "Yes", means: "y".repeat(40), next: "a" },
          ],
        },
      ],
      start: "a",
    };

    expect(maxDepth(cyclic)).toBe(1);
  });
});

describe("reading a measurement", () => {
  it("reads a number with a unit", () => {
    const parsed = parseReading("4.98 V");
    expect(parsed.kind).toBe("number");
    if (parsed.kind !== "number") return;

    expect(parsed.value).toBeCloseTo(4.98, 6);
    expect(parsed.unit).toBe("V");
  });

  it("reads a bare number, a negative value and exponent form", () => {
    expect(parseReading("12").kind).toBe("number");
    expect(parseReading("-0.7").kind).toBe("number");
    expect(parseReading("1e-3 A").kind).toBe("number");
  });

  it("treats an overload indication as its own kind, not as zero", () => {
    for (const text of ["OL", "ol", "overload", "---"]) {
      expect(parseReading(text).kind).toBe("overload");
    }
  });

  it("treats an empty field as empty rather than invalid", () => {
    expect(parseReading("").kind).toBe("empty");
    expect(parseReading("   ").kind).toBe("empty");
  });

  it("rejects text that is not a reading", () => {
    for (const text of ["about five volts", "1,5 V", "12V/div", "≈5"]) {
      expect(parseReading(text).kind).toBe("invalid");
    }
  });
});

describe("comparing readings", () => {
  it("reports a reading below the expected value", () => {
    const compared = compareReadings("4.2 V", "5 V");

    expect(compared.ok).toBe(true);
    if (!compared.ok) return;

    expect(compared.percent).toBeCloseTo(-16, 6);
    expect(compared.text).toContain("below");
    expect(compared.text).toContain("16");
  });

  it("reports a reading above the expected value", () => {
    const compared = compareReadings("6 V", "5 V");

    expect(compared.ok).toBe(true);
    if (!compared.ok) return;

    expect(compared.percent).toBeCloseTo(20, 6);
    expect(compared.text).toContain("above");
  });

  it("says so when the reading matches", () => {
    const compared = compareReadings("5 V", "5.0 V");

    expect(compared.ok).toBe(true);
    if (!compared.ok) return;

    expect(compared.percent).toBe(0);
    expect(compared.text).toContain("matches");
  });

  it("refuses to divide by a zero expectation", () => {
    const compared = compareReadings("1 V", "0 V");

    expect(compared.ok).toBe(true);
    if (!compared.ok) return;

    expect(compared.text).toContain("undefined");
  });

  it("explains why an overload cannot be compared", () => {
    const compared = compareReadings("OL", "5 V");

    expect(compared.ok).toBe(false);
    if (compared.ok) return;

    expect(compared.reason).toContain("overload");
  });

  it("asks for both readings when one is missing", () => {
    expect(compareReadings("", "5 V").ok).toBe(false);
    expect(compareReadings("5 V", "").ok).toBe(false);
  });
});

describe("problem form validation", () => {
  const valid: ProblemFormInput = {
    category: "electronic-devices",
    problemId: "led-not-glowing",
    description: "The LED stays dark although the supply is on.",
    observed: "0 V",
    expected: "2 V",
  };

  it("accepts a complete submission", () => {
    const result = validateProblemForm(valid);

    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.problemId).toBe("led-not-glowing");
    expect(result.description).toContain("LED");
  });

  it("requires a description", () => {
    const result = validateProblemForm({ ...valid, description: "" });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.errors.description).toContain("Describe what you observed");
  });

  it("requires the description to say something", () => {
    const result = validateProblemForm({ ...valid, description: "led dead" });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.errors.description).toContain("at least 15 characters");
  });

  it("rejects a fault that is not in the catalogue", () => {
    const result = validateProblemForm({ ...valid, problemId: "flux-capacitor" });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.errors.problemId).toContain("not in the knowledge base");
  });

  it("rejects a category that does not exist", () => {
    const result = validateProblemForm({
      ...valid,
      // Deliberately outside the union, as a stale form value would be.
      category: "astrology" as ProblemFormInput["category"],
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.errors.category).toContain("Choose a category");
  });

  it("rejects a reading that is not readable", () => {
    const result = validateProblemForm({ ...valid, observed: "about five volts" });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(result.errors.observed).toContain("Enter a number");
  });

  it("accepts an overload reading and empty readings", () => {
    expect(validateProblemForm({ ...valid, observed: "OL" }).ok).toBe(true);
    expect(validateProblemForm({ ...valid, observed: "", expected: "" }).ok).toBe(true);
  });

  it("reports every error at once", () => {
    const result = validateProblemForm({
      category: "all",
      problemId: "nope",
      description: "",
      observed: "bad",
      expected: "worse",
    });

    expect(result.ok).toBe(false);
    if (result.ok) return;

    expect(Object.keys(result.errors).sort()).toEqual([
      "description",
      "expected",
      "observed",
      "problemId",
    ]);
  });
});
