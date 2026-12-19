/** The sections tracked by every Experiment Guide, in display order. */
export const EXPERIMENT_PROGRESS_ITEMS = [
  { id: "overview", label: "Overview" },
  { id: "apparatus", label: "Apparatus" },
  { id: "components", label: "Component explorer" },
  { id: "circuit", label: "Circuit diagram" },
  { id: "theory", label: "Theory" },
  { id: "setup", label: "Circuit & setup" },
  { id: "procedure", label: "Procedure" },
  { id: "formulas", label: "Formulas" },
  { id: "example", label: "Worked example" },
  { id: "observations", label: "Observations" },
  { id: "result", label: "Result" },
  { id: "precautions", label: "Precautions" },
  { id: "viva", label: "Viva" },
  { id: "quiz", label: "Viva Quiz" },
  { id: "learning", label: "Learning check" },
] as const;
