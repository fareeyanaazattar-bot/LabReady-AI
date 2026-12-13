"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ExternalLink,
  Globe2,
  Loader2,
  Search,
  ShieldAlert,
} from "lucide-react";

import { ExperimentForm } from "@/components/experiments/experiment-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ExperimentDraft, ExperimentRecord } from "@/lib/experiments/model";
import { allRecords } from "@/lib/experiments/access";
import { useStudentExperiments } from "@/lib/experiments/store";
import { RESEARCH_SECTIONS, findDuplicate, type ResearchSectionId } from "@/lib/ai/research";
import type { WebSource } from "@/lib/ai/sources";

/**
 * Internet experiment import.
 *
 * The workflow is real, and so is its stopping point. Pressing **Research** makes
 * one request to `/api/ai/research`. That route is inert without an API key, so
 * today it answers 503 with the reason — and this panel shows that reason,
 * verbatim, instead of a spinner that would imply work that is not happening.
 *
 * Nothing here can save an experiment on its own. The only save path is the same
 * `ExperimentForm` the manual flow uses, opened with the research draft already
 * in it, so:
 *
 * - the student edits before anything is stored,
 * - the form's own validation decides whether it can be saved,
 * - and a duplicate title is flagged before the form opens.
 *
 * A research result that comes back with missing sections says so. A result with
 * no usable citations says so. Neither is papered over.
 */

/** What `/api/ai/research` returns on success. */
type ResearchPayload = {
  researched: true;
  draft: ExperimentDraft;
  sources: WebSource[];
  missing: ResearchSectionId[];
  present: ResearchSectionId[];
  uncertain: string[];
  diagramNote: string;
};

type Status = "idle" | "running" | "blocked" | "error" | "ready";

/** The section names as a student reads them, for the gap list. */
const SECTION_LABELS: Record<ResearchSectionId, string> = {
  overview: "Overview",
  aim: "Aim",
  objectives: "Objectives",
  apparatus: "Apparatus",
  theory: "Theory",
  connections: "Circuit connections",
  procedure: "Procedure",
  formulas: "Formulas",
  observationColumns: "Observation columns",
  calculations: "Calculations",
  result: "Result",
  precautions: "Precautions",
  viva: "Viva questions",
  components: "Components",
};

export function ResearchImport({
  onBack,
  onSave,
}: {
  onBack: () => void;
  onSave: (record: ExperimentRecord) => Promise<void>;
}) {
  const [name, setName] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ResearchPayload | null>(null);

  const saved = useStudentExperiments();

  async function research() {
    const query = name.trim();
    if (query.length < 3) {
      setStatus("error");
      setMessage("Enter at least three characters of the experiment name.");
      return;
    }

    setStatus("running");
    setMessage("");
    setResult(null);

    let response: Response;
    try {
      response = await fetch("/api/ai/research", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: query }),
      });
    } catch {
      setStatus("error");
      setMessage(
        "The request could not be sent. Check that the app is running, then try again.",
      );
      return;
    }

    const payload: unknown = await response.json().catch(() => null);
    const record =
      typeof payload === "object" && payload !== null ? (payload as Record<string, unknown>) : {};

    if (!response.ok) {
      const detail = typeof record.message === "string" ? record.message : "";
      // 503 is the "no provider configured" case, which is a setup state rather
      // than a fault. It gets its own presentation so it cannot be mistaken for
      // a search that ran and found nothing.
      setStatus(response.status === 503 ? "blocked" : "error");
      setMessage(detail.length > 0 ? detail : `The research request failed (${response.status}).`);
      return;
    }

    setResult(payload as ResearchPayload);
    setStatus("ready");
  }

  const duplicate = result ? findDuplicate(result.draft.title, allRecords(saved.records)) : undefined;

  if (status === "ready" && result) {
    return (
      <div className="flex flex-col gap-4">
        <div className="rounded-xl border border-teal/35 bg-teal-soft px-4 py-3">
          <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-teal-strong">
            <CheckCircle2 aria-hidden="true" className="size-3.5" />
            Research returned a draft
          </p>
          <p className="mt-2 text-[13px] leading-6 text-ink-soft">
            This is a draft, not a saved experiment. Check every section before saving — the
            content came from a model reading web sources, and a model can be wrong.
          </p>
        </div>

        {result.sources.length > 0 ? (
          <div>
            <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
              Sources cited ({result.sources.length})
            </h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {result.sources.map((source) => (
                <li key={source.url}>
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="group flex items-start gap-2 rounded-lg border border-line bg-panel px-3 py-2 text-[13px] leading-5 text-ink transition-colors hover:border-accent/40 hover:text-accent-strong"
                  >
                    <ExternalLink aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                    <span className="min-w-0">
                      <span className="line-clamp-1">{source.title}</span>
                      <span className="block font-mono text-[10px] text-ink-muted">{source.host}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <p className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-warn-ink">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              The research call returned no usable citations. Treat every section as unverified.
            </span>
          </p>
        )}

        {result.missing.length > 0 && (
          <div className="rounded-xl border border-line bg-surface-2/60 px-4 py-3">
            <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
              Not found ({result.missing.length} of {RESEARCH_SECTIONS.length})
            </h3>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">
              Research returned nothing usable for:{" "}
              {result.missing.map((id) => SECTION_LABELS[id]).join(", ")}. They are empty below —
              write them yourself or leave them switched off.
            </p>
          </div>
        )}

        {result.uncertain.length > 0 && (
          <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3">
            <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-warn-ink">
              The model flagged these as uncertain
            </h3>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">
              {result.uncertain.join(", ")}
            </p>
          </div>
        )}

        {result.diagramNote.length > 0 && (
          <div className="rounded-xl border border-line bg-panel px-4 py-3">
            <h3 className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-ink-muted">
              Circuit, described in words
            </h3>
            <p className="mt-1.5 text-[13px] leading-6 text-ink-soft">{result.diagramNote}</p>
            <p className="mt-1.5 text-xs leading-5 text-ink-muted">
              No diagram image is attached: a model cannot be trusted to draw correct connections,
              and an unrelated schematic is worse than none.
            </p>
          </div>
        )}

        {duplicate && (
          <p className="flex items-start gap-2 rounded-lg border border-warn/40 bg-warn-soft px-3 py-2 text-xs leading-5 text-warn-ink">
            <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              An experiment called “{duplicate.title}” already exists. Saving will create a second
              record with its own id. Change the name if you meant to add something new.
            </span>
          </p>
        )}

        <ExperimentForm
          record={null}
          initialDraft={result.draft}
          origin="imported"
          onSave={onSave}
          onCancel={() => {
            setResult(null);
            setStatus("idle");
          }}
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {status === "blocked" && (
        <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3">
          <p className="flex items-center gap-2 font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-warn-ink">
            <ShieldAlert aria-hidden="true" className="size-3.5" />
            No research provider configured
          </p>
          <p className="mt-2 text-[13px] leading-6 text-ink-soft">{message}</p>
          <p className="mt-2 text-[13px] leading-6 text-ink-soft">
            Nothing was searched and nothing was invented. Once a key is configured, this panel
            will run the research and show you the draft to review — the code path is already
            built and tested.
          </p>
        </div>
      )}

      {status === "error" && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-danger/40 bg-danger-soft px-4 py-3 text-[13px] leading-6 text-danger-ink"
        >
          <AlertTriangle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>{message}</span>
        </p>
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor="research-name" className="text-[13px] font-medium text-ink">
          Experiment name
        </label>
        <input
          id="research-name"
          value={name}
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && status !== "running") {
              event.preventDefault();
              void research();
            }
          }}
          placeholder="For example: Zener diode characteristics"
          maxLength={120}
          aria-describedby="research-name-hint"
          className="w-full rounded-xl border border-field-line bg-panel px-3 py-2 text-sm text-ink placeholder:text-ink-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/45"
        />
        <p id="research-name-hint" className="text-xs leading-5 text-ink-muted">
          Research searches the public web through the configured provider and fills what it can
          find. It never fills an observation table, and it never saves anything on its own.
        </p>
      </div>

      <ol className="flex flex-col gap-2 text-[13px] leading-6 text-ink-soft">
        {[
          "You enter an experiment name.",
          "The system researches reliable sources and collects the content.",
          "You see the sources it used and the sections it could not find.",
          "You review everything, correct what is wrong, and approve it.",
          "Only then is it saved — as an imported record, still unverified until you check it.",
        ].map((step, index) => (
          <li key={step} className="flex gap-2.5">
            <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-surface-2 font-mono text-[10px] text-ink-muted">
              {index + 1}
            </span>
            <span>{step}</span>
          </li>
        ))}
      </ol>

      <div className="flex flex-wrap items-center gap-2 border-t border-line pt-4">
        <Button variant="secondary" onClick={onBack} disabled={status === "running"}>
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back
        </Button>
        <Button onClick={() => void research()} disabled={status === "running"}>
          {status === "running" ? (
            <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          ) : (
            <Search aria-hidden="true" className="size-3.5" />
          )}
          {status === "running" ? "Researching…" : "Research experiment"}
        </Button>
        <Badge tone={status === "blocked" ? "warn" : "neutral"}>
          <Globe2 aria-hidden="true" className="size-3" />
          {status === "blocked" ? "Provider required" : "Web search"}
        </Badge>
      </div>
    </div>
  );
}
