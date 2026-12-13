"use client";

import { useState } from "react";
import { ArrowLeft, Camera, ListChecks } from "lucide-react";

import { CameraDiagnosis } from "@/components/troubleshoot/camera-diagnosis";
import { DescribeProblem } from "@/components/troubleshoot/describe-problem";
import { DiagnosisFlow } from "@/components/troubleshoot/diagnosis-flow";
import { ProblemPicker } from "@/components/troubleshoot/problem-picker";
import { SafetyNotice } from "@/components/troubleshoot/safety-notice";
import { Badge } from "@/components/ui/badge";
import {
  categoryLabel,
  getProblem,
  type DiagnosisAnswer,
  type ProblemSummary,
} from "@/lib/troubleshoot";

/**
 * The module shell: the landing view and the diagnostic view.
 *
 * All the state that matters lives here and nowhere else: which fault is being
 * investigated, which answers have been given, and the one comparison sentence
 * built from the readings the student typed. The flow recomputes its own
 * position from that answer list, so there is no second copy of the truth to
 * fall out of step.
 */

/** Shown before a fault is chosen; each fault adds its own hazards. */
const SAFETY_BASICS: readonly string[] = [
  "Switch off and disconnect the supply before changing any connection.",
  "Never touch exposed conductors, and keep one hand behind your back while probing a live circuit.",
  "Discharge capacitors through a resistor before handling the board: they hold energy after the supply is removed.",
  "Anything at mains potential, or anything you are unsure about, needs the instructor present.",
];

export function TroubleshootWorkspace({
  problems,
}: {
  problems: readonly ProblemSummary[];
}) {
  const [workspaceMode, setWorkspaceMode] = useState<"guided" | "camera">("guided");
  const [problemId, setProblemId] = useState<string | null>(null);
  const [answers, setAnswers] = useState<readonly DiagnosisAnswer[]>([]);
  const [comparison, setComparison] = useState<string | null>(null);

  const problem = problemId ? getProblem(problemId) : undefined;

  function start(id: string, note: string | null) {
    setProblemId(id);
    setAnswers([]);
    setComparison(note);
  }

  function exit() {
    setProblemId(null);
    setAnswers([]);
    setComparison(null);
  }

  if (problem) {
    return (
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-panel px-4 py-3 shadow-card">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <Badge tone="accent">Diagnosing</Badge>
            <h2 className="text-[14px] font-semibold tracking-tight text-ink">
              {problem.title}
            </h2>
            <Badge tone="neutral">{categoryLabel(problem.category)}</Badge>
          </div>

          <button
            type="button"
            onClick={exit}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[12.5px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All faults
          </button>
        </div>

        <DiagnosisFlow
          problem={problem}
          answers={answers}
          comparison={comparison}
          onAnswer={(stepId, optionId) =>
            setAnswers((held) => [...held, { stepId, optionId }])
          }
          onBack={() => setAnswers((held) => held.slice(0, -1))}
          onRestart={() => setAnswers([])}
          onExit={exit}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        role="group"
        aria-label="Troubleshooting workflow"
        className="flex w-full flex-wrap gap-1.5 rounded-2xl border border-line bg-panel p-1.5 shadow-card sm:w-fit"
      >
        <button
          type="button"
          aria-pressed={workspaceMode === "guided"}
          onClick={() => setWorkspaceMode("guided")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors sm:flex-none ${
            workspaceMode === "guided"
              ? "bg-accent-solid text-white"
              : "text-ink-soft hover:bg-surface-2 hover:text-ink"
          }`}
        >
          <ListChecks aria-hidden="true" className="size-4" />
          Guided fault checks
        </button>
        <button
          type="button"
          aria-pressed={workspaceMode === "camera"}
          onClick={() => setWorkspaceMode("camera")}
          className={`inline-flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-colors sm:flex-none ${
            workspaceMode === "camera"
              ? "bg-accent-solid text-white"
              : "text-ink-soft hover:bg-surface-2 hover:text-ink"
          }`}
        >
          <Camera aria-hidden="true" className="size-4" />
          Photo / video setup
        </button>
      </div>

      {workspaceMode === "camera" ? (
        <CameraDiagnosis />
      ) : (
        <>
          <SafetyNotice items={SAFETY_BASICS} />
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)] lg:items-start">
            <ProblemPicker problems={problems} onStart={(id) => start(id, null)} />
            <div className="lg:sticky lg:top-24">
              <DescribeProblem problems={problems} onStart={start} />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
