/**
 * Experiment Guide content model.
 *
 * Content lives here as plain data, never as JSX: adding an experiment means
 * adding an object, not a page, and the presentation layer cannot invent a
 * section the data does not have.
 *
 * Two rules hold everywhere in this model:
 *
 * 1. Nothing here is a measurement. Every number is a physical constant, a
 *    datasheet figure named as such, or an example explicitly labelled
 *    illustrative. Observation tables ship empty — the student fills them.
 * 2. Anything a reviewer should confirm is written into `contentNotes` rather
 *    than quietly asserted.
 */

export type ExperimentCategory = "electronics" | "electrical";

export type ExperimentLevel = "Core" | "Advanced";

export type ApparatusItem = {
  name: string;
  /** Only where the value matters to the procedure or the safety limit. */
  specification?: string;
};

export type TheorySection = {
  heading: string;
  paragraphs: readonly string[];
};

export type FormulaVariable = {
  symbol: string;
  meaning: string;
  unit: string;
};

export type FormulaBlock = {
  /** The equation as it would be written in a record book. */
  expression: string;
  caption: string;
  variables: readonly FormulaVariable[];
  /** A limit, an approximation or a typical value, stated as such. */
  note?: string;
};

export type WorkedExample = {
  /** Always carries the word "illustrative" — these are not lab readings. */
  label: string;
  given: readonly string[];
  steps: readonly string[];
  answer: string;
};

export type ConnectionStep = {
  from: string;
  to: string;
  note?: string;
};

export type ObservationColumn = {
  key: string;
  label: string;
  unit?: string;
  placeholder?: string;
};

export type ObservationTable = {
  caption: string;
  columns: readonly ObservationColumn[];
  rows: number;
  /** What each column means, in student words. */
  guidance: readonly string[];
};

export type VivaItem = {
  question: string;
  answer: string;
};

export type ExperimentQuizDifficulty = "Beginner" | "Intermediate" | "Advanced";

export type ExperimentQuizOption = {
  id: string;
  text: string;
};

export type ExperimentQuizQuestion = {
  id: string;
  topic: string;
  difficulty: ExperimentQuizDifficulty;
  question: string;
  options: readonly ExperimentQuizOption[];
  correctOptionId: string;
  explanation: string;
};

export type ExperimentQuizAnswer = {
  questionId: string;
  question: string;
  topic: string;
  selectedOptionId: string;
  selectedOptionText: string;
  correctOptionId: string;
  correctOptionText: string;
  isCorrect: boolean;
  explanation: string;
};

export type ExperimentQuizAttempt = {
  id: string;
  experimentSlug: string;
  experimentTitle: string;
  completedAt: string;
  difficulty: ExperimentQuizDifficulty | "All levels";
  questionCount: number;
  score: number;
  percentage: number;
  durationSeconds: number;
  answers: readonly ExperimentQuizAnswer[];
};

export type CircuitNode = {
  id: string;
  x: number;
  y: number;
  label?: string;
};

export type CircuitElementType =
  | "wire"
  | "voltage-source"
  | "current-source"
  | "resistor"
  | "load"
  | "voltmeter"
  | "ammeter"
  | "ohmmeter";

export type CircuitElement = {
  id: string;
  type: CircuitElementType;
  from: string;
  to: string;
  label?: string;
  value?: string;
  valueBasis?: "apparatus-nominal" | "procedure-setting" | "illustrative-derived";
};

export type CircuitPathStep = {
  elementId: string;
  direction: "forward" | "reverse";
};

export type CircuitCurrentPath = {
  id: string;
  label: string;
  steps: readonly CircuitPathStep[];
};

export type CircuitVoltageReference = {
  id: string;
  label: string;
  positiveNode: string;
  negativeNode: string;
  value?: string;
  valueBasis?: "procedure-setting" | "illustrative-derived";
};

export type ExperimentCircuitScene = {
  id: string;
  title: string;
  caption: string;
  nodes: readonly CircuitNode[];
  elements: readonly CircuitElement[];
  currentPaths: readonly CircuitCurrentPath[];
  voltageReferences: readonly CircuitVoltageReference[];
  resistanceComponents: readonly string[];
  inputComponents: readonly string[];
  outputComponents: readonly string[];
  principle: string;
  equations: readonly string[];
};

export type ExperimentCircuitAnalysis = {
  kind: "thevenin" | "norton" | "kirchhoff" | "experiment-configuration";
  scenes: readonly ExperimentCircuitScene[];
  relationship?: string;
  accuracyNote: string;
};

export type Experiment = {
  slug: string;
  title: string;
  category: ExperimentCategory;
  /** One sentence, written for the catalogue card. */
  summary: string;
  /** Specific lab aim; older and student records may use the summary as fallback. */
  aim?: string;
  level: ExperimentLevel;
  /** Extra search terms a student would actually type. */
  keywords: readonly string[];
  objectives: readonly string[];
  apparatus: readonly ApparatusItem[];
  theory: readonly TheorySection[];
  setup: {
    intro: string;
    /** A wiring list, not a diagram: a wrong schematic is worse than none. */
    connections: readonly ConnectionStep[];
    checks: readonly string[];
  };
  /** Experiment-specific topology and analysis; no generic circuit is substituted. */
  circuitAnalysis?: ExperimentCircuitAnalysis;
  /** Explicitly states experiment configurations not covered by the available diagram. */
  circuitCoverageNote?: string;
  procedure: readonly string[];
  formulas: readonly FormulaBlock[];
  example: WorkedExample;
  /**
   * One table per measurement the experiment actually takes. The diode needs a
   * forward table and a reverse table; a rectifier needs one per configuration.
   * Each ships empty.
   */
  observations: readonly ObservationTable[];
  result: readonly string[];
  precautions: readonly string[];
  /** Experiment-specific assessed questions, curated with this canonical record. */
  vivaQuiz?: readonly ExperimentQuizQuestion[];
  viva: readonly VivaItem[];
  /** What a subject reviewer should confirm before this is called syllabus-ready. */
  contentNotes: readonly string[];
};

/** What the catalogue and the search index need; no heavy sections. */
export type ExperimentSummary = Pick<
  Experiment,
  "slug" | "title" | "category" | "level" | "summary" | "keywords"
>;
