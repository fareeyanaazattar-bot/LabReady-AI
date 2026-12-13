import { ArrowRight, Calculator, Lock, Sparkles } from "lucide-react";
import Link from "next/link";

import { CalculatorShortcuts } from "@/components/dashboard/calculator-shortcuts";
import { Hero } from "@/components/dashboard/hero";
import { HomeJourney } from "@/components/dashboard/home-journey";
import { ToolGrid } from "@/components/dashboard/tool-grid";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { Card, CardBody, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CALCULATORS } from "@/lib/calc/registry";

/**
 * Dashboard.
 *
 * The hero says what the product is, the grid says what is built, and the
 * status strip says what is not — including the reason. Nothing on this page is
 * a placeholder metric: every number here is read from the code that produces
 * it.
 */

const SI_PREFIXES = [
  { prefix: "G", factor: "10⁹" },
  { prefix: "M", factor: "10⁶" },
  { prefix: "k", factor: "10³" },
  { prefix: "—", factor: "10⁰" },
  { prefix: "m", factor: "10⁻³" },
  { prefix: "µ", factor: "10⁻⁶" },
  { prefix: "n", factor: "10⁻⁹" },
  { prefix: "p", factor: "10⁻¹²" },
];

type StatusEntry = {
  icon: typeof Calculator;
  label: string;
  value: string;
  note: string;
  badge: string;
  tone: BadgeTone;
};

const STATUS: readonly StatusEntry[] = [
  {
    icon: Calculator,
    label: "Deterministic tools",
    value: `${CALCULATORS.length} calculators`,
    note: "Run locally in TypeScript and covered by the automated suite.",
    badge: "Verified",
    tone: "success",
  },
  {
    icon: Sparkles,
    label: "AI provider",
    value: "Offline demo",
    note: "No key configured, so no model is called and no credits are spent.",
    badge: "Awaiting key",
    tone: "warn",
  },
  {
    icon: Lock,
    label: "Datasets",
    value: "None imported",
    note: "No external datasets are loaded; experiment records ship with the app.",
    badge: "None",
    tone: "neutral",
  },
];

const GUARANTEES = [
  "Every result comes from a tested TypeScript function, not a generated guess.",
  "The working is shown as formula, substitution and result, so you can check the method against your lab manual.",
  "Impossible inputs are refused with an explanation — a zero resistance or a negative power never produces a made-up number.",
];

export default function Home() {
  return (
    <div className="-mt-2">
      <Hero />

      <div className="mx-auto flex w-full max-w-6xl flex-col gap-12 px-4 pb-16 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        <ToolGrid />

        <HomeJourney />

        <CalculatorShortcuts />

        <section
          aria-label="Workspace status"
          className="grid gap-4 sm:grid-cols-3"
        >
          {STATUS.map((entry) => {
            const Icon = entry.icon;
            return (
              <Card key={entry.label}>
                <CardBody className="flex h-full flex-col">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid size-9 place-items-center rounded-xl border border-line bg-surface-2 text-ink-soft">
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <Badge tone={entry.tone}>{entry.badge}</Badge>
                  </div>
                  <p className="lr-label mt-4">{entry.label}</p>
                  <p className="mt-1 text-[15px] font-semibold tracking-tight text-ink">
                    {entry.value}
                  </p>
                  <p className="mt-1.5 text-sm leading-6 text-ink-soft">{entry.note}</p>
                </CardBody>
              </Card>
            );
          })}
        </section>

        <section
          aria-label="Reference"
          className="grid gap-4 lg:grid-cols-2"
        >
          <Card>
            <CardHeader>
              <div>
                <CardTitle>SI prefix reference</CardTitle>
                <CardDescription>
                  What the calculator shows when it reports a reading.
                </CardDescription>
              </div>
            </CardHeader>
            <CardBody>
              <dl className="grid grid-cols-4 gap-2 font-mono text-sm">
                {SI_PREFIXES.map((entry) => (
                  <div
                    key={entry.prefix}
                    className="rounded-xl border border-line bg-surface-2 px-2 py-2 text-center"
                  >
                    <dt className="text-[11px] text-ink-muted">{entry.prefix}</dt>
                    <dd className="mt-0.5 text-ink">{entry.factor}</dd>
                  </div>
                ))}
              </dl>
              <p className="mt-3.5 text-xs leading-5 text-ink-soft">
                <span className="font-mono">4700 Ω</span> is shown as{" "}
                <span className="font-mono">4.7 kΩ</span> — the form you read off a
                multimeter, not scientific notation.
              </p>
            </CardBody>
          </Card>

          <Card>
            <CardHeader>
              <div>
                <CardTitle>Why the calculator is not AI</CardTitle>
                <CardDescription>
                  A wrong formula from a language model is worse than no answer.
                </CardDescription>
              </div>
            </CardHeader>
            <CardBody>
              <ul className="flex flex-col gap-2.5 text-sm leading-6 text-ink-soft">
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
        </section>

        <section
          aria-labelledby="home-final-cta-title"
          className="lr-final-cta relative isolate overflow-hidden rounded-[24px] border border-white/10 px-6 py-10 sm:px-10 lg:px-12"
        >
          <div className="relative max-w-2xl">
            <p className="lr-label text-[#90A3BC]">Continue in the workspace</p>
            <h2
              id="home-final-cta-title"
              className="mt-3 text-2xl font-semibold tracking-tight text-[#F5F7FA] sm:text-3xl"
            >
              From experiment theory to the bench.
            </h2>
            <p className="mt-3 max-w-xl text-sm leading-7 text-[#AAB7CC]">
              Move between the experiment guide, circuit analysis, calculators and
              viva practice without losing the engineering context.
            </p>
            <Link
              href="/experiments"
              className="lr-hero-primary mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-sm font-medium"
            >
              Open Experiment Guide
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>

        <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5 text-xs leading-5 text-ink-muted">
          <p>
            Run <code className="font-mono text-ink-soft">npm run dev</code> for the
            app, <code className="font-mono text-ink-soft">npm test</code> for the
            calculator suite.
          </p>
          <p className="font-mono uppercase tracking-[0.14em]">
            LabReady AI · Rack It Up 2026
          </p>
        </footer>
      </div>
    </div>
  );
}
