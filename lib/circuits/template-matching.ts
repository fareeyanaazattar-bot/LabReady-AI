export type ImportedTopologyEvidence = {
  components: readonly string[];
  connections: readonly string[];
  theory: readonly string[];
  summary: string;
};

export type TemplateMatch = {
  slug: string;
  reason: string;
};

function haystack(evidence: ImportedTopologyEvidence): string {
  return [
    ...evidence.components,
    ...evidence.connections,
    ...evidence.theory,
    evidence.summary,
  ]
    .join(" ")
    .toLowerCase();
}

/**
 * Match imported evidence to a catalogue circuit without treating a title as
 * proof. Rules are topology/behavior signatures; adding a validated circuit
 * adds one rule here, while ambiguous or incomplete evidence returns null.
 */
export function matchImportedCircuit(
  evidence: ImportedTopologyEvidence,
): TemplateMatch | null {
  const text = haystack(evidence);

  const hasR2r = /r\s*[-–]?\s*2r/.test(text);
  if (
    hasR2r && text.includes("ladder") &&
    (text.includes("dac") || text.includes("digital to analog")) &&
    (text.includes("op-amp") || text.includes("operational amplifier") || text.includes("summing"))
  ) {
    return {
      slug: "r2r-ladder-dac",
      reason: "R–2R ladder, digital input and op-amp summing-node evidence match the validated DAC topology.",
    };
  }

  if (/(?:ne555|555\s*(?:timer|ic)|ic\s*555)/.test(text) && text.includes("astable") && text.includes("pin 7") && text.includes("timing capacitor")) {
    return {
      slug: "555-astable-multivibrator",
      reason: "NE555 astable evidence includes pin 7 discharge and the timing capacitor.",
    };
  }

  if (/(?:ne555|555\s*(?:timer|ic)|ic\s*555)/.test(text) && text.includes("monostable") && text.includes("trigger")) {
    return {
      slug: "555-monostable-multivibrator",
      reason: "NE555 monostable evidence includes a trigger input and one-shot timing behavior.",
    };
  }

  if (text.includes("bridge") && text.includes("rectifier") && text.includes("diode")) {
    return {
      slug: "bridge-rectifier",
      reason: "Bridge, diode and rectified-output evidence match the validated bridge-rectifier topology.",
    };
  }

  if (text.includes("half-wave") && text.includes("rectifier") && text.includes("diode")) {
    return {
      slug: "half-wave-rectifier",
      reason: "Half-wave, diode and rectified-output evidence match the validated half-wave rectifier topology.",
    };
  }

  if (
    (text.includes("common-emitter") || text.includes("common emitter")) &&
    (text.includes("bjt") || text.includes("transistor")) &&
    (text.includes("collector") || text.includes("emitter"))
  ) {
    return {
      slug: "bjt-common-emitter",
      reason: "BJT common-emitter, collector and emitter evidence match the validated amplifier topology.",
    };
  }

  if (
    (text.includes("op-amp") || text.includes("operational amplifier")) &&
    text.includes("non-inverting") &&
    (text.includes("feedback") || text.includes("resistor"))
  ) {
    return {
      slug: "non-inverting-amplifier",
      reason: "Operational-amplifier non-inverting configuration, feedback and resistor evidence match the validated amplifier path.",
    };
  }

  if (
    (text.includes("op-amp") || text.includes("operational amplifier")) &&
    text.includes("inverting") &&
    (text.includes("feedback") || text.includes("resistor"))
  ) {
    return {
      slug: "inverting-amplifier",
      reason: "Operational-amplifier configuration, feedback and resistor evidence match the validated amplifier path.",
    };
  }

  if (
    (text.includes("rc circuit") || text.includes("resistor-capacitor") || text.includes("time constant")) &&
    (text.includes("charging") || text.includes("discharging"))
  ) {
    return {
      slug: "rc-charging",
      reason: "Resistor-capacitor charging/discharging and time-constant evidence match the validated RC transient topology.",
    };
  }

  return null;
}
