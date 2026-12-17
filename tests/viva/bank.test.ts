import {
  DIFFICULTIES,
  QUESTIONS,
  SUBJECTS,
  difficultyCounts,
  filterQuestions,
  buildQuizQuestions,
  scoreQuiz,
  nextRandomIndex,
  parseBookmarks,
  selectQuestions,
  serialiseBookmarks,
  subjectCounts,
  summariseSession,
  topicsForSubject,
  type SessionRecord,
  type VivaQuestion,
} from "@/lib/viva";

import { describe, expect, it } from "../support/harness";

/**
 * Content and catalogue tests for the Viva Questions module.
 *
 * Two jobs, the same two as the Experiment Guide. First structure: every
 * question must carry what the card renders, and must belong to a topic its
 * subject actually declares — otherwise a filter silently hides it. Second
 * arithmetic: the answers are prose, so they cannot be executed, but every
 * number quoted in them can be recomputed here and compared against the string
 * a student reads. A wrong number in a viva answer is worse than no answer.
 *
 * There is also an anti-padding check. The brief forbids "repetitive questions
 * with slightly changed wording", so no two questions may share an opening, and
 * no question may be a substring of another.
 */

const ALL_TOPICS: Record<string, readonly string[]> = {
  "basic-electrical": [
    "Ohm's Law",
    "Kirchhoff's Laws",
    "Thevenin's Theorem",
    "Norton's Theorem",
    "Superposition Theorem",
    "Series and Parallel Circuits",
    "RC and RL Circuits",
  ],
  "electronic-devices": [
    "PN Junction Diode",
    "Zener Diode",
    "Rectifiers",
    "BJT Characteristics",
    "Common Emitter Amplifier",
    "Operational Amplifiers",
  ],
  "analog-digital": [
    "Logic Gates",
    "Boolean Algebra",
    "Flip-Flops",
    "Counters",
    "Multiplexers",
    "Number Systems",
  ],
  measurements: [
    "Measuring Instruments",
    "CRO",
    "Multimeter",
    "Errors and Accuracy",
    "Measurement Techniques",
  ],
};

function byId(id: string): VivaQuestion {
  const question = QUESTIONS.find((entry) => entry.id === id);
  if (!question) throw new Error(`missing question: ${id}`);
  return question;
}

/** Everything a student reads for one question, as one searchable string. */
function text(id: string): string {
  const question = byId(id);
  return [question.question, question.answer, question.formula ?? "", question.example ?? ""].join(
    "\n",
  );
}

/** Small deterministic PRNG, so a "random" test can still be pinned. */
function seeded(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("viva question bank structure", () => {
  it("holds a substantial bank across four subjects", () => {
    expect(QUESTIONS.length).toBe(83);
    expect(SUBJECTS).toHaveLength(4);

    const counts = subjectCounts();
    expect(counts.all).toBe(83);
    expect(
      counts["basic-electrical"] + counts["electronic-devices"] + counts["analog-digital"] + counts.measurements,
    ).toBe(counts.all);
  });

  it("declares exactly the topics the syllabus asks for, per subject", () => {
    for (const subject of SUBJECTS) {
      expect([...subject.topics]).toEqual(ALL_TOPICS[subject.id]);
    }
  });

  it("gives every declared topic at least three questions", () => {
    for (const subject of SUBJECTS) {
      for (const topic of subject.topics) {
        const count = QUESTIONS.filter(
          (question) => question.subject === subject.id && question.topic === topic,
        ).length;

        expect(count).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("uses unique, kebab-case ids that are safe as bookmark keys", () => {
    const ids = QUESTIONS.map((question) => question.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const id of ids) {
      expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
    }
  });

  it("places every question in a topic its own subject declares", () => {
    for (const question of QUESTIONS) {
      const declared = SUBJECTS.find((subject) => subject.id === question.subject);
      expect(declared).toBeDefined();
      expect([...(declared?.topics ?? [])]).toContain(question.topic);
    }
  });

  it("asks a real question with a real answer", () => {
    for (const question of QUESTIONS) {
      // A viva prompt is either interrogative ("What is a latch?") or an
      // instruction ("State Ohm's law."). Both are complete sentences; neither
      // is a fragment, and neither may end in stray whitespace.
      expect(/[?.]$/.test(question.question)).toBe(true);
      expect(question.question).toBe(question.question.trim());
      expect(question.question.length).toBeGreaterThan(20);
      expect(question.answer.length).toBeGreaterThan(60);
      expect(question.keywords.length).toBeGreaterThan(0);

      if (question.formula !== undefined) {
        expect(question.formula.length).toBeGreaterThan(5);
      }
    }
  });

  it("covers every difficulty in every subject", () => {
    for (const subject of SUBJECTS) {
      for (const difficulty of DIFFICULTIES) {
        const count = QUESTIONS.filter(
          (question) => question.subject === subject.id && question.difficulty === difficulty,
        ).length;

        expect(count).toBeGreaterThan(0);
      }
    }

    const counts = difficultyCounts();
    expect(counts.all).toBe(83);
    expect(counts.Easy + counts.Medium + counts.Hard).toBe(counts.all);
  });

  it("does not pad the bank with restated questions", () => {
    const openings = new Map<string, string>();

    for (const question of QUESTIONS) {
      const opening = question.question.toLowerCase().slice(0, 40);
      expect(openings.has(opening)).toBe(false);
      openings.set(opening, question.id);
    }

    // No question may be a substring of another: that is the "same question,
    // slightly reworded" failure mode the brief rules out.
    for (const a of QUESTIONS) {
      for (const b of QUESTIONS) {
        if (a.id === b.id) continue;
        expect(a.question.toLowerCase().includes(b.question.toLowerCase())).toBe(false);
      }
    }
  });
});

describe("viva search and filtering", () => {
  it("returns the whole bank for an empty query", () => {
    expect(filterQuestions()).toHaveLength(83);
    expect(filterQuestions({ query: "" })).toHaveLength(83);
    expect(filterQuestions({ query: "   " })).toHaveLength(83);
  });

  it("finds a question by a distinctive word in its answer", () => {
    const results = filterQuestions({ query: "slew" });
    expect(results.length).toBeGreaterThan(0);
    expect(results.map((entry) => entry.id)).toContain("opamp-slew-rate");
  });

  it("is case-insensitive", () => {
    expect(filterQuestions({ query: "ZENER" }).map((entry) => entry.id)).toEqual(
      filterQuestions({ query: "zener" }).map((entry) => entry.id),
    );
  });

  it("requires every word of a multi-word query to match", () => {
    const results = filterQuestions({ query: "zener temperature" });

    expect(results.length).toBeGreaterThan(0);
    for (const entry of results) {
      expect(entry.topic).toBe("Zener Diode");
    }
  });

  it("returns nothing for a query that matches nothing", () => {
    expect(filterQuestions({ query: "antikythera mechanism" })).toHaveLength(0);
  });

  it("filters by subject", () => {
    const results = filterQuestions({ subject: "measurements" });

    expect(results).toHaveLength(15);
    for (const entry of results) {
      expect(entry.subject).toBe("measurements");
    }
  });

  it("filters by topic", () => {
    const results = filterQuestions({ topic: "Counters" });

    expect(results.length).toBeGreaterThanOrEqual(3);
    for (const entry of results) {
      expect(entry.topic).toBe("Counters");
    }
  });

  it("filters by difficulty", () => {
    const results = filterQuestions({ difficulty: "Hard" });

    expect(results.length).toBeGreaterThan(0);
    for (const entry of results) {
      expect(entry.difficulty).toBe("Hard");
    }
  });

  it("combines subject, topic, difficulty and a query", () => {
    const results = filterQuestions({
      subject: "analog-digital",
      topic: "Number Systems",
      difficulty: "Medium",
      query: "complement",
    });

    expect(results.length).toBeGreaterThan(0);
    for (const entry of results) {
      expect(entry.subject).toBe("analog-digital");
      expect(entry.topic).toBe("Number Systems");
      expect(entry.difficulty).toBe("Medium");
    }
  });

  it("offers the topics of one subject, or of all of them", () => {
    expect(topicsForSubject("measurements")).toHaveLength(5);
    expect(topicsForSubject("all")).toHaveLength(24);
    expect([...topicsForSubject("basic-electrical")]).toContain("Kirchhoff's Laws");
  });
});

describe("practice session selection", () => {
  it("is deterministic for a fixed seed", () => {
    const first = selectQuestions(QUESTIONS, 10, seeded(7)).map((entry) => entry.id);
    const second = selectQuestions(QUESTIONS, 10, seeded(7)).map((entry) => entry.id);

    expect(first).toEqual(second);
  });

  it("never repeats a question inside one session", () => {
    const picked = selectQuestions(QUESTIONS, 20, seeded(3));
    const ids = picked.map((entry) => entry.id);

    expect(ids).toHaveLength(20);
    expect(new Set(ids).size).toBe(20);
  });

  it("clamps a request larger than the pool instead of repeating", () => {
    const pool = filterQuestions({ topic: "CRO" });
    const picked = selectQuestions(pool, 20, seeded(11));

    expect(pool).toHaveLength(3);
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((entry) => entry.id)).size).toBe(3);
  });

  it("returns nothing when asked for nothing", () => {
    expect(selectQuestions(QUESTIONS, 0, seeded(1))).toHaveLength(0);
    expect(selectQuestions(QUESTIONS, -4, seeded(1))).toHaveLength(0);
    expect(selectQuestions([], 10, seeded(1))).toHaveLength(0);
  });

  it("only draws from the pool it was given", () => {
    const pool = filterQuestions({ subject: "electronic-devices" });
    const picked = selectQuestions(pool, 8, seeded(5));

    for (const entry of picked) {
      expect(entry.subject).toBe("electronic-devices");
    }
  });

  it("actually shuffles: different seeds give different orders", () => {
    const a = selectQuestions(QUESTIONS, 10, seeded(1)).map((entry) => entry.id).join(",");
    const b = selectQuestions(QUESTIONS, 10, seeded(2)).map((entry) => entry.id).join(",");

    expect(a === b).toBe(false);
  });

  it("picks a different question for the random button", () => {
    // Every value of the PRNG must avoid the question already on screen.
    for (const value of [0, 0.1, 0.25, 0.5, 0.75, 0.99, 0.999999]) {
      const next = nextRandomIndex(10, 4, () => value);
      expect(next).toBeGreaterThanOrEqual(0);
      expect(next).toBeLessThan(10);
      expect(next === 4).toBe(false);
    }

    expect(nextRandomIndex(1, 0, () => 0.5)).toBe(0);
  });
});

describe("interactive quiz", () => {
  const selected = buildQuizQuestions(QUESTIONS.slice(0, 3));

  it("builds four deterministic options with one correct answer", () => {
    expect(selected).toHaveLength(3);
    const first = selected[0];
    if (!first) throw new Error("missing quiz question");
    expect(first.options).toHaveLength(4);
    expect(new Set(first.options.map((option) => option.text)).size).toBe(4);
    expect(first.options.filter((option) => option.id === first.correctOptionId)).toHaveLength(1);
    expect(buildQuizQuestions(QUESTIONS.slice(0, 3))).toEqual(selected);
  });

  it("scores correct, incorrect and unanswered answers deterministically", () => {
    const answers = [
      { questionId: selected[0]!.question.id, optionId: selected[0]!.correctOptionId },
      { questionId: selected[1]!.question.id, optionId: "distractor-1" },
    ];
    expect(scoreQuiz(selected, answers)).toEqual({
      total: 3,
      answered: 2,
      correct: 1,
      incorrect: 1,
      unanswered: 1,
      percent: 33,
      passed: false,
    });
  });

  it("requires a non-empty quiz to pass", () => {
    expect(scoreQuiz([], [], 60).passed).toBe(false);
  });
});

describe("session summary arithmetic", () => {
  const records: readonly SessionRecord[] = [
    { questionId: "a", assessment: "correct" },
    { questionId: "b", assessment: "correct" },
    { questionId: "c", assessment: "partial" },
    { questionId: "d", assessment: "practice" },
  ];

  it("counts each self-assessment", () => {
    const summary = summariseSession(records);

    expect(summary.attempted).toBe(4);
    expect(summary.correct).toBe(2);
    expect(summary.partial).toBe(1);
    expect(summary.practice).toBe(1);
    expect(summary.correct + summary.partial + summary.practice).toBe(summary.attempted);
  });

  it("reports the percentage of attempted questions marked correct", () => {
    expect(summariseSession(records).percentCorrect).toBe(50);
  });

  it("rounds to a whole number", () => {
    const three: readonly SessionRecord[] = [
      { questionId: "a", assessment: "correct" },
      { questionId: "b", assessment: "practice" },
      { questionId: "c", assessment: "practice" },
    ];

    // 1/3 is 33.33 %, so 33 and never 33.333…
    expect(summariseSession(three).percentCorrect).toBe(33);
  });

  it("returns zeros rather than NaN for an empty session", () => {
    const summary = summariseSession([]);

    expect(summary.attempted).toBe(0);
    expect(summary.percentCorrect).toBe(0);
    expect(Number.isFinite(summary.percentCorrect)).toBe(true);
  });
});

describe("bookmark storage", () => {
  it("treats missing or junk values as an empty list", () => {
    expect(parseBookmarks(null)).toEqual([]);
    expect(parseBookmarks("")).toEqual([]);
    expect(parseBookmarks("not json")).toEqual([]);
    expect(parseBookmarks('{"a":1}')).toEqual([]);
    expect(parseBookmarks("[1,2,3]")).toEqual([]);
  });

  it("keeps only ids that still exist in the bank", () => {
    const raw = JSON.stringify(["ohms-law-statement", "removed-question", 42, null]);
    expect(parseBookmarks(raw)).toEqual(["ohms-law-statement"]);
  });

  it("removes duplicates", () => {
    const raw = JSON.stringify(["diode-bias", "diode-bias"]);
    expect(parseBookmarks(raw)).toEqual(["diode-bias"]);
  });

  it("writes a sorted, de-duplicated value that survives a round trip", () => {
    const written = serialiseBookmarks(["kvl-statement", "diode-bias", "kvl-statement"]);

    expect(written).toBe(JSON.stringify(["diode-bias", "kvl-statement"]));
    expect(parseBookmarks(written)).toEqual(["diode-bias", "kvl-statement"]);
  });
});

describe("numbers quoted in viva answers", () => {
  it("Ohm's law numeric example: V = IR and P = I²R agree", () => {
    const voltage = 0.012 * 1000;
    const power = 0.012 ** 2 * 1000;

    expect(voltage).toBeCloseTo(12, 6);
    expect(power).toBeCloseTo(0.144, 6);
    expect(power).toBeCloseTo(voltage * 0.012, 6);
    expect(text("ohms-law-numeric")).toContain("12 V");
    expect(text("ohms-law-numeric")).toContain("144 mW");
  });

  it("resistivity example: ρL/A for 1 m of 1 mm² copper", () => {
    const resistance = (1.68e-8 * 1) / 1e-6;

    expect(resistance).toBeCloseTo(0.0168, 6);
    expect(text("resistance-vs-resistivity")).toContain("0.017");
  });

  it("internal resistance example: r = (E − V)/I", () => {
    const r = (9.0 - 8.4) / 0.6;

    expect(r).toBeCloseTo(1, 9);
    expect(text("kvl-source-internal-resistance")).toContain("1 Ω");
  });

  it("Thevenin example: the divider values are the equivalent circuit's", () => {
    const vth = (10 * 2200) / 3200;
    const rth = (1000 * 2200) / 3200;

    expect(vth).toBeCloseTo(6.875, 9);
    expect(rth).toBeCloseTo(687.5, 9);
    expect(text("thevenin-statement")).toContain("6.875 V");
    expect(text("thevenin-statement")).toContain("687.5 Ω");
  });

  it("Thevenin measurement: R_th from a loaded divider", () => {
    const rth = (1000 * (6.0 - 4.0)) / 4.0;

    expect(rth).toBeCloseTo(500, 9);
    expect(text("thevenin-measurement")).toContain("500 Ω");
  });

  it("Norton: I_N = V_th/R_th and the load current is half of it", () => {
    const norton = 6 / 2000;
    const loadCurrent = (norton * 2000) / (2000 + 2000);

    expect(norton * 1000).toBeCloseTo(3, 9);
    expect(loadCurrent * 1000).toBeCloseTo(1.5, 9);
    expect(text("norton-numeric")).toContain("3 mA");
    expect(text("norton-numeric")).toContain("1.5 mA");
  });

  it("superposition: both contributions are 1 A and the power is not additive", () => {
    const fromSource = 6 / (2 + 4);
    const fromCurrent = 3 * (2 / (2 + 4));

    expect(fromSource).toBeCloseTo(1, 9);
    expect(fromCurrent).toBeCloseTo(1, 9);
    expect((fromSource + fromCurrent) ** 2 * 4).toBeCloseTo(16, 9);
    expect(text("superposition-numeric")).toContain("2 A");
  });

  it("RC and RL time constants: τ = RC and τ = L/R", () => {
    const rc = 10000 * 100e-6;
    const rl = 0.1 / 10;

    expect(rc).toBeCloseTo(1, 9);
    expect(rl).toBeCloseTo(0.01, 9);
    expect(text("rc-time-constant")).toContain("1.0 s");
    expect(text("rl-time-constant")).toContain("10 ms");
  });

  it("the 63.2 % point is 1 − e⁻¹, and three τ gives 95 %", () => {
    const atTau = 10 * (1 - Math.exp(-1));
    const atThreeTau = 10 * (1 - Math.exp(-3));

    expect(atTau).toBeCloseTo(6.321, 3);
    expect(atThreeTau).toBeCloseTo(9.502, 3);
    expect(text("rc-63-percent")).toContain("6.32 V");
    expect(text("rc-63-percent")).toContain("9.50 V");
  });

  it("inductor energy: ½LI² for 0.5 A through 100 mH", () => {
    const energy = 0.5 * 0.1 * 0.5 ** 2;

    expect(energy).toBeCloseTo(0.0125, 9);
    expect(text("inductor-opposes-current")).toContain("12.5 mJ");
  });

  it("diode static and dynamic resistance agree with V/I and ΔV/ΔI", () => {
    expect(0.65 / 0.01).toBeCloseTo(65, 9);
    expect((0.7 - 0.65) / (0.02 - 0.01)).toBeCloseTo(5, 9);
    expect(text("diode-static-dynamic-resistance")).toContain("65 Ω");
    expect(text("diode-static-dynamic-resistance")).toContain("5 Ω");
  });

  it("Zener series resistor: (Vin − Vz)/(Iz + Il)", () => {
    const rs = (12 - 6.2) / (0.01 + 0.005);

    expect(rs).toBeCloseTo(386.67, 2);
    expect(text("zener-series-resistor")).toContain("386.7 Ω");
  });

  it("Zener starved: 15 mA available, 16 mA demanded", () => {
    const available = (12 - 6.2) / 386.7;

    expect(available * 1000).toBeCloseTo(15.0, 1);
    expect(text("zener-starved-load")).toContain("16 mA");
  });

  it("rectifier filter: V_ripple ≈ I/(fC)", () => {
    const ripple = 0.05 / (100 * 470e-6);

    expect(ripple).toBeCloseTo(1.0638, 4);
    expect(text("rectifier-filter-capacitor")).toContain("1.06 V");
  });

  it("BJT: β = α/(1 − α)", () => {
    expect(0.99 / (1 - 0.99)).toBeCloseTo(99, 6);
    expect(0.98 / (1 - 0.98)).toBeCloseTo(49, 6);
    expect(text("bjt-alpha-beta")).toContain("99");
    expect(text("bjt-alpha-beta")).toContain("49");
  });

  it("Early effect: r_o = ΔV_CE/ΔI_C", () => {
    const ro = 5 / 0.2e-3;

    expect(ro).toBeCloseTo(25000, 6);
    expect(text("bjt-early-effect")).toContain("25 kΩ");
  });

  it("emitter bypass: C ≥ 1/(2π f X_C)", () => {
    const minimum = 1 / (2 * Math.PI * 50 * 100);

    expect(minimum * 1e6).toBeCloseTo(31.83, 2);
    expect(text("ce-emitter-bypass")).toContain("32 µF");
  });

  it("op-amp gains: −R_f/R_in and 1 + R_f/R_in", () => {
    expect(-10000 / 1000).toBe(-10);
    expect(1 + 10000 / 1000).toBe(11);
    expect(text("opamp-gain-forms")).toContain("11");
  });

  it("slew rate: f_max = SR/(2π V_p)", () => {
    const fMax = 0.5e6 / (2 * Math.PI * 1);

    expect(fMax / 1000).toBeCloseTo(79.6, 1);
    expect(text("opamp-slew-rate")).toContain("79.6 kHz");
  });

  it("counter: mod-10 needs ⌈log₂ 10⌉ = 4 flip-flops", () => {
    expect(Math.ceil(Math.log2(10))).toBe(4);
    expect(Math.ceil(Math.log2(16))).toBe(4);
    expect(text("counter-modulus")).toContain("4");
  });

  it("multiplexer: 8:1 needs log₂ 8 = 3 select lines", () => {
    expect(Math.log2(8)).toBe(3);
    expect(text("multiplexer-basics")).toContain("three select lines");
  });

  it("number systems: 1101.101₂ is 13.625, and 45 is 101101 and 2D", () => {
    expect(13 + 0.5 + 0.125).toBeCloseTo(13.625, 9);
    expect(45).toBe(0b101101);
    expect(45).toBe(0x2d);
    expect(text("binary-to-decimal")).toContain("13.625");
    expect(text("decimal-to-binary-hex")).toContain("101101");
    expect(text("decimal-to-binary-hex")).toContain("2D");
  });

  it("two's complement range for 8 bits is −128 … +127", () => {
    expect(-(2 ** 7)).toBe(-128);
    expect(2 ** 7 - 1).toBe(127);
    expect(text("signed-range")).toContain("128");
    expect(text("signed-range")).toContain("127");
  });

  it("galvanometer shunt: R_sh = I_g R_g/(I − I_g)", () => {
    const shunt = (0.001 * 100) / (0.01 - 0.001);

    expect(shunt).toBeCloseTo(11.111, 3);
    expect(text("galvanometer-to-ammeter")).toContain("11.11 Ω");
  });

  it("voltmeter loading: a 10× meter reads two thirds of the source", () => {
    const ratio = 200000 / (200000 + 100000);

    expect(ratio).toBeCloseTo(2 / 3, 9);
    expect(text("voltmeter-sensitivity")).toContain("33 %");
  });

  it("DMM input impedance: 5 V across 10 MΩ draws 0.5 µA", () => {
    expect((5 / 10e6) * 1e6).toBeCloseTo(0.5, 9);
    expect(text("dmm-input-impedance")).toContain("0.5 µA");
  });

  it("CRO time base: 8 divisions for 2 cycles at 1 ms/div is 250 Hz", () => {
    const period = 8 / 2;
    expect(1 / (period * 1e-3)).toBeCloseTo(250, 9);
    expect(text("cro-measurement")).toContain("250 Hz");
  });

  it("Wheatstone bridge: R_x = R₂R₃/R₁", () => {
    const rx = (200 * 150) / 100;

    expect(rx).toBeCloseTo(300, 9);
    expect(text("wheatstone-bridge")).toContain("300 Ω");
  });

  it("four-terminal measurement: lead resistance dominates a two-wire reading", () => {
    expect(0.001 + 0.05).toBeCloseTo(0.051, 9);
    expect(text("four-terminal-measurement")).toContain("51 mΩ");
  });

  it("percentage error: 4.9 V against a true 5.0 V is −2 %", () => {
    const percent = ((4.9 - 5.0) / 5.0) * 100;

    expect(percent).toBeCloseTo(-2, 9);
    expect(text("percentage-error")).toContain("2 %");
  });

  it("limiting error: a product's relative errors add", () => {
    expect(2 + 3).toBe(5);
    expect(100 + 5 + (200 + 10)).toBe(315);
    expect(text("limiting-error")).toContain("5 %");
    expect(text("limiting-error")).toContain("15 Ω");
  });
});
