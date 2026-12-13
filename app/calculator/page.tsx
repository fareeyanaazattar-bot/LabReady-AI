import type { Metadata } from "next";

import { CalculatorScreen } from "@/components/calculator/calculator-screen";

export const metadata: Metadata = {
  title: "Electrical Calculator — LabReady AI",
  description:
    "Ohm's law, power, resistor networks, voltage dividers, RC timing and reactance — computed locally with the working shown.",
};

export default function CalculatorPage() {
  return <CalculatorScreen />;
}
