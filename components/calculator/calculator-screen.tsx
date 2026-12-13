import { CalculatorWorkbench } from "@/components/calculator/calculator-workbench";
import { Badge } from "@/components/ui/badge";
import { Card, CardBody } from "@/components/ui/card";
import { CALCULATORS } from "@/lib/calc/registry";

/**
 * The calculator screen, shared by `/calculator` and `/calculator/<tool>`.
 *
 * Both routes are statically prerendered: the six tool routes are enumerated by
 * `generateStaticParams`, so opening a specific calculator from the dashboard is
 * a plain link to a static page rather than a dynamic render or a client-side
 * correction after hydration.
 */

const GUARANTEES = [
  "Plain arithmetic in TypeScript, covered by an automated test suite.",
  "Impossible inputs are refused with a reason instead of returning Infinity or NaN.",
  "Units are converted to SI before the formula runs, so 4.7 kΩ and 4700 Ω give the same answer.",
];

export function CalculatorScreen({
  initialCalculatorId,
}: {
  initialCalculatorId?: string;
} = {}) {
  return (
    <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
      <div className="flex flex-col gap-7">
        <header className="lr-page-header flex flex-col gap-3 rounded-2xl px-1 py-2 sm:px-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Deterministic</Badge>
            <Badge tone="neutral">{CALCULATORS.length} calculators · offline</Badge>
          </div>
          <h1 className="text-[1.9rem] font-semibold tracking-[-0.025em] text-ink sm:text-4xl">
            Electrical Calculator
          </h1>
          <p className="max-w-2xl text-[15px] leading-7 text-ink-soft">
            Calculate, analyse and understand essential electrical engineering
            parameters.
          </p>
        </header>

        <CalculatorWorkbench initialCalculatorId={initialCalculatorId} />

        <Card>
          <CardBody>
            <h2 className="lr-label">How to read a result</h2>
            <ul className="mt-3 flex flex-col gap-2.5 text-sm leading-6 text-ink-soft">
              {GUARANTEES.map((line) => (
                <li key={line} className="flex gap-2.5">
                  <span
                    aria-hidden="true"
                    className="mt-2 size-1.5 shrink-0 rounded-full bg-teal"
                  />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </CardBody>
        </Card>
      </div>
    </div>
  );
}
