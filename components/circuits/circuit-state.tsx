"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import { runSolver, type ExploreOutcome } from "@/lib/circuits/solve";
import type { Circuit, VisualModeId } from "@/lib/circuits/types";

/**
 * The one place a circuit's parameter values live.
 *
 * Before this existed the sliders and the diagram each held their own state, so
 * dragging a control updated the numbers but not the drawing. Lifting the values
 * into a provider makes the diagram, the readouts and the plots read the same
 * numbers — which is the point of an interactive explainer.
 *
 * The provider is a client component that wraps server-rendered children, so the
 * page's prose stays on the server and only the interactive parts ship.
 */

type CircuitState = {
  values: Record<string, number>;
  /** The selected visualisation mode, or null for the plain drawing. */
  mode: VisualModeId | null;
  setMode: (mode: VisualModeId) => void;
  setField: (key: string, value: number) => void;
  reset: () => void;
  dirty: boolean;
  outcome?: ExploreOutcome;
  /**
   * Formatted values keyed by symbol, for the probes on the drawing. Inputs are
   * keyed by their symbol too, so a probe can show "12 V" beside the supply and
   * "37.5 mA" beside the ammeter without either being computed here.
   */
  probeValues: Readonly<Record<string, string>>;
  /** The part the behaviour list is pointing at, if any. */
  focusedPart: string | null;
  setFocusedPart: (id: string | null) => void;
};

const Context = createContext<CircuitState | null>(null);

export function CircuitStateProvider({
  circuit,
  children,
}: {
  circuit: Circuit;
  children: ReactNode;
}) {
  const spec = circuit.explore;

  const defaults = useMemo(
    () =>
      spec
        ? Object.fromEntries(spec.fields.map((field) => [field.key, field.defaultValue]))
        : {},
    [spec],
  );

  const [values, setValues] = useState<Record<string, number>>(defaults);
  const [mode, setModeState] = useState<VisualModeId | null>(null);
  const [focusedPart, setFocusedPart] = useState<string | null>(null);

  const outcome = useMemo(
    () => (spec ? runSolver(spec.solver, values) : undefined),
    [spec, values],
  );

  const setField = useCallback((key: string, value: number) => {
    setValues((current) => ({ ...current, [key]: value }));
  }, []);

  const reset = useCallback(() => setValues(defaults), [defaults]);

  /** Selecting the mode that is already on returns to the plain drawing. */
  const setMode = useCallback((next: VisualModeId) => {
    setModeState((current) => (current === next ? null : next));
  }, []);

  const probeValues = useMemo(() => {
    const map: Record<string, string> = {};

    for (const field of spec?.fields ?? []) {
      const value = values[field.key];
      if (value !== undefined) map[field.symbol] = `${value} ${field.unit}`;
    }

    if (outcome?.ok) {
      map[outcome.primary.symbol] = outcome.primary.formatted;
      for (const other of outcome.others) map[other.symbol] = other.formatted;
    }

    return map;
  }, [spec, values, outcome]);

  const dirty = spec
    ? spec.fields.some((field) => values[field.key] !== field.defaultValue)
    : false;

  const state = useMemo<CircuitState>(
    () => ({
      values,
      mode,
      setMode,
      setField,
      reset,
      dirty,
      outcome,
      probeValues,
      focusedPart,
      setFocusedPart,
    }),
    [values, mode, setMode, setField, reset, dirty, outcome, probeValues, focusedPart],
  );

  return <Context.Provider value={state}>{children}</Context.Provider>;
}

export function useCircuitState(): CircuitState {
  const state = useContext(Context);
  if (!state) {
    throw new Error("useCircuitState must be used inside a CircuitStateProvider.");
  }
  return state;
}
