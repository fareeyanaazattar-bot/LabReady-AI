import { describe, expect, it } from "../support/harness";
import { readSavedObservation, writeSavedObservation } from "@/lib/experiments/readings";

function storage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => values.set(key, value),
  };
}

describe("experiment reading persistence", () => {
  it("writes and restores readings by experiment-specific key", () => {
    const store = storage();
    const reading = { values: { "0:voltage": "2.4" }, rowCount: 3 };

    expect(writeSavedObservation(store, "labready:observations:pn-junction-diode:0", reading)).toBe(true);
    expect(readSavedObservation(store, "labready:observations:pn-junction-diode:0")).toEqual(reading);
    expect(readSavedObservation(store, "labready:observations:zener-diode:0")).toBeNull();
  });

  it("rejects malformed or out-of-range saved data", () => {
    const store = storage();
    store.setItem("bad", JSON.stringify({ values: {}, rowCount: 0 }));
    expect(readSavedObservation(store, "bad")).toBeNull();
    store.setItem("bad", "not json");
    expect(readSavedObservation(store, "bad")).toBeNull();
  });
});
