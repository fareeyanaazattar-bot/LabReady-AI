# Phase 6 — Verified Experiment Coverage and Graph Validation

## 1. Added verified experiment configurations

The canonical experiment records now include exact staged diagrams for:

| Experiment | Verified configurations |
| --- | --- |
| PN Junction Diode | forward bias and reverse bias |
| Zener Diode | no-load reverse-bias characteristic and loaded regulator |
| Rectifiers | half-wave, centre-tap full-wave, bridge full-wave, and 470 µF bridge-filtered |
| Op-Amp Amplifiers | inverting and non-inverting |
| RC Transient Response | charging and discharging |
| Kirchhoff's Laws | KCL junction and KVL loop |
| Thevenin's Theorem | original, open circuit, Rth measurement, equivalent |
| Norton's Theorem | original, short circuit, Rn measurement, equivalent |

The scenes use apparatus or procedure values already present in the guide:

- PN diode: 1 kΩ series resistor and 1N4007
- Zener: 390 Ω series resistor, 6.2 V part, 1 kΩ/470 Ω loads
- Rectifiers: 12 V secondary and 470 µF reservoir capacitor
- Op-amps: 1 kΩ/10 kΩ pair and ±12 V supply
- RC: 10 kΩ resistor and 100 µF capacitor

No reverse-bias voltage limit, measured reading, rectifier source peak, load current or solver result is promoted to a laboratory observation.

## 2. Graph-backed topology

`CircuitTopology` is optional on the existing circuit model and includes:

- nodes
- component edges
- input/output terminals
- ordered conventional-current paths
- signed voltage references
- a topology validation note

Every currently linked generic circuit requires a topology. The test suite validates unique nodes and edges, existing component references, known terminal and polarity nodes, and contiguous current paths.

## 3. Remaining limitations

- BJT Common Emitter Characteristics remains unlinked because its variable-supply setup differs from the fixed-bias catalogue model.
- Series/Parallel Resonance remains unlinked because no verified second-order resonance model exists.
- Generic circuit topology remains intentionally limited to the currently mapped catalogue arrangements. It does not infer unverified component values or missing variants.
- The structured experiment scenes are SVG interpretations of documented connections, not SPICE simulations or measured observations.
