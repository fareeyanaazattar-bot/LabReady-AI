/**
 * Circuit Explainer content model.
 *
 * Same rule as the Experiment Guide: content is plain data, never JSX. Adding a
 * circuit means adding an object to `basic.ts` or `electronic.ts` — no route,
 * component or test has to change.
 *
 * Two constraints are baked into the shapes rather than left to prose:
 *
 * 1. A circuit must declare its `assumptions`. Every model here is an ideal
 *    model (ideal diode, infinite op-amp gain, no Early effect), and saying so
 *    is part of the content, not an afterthought.
 * 2. An `explore` block must name a solver that exists in `solve.ts`. The
 *    fields are numbers with stated units; the solver converts them. Nothing in
 *    the UI invents a value, and every displayed number comes from a tested
 *    function.
 */

export type CircuitCategory = "basic" | "electronic";

/** One component of the circuit, keyed to the diagram's selectable symbols. */
export type CircuitComponent = {
  /** Matches the id the diagram uses to highlight this symbol. */
  id: string;
  /** What it is called on the schematic, e.g. "R₁". */
  symbol: string;
  name: string;
  /** What the component does in general. */
  role: string;
  /** The property that matters when choosing or using it. */
  characteristic: string;
  /** What it is doing in *this* circuit specifically. */
  here: string;
};

export type CircuitTopologyNode = {
  id: string;
  label: string;
  kind?: "source-positive" | "source-negative" | "junction" | "terminal" | "ground";
};

export type CircuitTopologyEdge = {
  id: string;
  componentId?: string;
  from: string;
  to: string;
  direction: "forward" | "reverse";
  value?: string;
  valueBasis?: "datasheet" | "apparatus-nominal" | "procedure-setting" | "illustrative";
};

export type CircuitTopologyCurrentPath = {
  id: string;
  label: string;
  edgeIds: readonly string[];
};

export type CircuitTopologyVoltageReference = {
  id: string;
  label: string;
  positiveNode: string;
  negativeNode: string;
  value?: string;
  valueBasis?: "datasheet" | "apparatus-nominal" | "procedure-setting" | "illustrative";
};

export type CircuitTopology = {
  nodes: readonly CircuitTopologyNode[];
  edges: readonly CircuitTopologyEdge[];
  terminals: readonly {
    id: string;
    nodeId: string;
    label: string;
  }[];
  currentPaths: readonly CircuitTopologyCurrentPath[];
  voltageReferences: readonly CircuitTopologyVoltageReference[];
  validationNote: string;
};

export type WorkingStep = {
  title: string;
  detail: string;
};

export type FormulaVariable = {
  symbol: string;
  meaning: string;
  unit: string;
};

export type CircuitFormula = {
  expression: string;
  caption: string;
  variables: readonly FormulaVariable[];
  /** The idealisation or condition this expression depends on. */
  assumptions?: string;
};

/**
 * The ids of the pure functions in `lib/circuits/solve.ts`. A circuit may only
 * point at one of these, so the UI can never show a control with no maths
 * behind it.
 */
export type SolverId =
  | "series"
  | "parallel"
  | "series-parallel"
  | "divider"
  | "rc-charge"
  | "rl"
  | "diode-forward"
  | "zener"
  | "half-wave"
  | "bridge"
  | "bjt-ce"
  | "inverting"
  | "non-inverting"
  | "low-pass"
  | "high-pass"
  | "555-astable"
  | "555-monostable"
  | "r2r-dac";

/**
 * A way of looking at a circuit.
 *
 * Modes are declared per circuit, so a mode can only be offered where the
 * drawing and the model actually support it — a bridge rectifier has no single
 * DC current path, so it never claims the current mode.
 */
export type VisualModeId =
  | "current"
  | "voltage"
  | "resistance"
  | "behaviour"
  | "waveform"
  | "response"
  | "principle"
  | "input-output";

/** One part's state in this circuit, for the behaviour mode. */
export type BehaviourNote = {
  /** Must be the id of a component declared by the same circuit. */
  partId: string;
  /** Two or three words: "forward-biased", "saturated", "cut off". */
  state: string;
  /** Why it is in that state, in one sentence. */
  detail: string;
};

/** The waveform families the plotter knows how to draw. */
export type WaveformKind =
  | "rc-charge"
  | "rl-rise"
  | "half-wave"
  | "full-wave"
  | "amplifier"
  | "filter"
  | "555-astable"
  | "555-monostable"
  | "r2r-dac";

export type WaveformSpec = {
  kind: WaveformKind;
  inputLabel: string;
  outputLabel: string;
  note: string;
};

/** Which first-order response the plot should draw. */
export type ResponseSpec = {
  kind: "low-pass" | "high-pass";
  note: string;
};

export type VisualSpec = {
  /** The modes this circuit can honestly show, in display order. */
  modes: readonly VisualModeId[];
  /** What the arrows mean here, including where branches differ. */
  currentNote: string;
  behaviour: readonly BehaviourNote[];
  waveform?: WaveformSpec;
  response?: ResponseSpec;
  /** Verified component paths and labels for the circuit's input and output. */
  inputOutput?: {
    inputLabel: string;
    outputLabel: string;
    inputParts: readonly string[];
    outputParts: readonly string[];
    note: string;
  };
};

export type ExploreField = {
  key: string;
  label: string;
  symbol: string;
  /** The unit the student types in. The solver converts it to SI. */
  unit: string;
  min: number;
  max: number;
  step: number;
  defaultValue: number;
  hint?: string;
};

export type ExploreSpec = {
  solver: SolverId;
  title: string;
  description: string;
  fields: readonly ExploreField[];
  /** What the numbers assume — repeated beside the control, not buried. */
  note: string;
};

export type QuizQuestion = {
  question: string;
  options: readonly string[];
  correctIndex: number;
  explanation: string;
};

export type Circuit = {
  slug: string;
  title: string;
  category: CircuitCategory;
  /** One sentence for the library card. */
  summary: string;
  /** The job it does in real equipment. */
  application: string;
  /** Extra search terms a student would actually type. */
  keywords: readonly string[];
  objectives: readonly string[];
  diagram: {
    caption: string;
    /** Which convention the drawing follows, when it could be misread. */
    note?: string;
    /** Whether conventional-current flow can be shown on this diagram. */
    showsCurrent: boolean;
  };
  /** Exact graph used to validate the diagram and component overlays. */
  topology?: CircuitTopology;
  components: readonly CircuitComponent[];
  /** How it behaves once the supply is connected, in order. */
  working: readonly WorkingStep[];
  formulas: readonly CircuitFormula[];
  /** Ideal models and conditions the analysis depends on. */
  assumptions: readonly string[];
  applications: readonly string[];
  /** Student errors and measurement traps for this circuit. */
  mistakes: readonly string[];
  quiz: readonly QuizQuestion[];
  /** The visualisation modes this circuit supports, and what they say. */
  visuals: VisualSpec;
  explore?: ExploreSpec;
  /** What a subject reviewer should confirm before this is called syllabus-ready. */
  contentNotes: readonly string[];
};

/** What the library and the search index need; no heavy sections. */
export type CircuitSummary = Pick<
  Circuit,
  "slug" | "title" | "category" | "summary" | "application" | "keywords"
>;
