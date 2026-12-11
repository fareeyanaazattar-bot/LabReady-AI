/**
 * Phase 0 placeholder.
 *
 * This page intentionally describes the project rather than demonstrating it.
 * No feature is implemented yet, so nothing here should look like a working
 * product. Phase 1 replaces this with the real dashboard.
 */

const plannedFeatures = [
  "AI Lab Assistant",
  "Experiment Guide",
  "Circuit Explainer",
  "Electrical Calculator",
  "Troubleshooting Assistant",
  "AI Viva Generator",
  "Lab Report Generator",
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-10 px-6 py-16">
      <header className="flex flex-col gap-3">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-cyan-700">
          Rack It Up 2026
        </p>
        <h1 className="text-4xl font-semibold tracking-tight text-slate-900">
          LabReady AI
        </h1>
        <p className="text-lg text-slate-600">
          Your Smart Companion for Engineering Laboratories.
        </p>
      </header>

      <section className="rounded-xl border border-amber-300 bg-amber-50 p-5">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-amber-900">
          Phase 0 complete — scaffold only
        </h2>
        <p className="mt-2 text-sm leading-6 text-amber-900/90">
          The project skeleton, documentation, Git repository and Adaption probe are
          in place. No application features are implemented yet. AI features will not
          appear until an Adaption API key is configured and verified.
        </p>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">
          Planned features
        </h2>
        <ul className="grid gap-2 sm:grid-cols-2">
          {plannedFeatures.map((feature) => (
            <li
              key={feature}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700"
            >
              <span>{feature}</span>
              <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[10px] uppercase tracking-wide text-slate-500">
                Planned
              </span>
            </li>
          ))}
        </ul>
      </section>

      <footer className="text-xs text-slate-500">
        Run <code className="font-mono text-slate-700">npm run probe:adaption</code> to
        verify the AI connection. See{" "}
        <code className="font-mono text-slate-700">docs/PHASE-0-REPORT.md</code>.
      </footer>
    </main>
  );
}
