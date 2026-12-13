import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { CalculatorScreen } from "@/components/calculator/calculator-screen";
import { CALCULATORS } from "@/lib/calc/registry";

/**
 * A specific calculator, e.g. `/calculator/rc-timing`.
 *
 * The six ids are enumerated at build time, so each one is a static page and an
 * unknown id is a 404 rather than a redirect to the default. These are the
 * destinations of the dashboard shortcuts.
 */

type Params = { params: Promise<{ tool: string }> };

export function generateStaticParams() {
  return CALCULATORS.map((calculator) => ({ tool: calculator.id }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { tool } = await params;
  const calculator = CALCULATORS.find((entry) => entry.id === tool);

  return {
    title: calculator
      ? `${calculator.name} — LabReady AI`
      : "Electrical Calculator — LabReady AI",
    description: calculator?.summary,
  };
}

export default async function CalculatorToolPage({ params }: Params) {
  const { tool } = await params;
  const calculator = CALCULATORS.find((entry) => entry.id === tool);
  if (!calculator) notFound();

  return <CalculatorScreen initialCalculatorId={calculator.id} />;
}
