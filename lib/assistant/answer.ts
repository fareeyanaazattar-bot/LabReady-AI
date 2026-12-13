import { formatEngineering } from "@/lib/calc/format";
import {
  CONFIDENT_MATCH_SCORE,
  getProblem,
  matchProblems,
  relatedLinksForId,
} from "@/lib/troubleshoot";
import { getCircuit } from "@/lib/circuits";
import { getExperiment } from "@/lib/experiments";
import { QUESTIONS, subjectLabel } from "@/lib/viva";

import { calculate, choosePrimary } from "./calculate";
import { detectIntent, isExpandRequest, isFollowUp } from "./intent";
import { QUANTITY_SYMBOLS, type ParsedQuantity } from "./quantities";
import {
  CONFIDENT_SCORE,
  bestOf,
  retrieveCircuits,
  retrieveExperiments,
  retrieveViva,
  takeOf,
} from "./retrieve";
import type {
  AnswerBlock,
  AnswerSource,
  AssistantAnswer,
  AssistantContext,
  AssistantTopic,
  QuantityKind,
} from "./types";

/**
 * Composing an answer out of what the knowledge base actually holds.
 *
 * Every branch here ends in one of two places: a set of blocks built from real
 * catalogue records and real engine output, or an explicit refusal. There is no
 * third path, and in particular there is no "write something plausible" path —
 * that is the failure mode this whole module is designed around.
 *
 * The provenance notice is added by `withProvenance`, so every single answer
 * carries the same statement about where it came from and no answer can be
 * shipped without it.
 */

const BASE_UNIT: Readonly<Record<QuantityKind, string>> = {
  voltage: "V",
  current: "A",
  resistance: "Ω",
  power: "W",
  capacitance: "F",
  inductance: "H",
  frequency: "Hz",
  time: "s",
};

/** Echo what the student's numbers were read as, so a misreading is visible. */
function describeQuantities(quantities: readonly ParsedQuantity[]): string[] {
  return quantities.map(
    (quantity) =>
      `${formatEngineering(quantity.value, BASE_UNIT[quantity.kind])} — read as ${quantity.kind}`,
  );
}

const PROVENANCE =
  "Answered from LabReady AI's own written content. No language model is connected and no key is used, so this is retrieval and arithmetic rather than generation.";

/** Every answer carries the same statement of where it came from. */
function withProvenance(blocks: readonly AnswerBlock[]): readonly AnswerBlock[] {
  return [...blocks, { kind: "notice", tone: "info", text: PROVENANCE }];
}

const SAFETY_CAPACITOR =
  "A capacitor keeps its charge after the supply is removed. Discharge it through a resistor and confirm 0 V with a meter before touching the circuit — the stored energy can deliver a burn or a shock long after the power is off.";

const SAFETY_HIGH_VOLTAGE =
  "One of these values is above 50 V. Treat anything above that as hazardous: switch off, isolate and work under a supervisor rather than probing a live circuit.";

// ---------------------------------------------------------------------------
// Calculation
// ---------------------------------------------------------------------------

const CALCULATOR_FOLLOW_UPS: Readonly<Record<string, readonly string[]>> = {
  "ohms-law": [
    "Explain Ohm's law",
    "Give me viva questions about Ohm's law",
    "Calculate current when voltage is 24 V and resistance is 470 Ω",
  ],
  "resistor-network": [
    "Explain series and parallel circuits",
    "Give me viva questions about series and parallel circuits",
    "Calculate current when voltage is 5 V and resistance is 220 Ω",
  ],
  "voltage-divider": [
    "Explain the voltage divider circuit",
    "Give me viva questions about Kirchhoff's Laws",
    "Calculate current when voltage is 9 V and resistance is 3.3 kΩ",
  ],
  "rc-timing": [
    "Explain the RC charging circuit",
    "Give me viva questions about RC and RL circuits",
    "Calculate the capacitive reactance at 1 kHz and 100 nF",
  ],
  "capacitive-reactance": [
    "Explain the RC charging circuit",
    "Give me viva questions about RC and RL circuits",
    "Calculate the inductive reactance at 1 kHz and 10 mH",
  ],
  "inductive-reactance": [
    "Explain the RL circuit",
    "Give me viva questions about RC and RL circuits",
    "Calculate the capacitive reactance at 50 Hz and 10 µF",
  ],
};

function answerCalculation(question: string, intent: ReturnType<typeof detectIntent>): AssistantAnswer {
  const run = calculate(question, intent.quantities, intent.target);

  if (!run.ok) {
    const blocks: AnswerBlock[] = [
      { kind: "paragraph", text: run.message },
    ];

    if (intent.quantities.length > 0) {
      blocks.push({
        kind: "list",
        title: "What I read from your question",
        items: describeQuantities(intent.quantities),
      });
    }

    blocks.push({
      kind: "list",
      title: "A phrasing that works",
      items: [
        "Calculate current when voltage is 12 V and resistance is 1 kΩ",
        "Calculate the equivalent resistance of 100 Ω and 220 Ω in parallel",
        "Calculate the time constant of 10 kΩ and 10 µF",
      ],
    });

    return {
      intent: "calculation",
      headline:
        run.reason === "no-plan"
          ? "I could not match those numbers to a calculator"
          : `${run.plan?.spec.name ?? "The engine"} refused these inputs`,
      blocks: withProvenance(blocks),
      sources: [
        {
          module: "calculator",
          label: "Electrical Calculator",
          href: run.plan ? `/calculator/${run.plan.spec.id}` : "/calculator",
          detail: "Enter the values directly and see every substitution",
        },
      ],
      followUps: CALCULATOR_FOLLOW_UPS["ohms-law"],
    };
  }

  const { plan, outcome } = run;
  const primarySymbol = choosePrimary(outcome, intent.target);
  const primary =
    outcome.outputs.find((output) => output.symbol === primarySymbol) ??
    outcome.outputs[0];

  const blocks: AnswerBlock[] = [
    {
      kind: "values",
      title: `${plan.spec.name} result`,
      primary: primary.symbol,
      items: outcome.outputs,
    },
    { kind: "working", title: "Working", steps: outcome.steps },
  ];

  if (outcome.notes.length > 0) {
    blocks.push({ kind: "list", title: "Notes", items: outcome.notes });
  }

  if (plan.unused.length > 0) {
    blocks.push({
      kind: "notice",
      tone: "warn",
      text: `Your question also contained ${plan.unused
        .map((quantity) => formatEngineering(quantity.value, BASE_UNIT[quantity.kind]))
        .join(", ")}, which ${plan.spec.name} does not use. Ask about that value separately if you need it.`,
    });
  }

  if (plan.used.includes("capacitance")) {
    blocks.push({ kind: "notice", tone: "safety", text: SAFETY_CAPACITOR });
  }

  const peakVoltage = Math.max(
    ...intent.quantities
      .filter((quantity) => quantity.kind === "voltage")
      .map((quantity) => Math.abs(quantity.value)),
    0,
  );
  if (peakVoltage > 50) {
    blocks.push({ kind: "notice", tone: "safety", text: SAFETY_HIGH_VOLTAGE });
  }

  return {
    intent: "calculation",
    headline: `${plan.spec.name} — ${primary.label.toLowerCase()} is ${primary.formatted}`,
    blocks: withProvenance(blocks),
    sources: [
      {
        module: "calculator",
        label: plan.spec.name,
        href: `/calculator/${plan.spec.id}`,
        detail: "Open the calculator with the same fields, editable",
      },
    ],
    followUps: CALCULATOR_FOLLOW_UPS[plan.spec.id] ?? [],
    topic: { kind: "concept", term: plan.spec.name },
  };
}

// ---------------------------------------------------------------------------
// Concept
// ---------------------------------------------------------------------------

function formulaBlock(formula: {
  expression: string;
  caption: string;
  variables: readonly { symbol: string; meaning: string; unit: string }[];
  assumptions?: string;
  note?: string;
}): AnswerBlock {
  return {
    kind: "formula",
    expression: formula.expression,
    caption: formula.caption,
    variables: formula.variables,
    note: formula.assumptions ?? formula.note,
  };
}

function answerConcept(intent: ReturnType<typeof detectIntent>): AssistantAnswer {
  const viva = bestOf(retrieveViva(intent.terms), CONFIDENT_SCORE, { requireTitle: true });
  const circuit = bestOf(retrieveCircuits(intent.terms), CONFIDENT_SCORE, { requireTitle: true });
  const experiment = bestOf(retrieveExperiments(intent.terms), CONFIDENT_SCORE, {
    requireTitle: true,
  });

  if (!viva && !circuit && !experiment) {
    return answerNotCovered(intent.terms.join(" "), "concept");
  }

  const blocks: AnswerBlock[] = [];
  const sources: AnswerSource[] = [];
  const headlineParts: string[] = [];

  if (viva) {
    blocks.push({ kind: "paragraph", text: viva.answer });
    if (viva.formula) {
      blocks.push({
        kind: "formula",
        expression: viva.formula,
        caption: `From the viva bank — ${viva.topic}`,
      });
    }
    if (viva.example) {
      blocks.push({
        kind: "list",
        title: "Worked instance",
        items: [viva.example],
      });
    }
    sources.push({
      module: "viva",
      label: viva.topic,
      href: "/viva",
      detail: `${viva.difficulty} viva question · ${subjectLabel(viva.subject)}`,
    });
    headlineParts.push(`${viva.topic} (viva bank)`);
  }

  if (circuit) {
    if (!viva) {
      blocks.push({
        kind: "paragraph",
        text: `${circuit.summary} ${circuit.application}`,
      });
    }

    const first = circuit.formulas[0];
    if (first) blocks.push(formulaBlock(first));

    blocks.push({
      kind: "list",
      title: `How the ${circuit.title.toLowerCase()} behaves`,
      ordered: true,
      items: circuit.working.slice(0, 3).map((step) => `${step.title}: ${step.detail}`),
    });

    sources.push({
      module: "circuits",
      label: circuit.title,
      href: `/circuit/${circuit.slug}`,
      detail: "Diagram, selectable components and a live parameter explorer",
    });
    headlineParts.push(`${circuit.title} (circuit explainer)`);
  }

  if (experiment) {
    blocks.push({
      kind: "list",
      title: `Where you meet it: ${experiment.title}`,
      items: experiment.objectives.slice(0, 3),
    });

    sources.push({
      module: "experiments",
      label: experiment.title,
      href: `/experiments/${experiment.slug}`,
      detail: "Objectives, apparatus, procedure and observation tables",
    });
  }

  const related = takeOf(retrieveViva(intent.terms), 3).filter(
    (question) => question.id !== viva?.id,
  );

  if (related.length > 0) {
    blocks.push({
      kind: "list",
      title: "Related viva questions you can ask me",
      items: related.map((question) => question.question),
    });
  }

  return {
    intent: "concept",
    headline: `From the knowledge base: ${headlineParts.join(" · ")}`,
    blocks: withProvenance(blocks),
    sources,
    followUps: [
      "Give me viva questions about this topic",
      circuit ? `Explain the working of the ${circuit.title.toLowerCase()}` : "Explain the working of a voltage divider",
      "Why is my circuit not working?",
    ],
    topic: { kind: "concept", term: intent.terms.join(" ") },
  };
}

// ---------------------------------------------------------------------------
// Experiment
// ---------------------------------------------------------------------------

function answerExperiment(intent: ReturnType<typeof detectIntent>): AssistantAnswer {
  const experiment = bestOf(retrieveExperiments(intent.terms));

  if (!experiment) {
    return answerNotCovered(intent.terms.join(" "), "experiment");
  }

  const blocks: AnswerBlock[] = [
    { kind: "paragraph", text: experiment.summary },
    { kind: "list", title: "Objectives", items: experiment.objectives },
    {
      kind: "list",
      title: "Apparatus",
      items: experiment.apparatus.map((item) =>
        item.specification ? `${item.name} — ${item.specification}` : item.name,
      ),
    },
    {
      kind: "list",
      title: "Procedure",
      ordered: true,
      items: experiment.procedure.slice(0, 8),
    },
    {
      kind: "notice",
      tone: "info",
      text: `The procedure continues in the Experiment Guide, which also carries the full wiring list, the observation tables (empty for your own readings) and the viva questions for this experiment.`,
    },
  ];

  const first = experiment.formulas[0];
  if (first) blocks.splice(3, 0, formulaBlock(first));

  if (experiment.precautions.length > 0) {
    blocks.push({
      kind: "list",
      title: "Precautions",
      items: experiment.precautions.slice(0, 4),
    });
  }

  return {
    intent: "experiment",
    headline: `Experiment Guide: ${experiment.title}`,
    blocks: withProvenance(blocks),
    sources: [
      {
        module: "experiments",
        label: experiment.title,
        href: `/experiments/${experiment.slug}`,
        detail: "Objectives, apparatus, theory, procedure and observation tables",
      },
    ],
    followUps: [
      `Explain the theory behind the ${experiment.title.toLowerCase()}`,
      `Give me viva questions about this experiment`,
      "Why is my circuit not working?",
    ],
    topic: { kind: "experiment", slug: experiment.slug },
  };
}

// ---------------------------------------------------------------------------
// Circuit
// ---------------------------------------------------------------------------

function answerCircuit(intent: ReturnType<typeof detectIntent>): AssistantAnswer {
  const circuit = bestOf(retrieveCircuits(intent.terms));

  if (!circuit) {
    return answerNotCovered(intent.terms.join(" "), "circuit");
  }

  const blocks: AnswerBlock[] = [
    { kind: "paragraph", text: `${circuit.summary} ${circuit.application}` },
    {
      kind: "list",
      title: "Components",
      items: circuit.components.map(
        (component) => `${component.symbol} · ${component.name} — ${component.here}`,
      ),
    },
    {
      kind: "list",
      title: "How it works",
      ordered: true,
      items: circuit.working.map((step) => `${step.title}: ${step.detail}`),
    },
  ];

  const first = circuit.formulas[0];
  if (first) blocks.push(formulaBlock(first));

  blocks.push({
    kind: "list",
    title: "Assumptions behind those numbers",
    items: circuit.assumptions,
  });

  if (circuit.explore) {
    blocks.push({
      kind: "notice",
      tone: "info",
      text: `The Circuit Explainer has a live parameter explorer for this one — change ${circuit.explore.fields
        .map((field) => field.label)
        .join(", ")} and every value recalculates from the same tested solver.`,
    });
  }

  return {
    intent: "circuit",
    headline: `Circuit Explainer: ${circuit.title}`,
    blocks: withProvenance(blocks),
    sources: [
      {
        module: "circuits",
        label: circuit.title,
        href: `/circuit/${circuit.slug}`,
        detail: "Diagram, component breakdown, formulas and knowledge check",
      },
    ],
    followUps: [
      "Give me viva questions about this circuit",
      "Why is my circuit not working?",
      "Calculate the time constant of 10 kΩ and 10 µF",
    ],
    topic: { kind: "circuit", slug: circuit.slug },
  };
}

// ---------------------------------------------------------------------------
// Viva
// ---------------------------------------------------------------------------

const VIVA_PAGE_SIZE = 3;

function answerViva(
  intent: ReturnType<typeof detectIntent>,
  offset = 0,
): AssistantAnswer {
  const scored = retrieveViva(intent.terms);
  const matching = takeOf(scored, VIVA_PAGE_SIZE + offset, CONFIDENT_SCORE);
  const page = matching.slice(offset, offset + VIVA_PAGE_SIZE);

  const questions =
    page.length > 0
      ? page
      : intent.terms.length === 0
        ? firstOfEachSubject()
        : [];

  if (questions.length === 0) {
    return answerNotCovered(intent.terms.join(" "), "viva");
  }

  const topic = questions[0].topic;

  const blocks: AnswerBlock[] = [
    {
      kind: "viva",
      items: questions.map((question) => ({
        id: question.id,
        question: question.question,
        answer: question.answer,
        topic: question.topic,
        difficulty: question.difficulty,
        formula: question.formula,
      })),
    },
    {
      kind: "notice",
      tone: "info",
      text: "These are written and reviewed teaching questions, not a university question bank, and the answers are not generated at runtime.",
    },
  ];

  return {
    intent: "viva",
    headline: `${questions.length} viva question${questions.length === 1 ? "" : "s"} on ${topic}`,
    blocks: withProvenance(blocks),
    sources: [
      {
        module: "viva",
        label: "Viva Questions",
        href: "/viva",
        detail: "Search the whole bank or run a self-marked practice session",
      },
    ],
    followUps: ["Another one", "Give me viva questions about rectifiers", "Why is my circuit not working?"],
    topic: { kind: "viva", topic, shown: offset + questions.length, terms: intent.terms },
  };
}

/** Three questions from three different subjects, for a bare "give me viva questions". */
function firstOfEachSubject() {
  const seen = new Set<string>();
  const picked = [];

  for (const question of QUESTIONS) {
    if (seen.has(question.subject)) continue;
    seen.add(question.subject);
    picked.push(question);
    if (picked.length === VIVA_PAGE_SIZE) break;
  }

  return picked;
}

// ---------------------------------------------------------------------------
// Troubleshooting
// ---------------------------------------------------------------------------

function answerTroubleshoot(question: string): AssistantAnswer {
  const matches = matchProblems(question);
  const top = matches[0];
  const problem = top && top.score >= CONFIDENT_MATCH_SCORE ? getProblem(top.problem.id) : undefined;

  if (!problem) {
    return {
      intent: "troubleshoot",
      headline: "The written rule base has no flow for that fault",
      blocks: withProvenance([
        {
          kind: "paragraph",
          text: "I do not have a written diagnostic flow that matches this description, so I will not guess at a cause. The Troubleshooting Assistant can search its 24 flows and, failing that, rank the closest ones by keyword.",
        },
        {
          kind: "list",
          title: "What it does cover",
          items: [
            "Basic circuits — no current, wrong voltage, shorts and opens",
            "Devices — LEDs, diodes, zener regulators, rectifiers, transistors",
            "Op-amps — no output, saturation, wrong gain, wrong polarity",
            "RC and RL — charging, time constants, transients",
            "Instruments — meters reading zero, CRO traces, unstable readings",
          ],
        },
        {
          kind: "notice",
          tone: "safety",
          text: "Whatever the fault, switch off and disconnect the supply before changing any connection, and discharge capacitors before touching them.",
        },
      ]),
      sources: [
        {
          module: "troubleshoot",
          label: "Troubleshooting Assistant",
          href: "/troubleshoot",
          detail: "Describe the fault and follow the guided checks",
        },
      ],
      followUps: SUGGESTED_QUESTIONS,
    };
  }

  const blocks: AnswerBlock[] = [
    { kind: "paragraph", text: problem.symptom },
    {
      kind: "list",
      title: "Ranked causes, before any checks",
      items: problem.causes
        .slice(0, 4)
        .map((cause) => `${cause.likelihood === "likely" ? "Likely" : "Possible"} — ${cause.label}: ${cause.why}`),
    },
    {
      kind: "list",
      title: "The first check",
      items: [
        `${problem.steps[0]?.question ?? "Start the guided checks."} ${problem.steps[0]?.rationale ?? ""}`.trim(),
      ],
    },
    {
      kind: "notice",
      tone: "warn",
      text: "Nothing is confirmed yet. A cause is only marked confirmed when your own answers to the guided checks establish it — this ranking is where the flow starts, not a diagnosis.",
    },
  ];

  if (problem.safety.length > 0) {
    blocks.push({ kind: "notice", tone: "safety", text: problem.safety[0] });
  }

  const links = relatedLinksForId(problem.id);
  const followUps: string[] = [];

  for (const link of links) {
    followUps.push(
      link.kind === "circuit"
        ? `Explain the working of the ${link.title.toLowerCase()}`
        : `How do I perform the ${link.title.toLowerCase()} experiment?`,
    );
  }
  followUps.push("Give me viva questions about this topic");

  return {
    intent: "troubleshoot",
    headline: `Troubleshooting: ${problem.title}`,
    blocks: withProvenance(blocks),
    sources: [
      {
        module: "troubleshoot",
        label: problem.title,
        href: "/troubleshoot",
        detail: "Open the guided checks and follow them one at a time",
      },
    ],
    followUps,
    topic: { kind: "problem", id: problem.id },
  };
}

// ---------------------------------------------------------------------------
// Refusals
// ---------------------------------------------------------------------------

export const SUGGESTED_QUESTIONS: readonly string[] = [
  "Explain Ohm's law",
  "What is the purpose of a Zener diode?",
  "How do I perform the PN junction diode experiment?",
  "Why is my LED not glowing?",
  "Give me viva questions about rectifiers",
  "Explain the working of a full-wave rectifier",
  "Calculate current when voltage is 12 V and resistance is 1 kΩ",
];

function answerNotCovered(terms: string, kind: AssistantAnswer["intent"]): AssistantAnswer {
  const subject = terms.trim().length > 0 ? `“${terms.trim()}”` : "that";

  return {
    intent: kind,
    headline: "The knowledge base does not cover that",
    blocks: withProvenance([
      {
        kind: "paragraph",
        text: `I have no written record for ${subject} in this project, and I will not fill the gap with something that sounds right. Everything I answer comes from the calculator engine, the ten experiments, the thirteen circuits, the 83 viva questions or the 24 troubleshooting flows.`,
      },
      {
        kind: "list",
        title: "What I can help with",
        items: [
          "Electrical calculations — Ohm's law, resistor networks, dividers, RC timing, reactance",
          "Experiment procedures, apparatus and theory",
          "Circuit operation, components and formulas",
          "Viva questions with answers and formulas",
          "Laboratory faults, with guided checks",
        ],
      },
      {
        kind: "notice",
        tone: "info",
        text: "If this topic should be covered, it is missing content rather than a missing model — the fix is to add the experiment, circuit or viva question to the catalogue.",
      },
    ]),
    sources: [],
    followUps: SUGGESTED_QUESTIONS,
    unresolved: true,
  };
}

export function answerEmpty(): AssistantAnswer {
  return {
    intent: "unsupported",
    headline: "Type a question first",
    blocks: withProvenance([
      {
        kind: "paragraph",
        text: "Ask about a concept, an experiment, a circuit, a viva question, a fault, or a calculation with its units.",
      },
    ]),
    sources: [],
    followUps: SUGGESTED_QUESTIONS,
  };
}

// ---------------------------------------------------------------------------
// Follow-ups
// ---------------------------------------------------------------------------

/**
 * Continue the previous answer when the student just says "another one".
 *
 * Only the cases that have real content behind them are handled. "Another one"
 * after a viva answer asks for the next page of the same search; after a
 * calculation or a fault it is ambiguous, so the student is asked what they
 * meant rather than being given a repeat of the same answer.
 */
function answerFollowUp(question: string, previous?: AssistantAnswer): AssistantAnswer | undefined {
  if (isFollowUp(question)) {
    if (previous?.topic?.kind === "viva") {
      const topic = previous.topic;
      return answerViva(
        { kind: "viva", terms: topic.terms, quantities: [], target: undefined },
        topic.shown,
      );
    }

    return {
      intent: previous?.intent ?? "unsupported",
      headline: "Which part would you like more of?",
      blocks: withProvenance([
        {
          kind: "paragraph",
          text: "“Another one” only means something after a list of viva questions. Ask about a specific circuit, experiment or concept and I will go further into it.",
        },
      ]),
      sources: previous?.sources ?? [],
      followUps:
        previous && previous.followUps.length > 0 ? previous.followUps : SUGGESTED_QUESTIONS,
      topic: previous?.topic,
    };
  }

  if (isExpandRequest(question) && previous?.topic) {
    const topic = previous.topic;

    if (topic.kind === "circuit") {
      const circuit = getCircuit(topic.slug);
      if (circuit) {
        return answerCircuit({ kind: "circuit", terms: [circuit.title.toLowerCase()], quantities: [], target: undefined });
      }
    }

    if (topic.kind === "experiment") {
      const experiment = getExperiment(topic.slug);
      if (experiment) {
        return answerExperiment({
          kind: "experiment",
          terms: [experiment.title.toLowerCase()],
          quantities: [],
          target: undefined,
        });
      }
    }

    if (topic.kind === "concept" && topic.term.length > 0) {
      return answerConcept({
        kind: "concept",
        terms: topic.term.split(/\s+/).filter(Boolean),
        quantities: [],
        target: undefined,
      });
    }
  }

  return undefined;
}


// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

/**
 * Answer one question.
 *
 * The pipeline, in order: follow-up continuation, then intent, then the builder
 * for that intent. Nothing is asynchronous and nothing leaves the machine, so
 * there is no loading state to fake — the answer exists by the time this
 * function returns.
 */
export function answerQuestion(
  question: string,
  context: AssistantContext = {},
): AssistantAnswer {
  const text = question.trim();
  if (text.length === 0) return answerEmpty();

  const continued = answerFollowUp(text, context.previous);
  if (continued) return continued;

  const intent = detectIntent(text);

  switch (intent.kind) {
    case "calculation":
      return answerCalculation(text, intent);
    case "experiment":
      return answerExperiment(intent);
    case "circuit":
      return answerCircuit(intent);
    case "viva":
      return answerViva(intent);
    case "troubleshoot":
      return answerTroubleshoot(text);
    case "concept":
      return answerConcept(intent);
    default:
      return answerNotCovered(intent.terms.join(" "), "unsupported");
  }
}

/** Re-exported so the UI can label a result without importing the symbol table. */
export { QUANTITY_SYMBOLS };
export type { AssistantTopic };
