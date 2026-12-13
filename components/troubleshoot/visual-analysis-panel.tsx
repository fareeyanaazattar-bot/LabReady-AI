"use client";

import { useEffect, useId, useState } from "react";
import { AlertCircle, Camera, Info, Loader2, RefreshCw, Send, ShieldCheck } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatKilobytes, prepareImage } from "@/lib/ai/media";
import {
  VISION_DISCLOSURE,
  VISION_PROVIDER_NAME,
  VISION_SECTIONS,
  type VisualAnalysisSetup,
  type VisionSectionId,
} from "@/lib/ai/vision";
import { cn } from "@/lib/utils";

/**
 * The AI visual analysis panel.
 *
 * This replaces the static "Visual analysis is not connected" notice that used
 * to sit here. The difference is not cosmetic: that notice described a missing
 * backend, and this component talks to a real one. It is careful about three
 * things:
 *
 * - **Consent is per submission, not per session.** A checkbox that stays ticked
 *   is a checkbox nobody reads. Every submission requires a fresh tick, and the
 *   text names the provider and the host.
 * - **What leaves the browser is stated before it leaves.** How many photographs,
 *   how large the prepared copies are, and which recordings are *not* sent.
 * - **The result is labelled as an interpretation.** Every section carries the
 *   same warning, and the provider's own token and cost figures are shown, so the
 *   price of an analysis is never a mystery.
 */

export type VisualEvidence = {
  id: string;
  kind: "photo" | "video";
  label: string;
  file: File;
};

type Capability = {
  available: boolean;
  model: string;
  reason: string;
};

type Usage = {
  inputTokens: number | null;
  outputTokens: number | null;
  cost: number | null;
};

type Result = {
  sections: Record<VisionSectionId, string>;
  missing: VisionSectionId[];
  unstructured: string;
  model: string;
  imagesAnalysed: number;
  videoCount: number;
  usage: Usage;
};

type Status = "idle" | "preparing" | "sending" | "done" | "error";

/** The host named in the consent text. Public, and matches the server's base URL. */
const PROVIDER_HOST = "api.prod.adaptionlabs.ai";

/** Markdown emphasis the model may add. Display only — the text is not altered. */
function plainText(value: string): string {
  return value.replace(/\*\*(.+?)\*\*/g, "$1").replace(/`(.+?)`/g, "$1").trim();
}

function credits(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return "not reported by the provider";
  // Credits are charged in fractions of one; four decimals is the useful precision.
  return `${value.toFixed(4)} credits`;
}

export function VisualAnalysisPanel({
  setup,
  evidence,
}: {
  setup: VisualAnalysisSetup;
  evidence: readonly VisualEvidence[];
}) {
  const consentId = useId();
  const [capability, setCapability] = useState<Capability | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<{ message: string; retryable: boolean } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [sent, setSent] = useState<{ photos: number; videos: number; bytes: number } | null>(null);

  const photos = evidence.filter((item) => item.kind === "photo");
  const videos = evidence.filter((item) => item.kind === "video");
  const busy = status === "preparing" || status === "sending";

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/ai/status", { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: { vision?: Capability } | null) => {
        if (cancelled) return;
        setCapability(
          payload?.vision ?? {
            available: false,
            model: "",
            reason: "The analysis service could not be reached, so it is not being offered.",
          },
        );
      })
      .catch(() => {
        if (cancelled) return;
        setCapability({
          available: false,
          model: "",
          reason: "The analysis service could not be reached, so it is not being offered.",
        });
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function submit() {
    if (photos.length === 0 || busy) return;

    setError(null);
    setResult(null);
    setStatus("preparing");

    let prepared: { label: string; dataUrl: string; bytes: number }[];
    try {
      prepared = await Promise.all(
        photos.map(async (item) => {
          const image = await prepareImage(item.file);
          return { label: item.label, dataUrl: image.dataUrl, bytes: image.bytes };
        }),
      );
    } catch (prepareError) {
      setStatus("error");
      setError({
        message:
          prepareError instanceof Error
            ? prepareError.message
            : "The photographs could not be prepared for upload.",
        retryable: false,
      });
      return;
    }

    setStatus("sending");

    try {
      const response = await fetch("/api/ai/visual-analysis", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          setup,
          images: prepared.map((image) => ({ label: image.label, dataUrl: image.dataUrl })),
          videoCount: videos.length,
        }),
      });

      const payload = (await response.json().catch(() => null)) as
        | (Result & { message?: string; error?: string; retryable?: boolean })
        | null;

      if (!response.ok || payload === null || !("sections" in payload)) {
        setStatus("error");
        setError({
          message:
            payload?.message ??
            `The analysis failed (HTTP ${response.status}). Nothing was displayed rather than a guess.`,
          retryable: payload?.retryable ?? response.status >= 500,
        });
        return;
      }

      setResult({
        sections: payload.sections,
        missing: payload.missing ?? [],
        unstructured: payload.unstructured ?? "",
        model: payload.model,
        imagesAnalysed: payload.imagesAnalysed,
        videoCount: payload.videoCount ?? videos.length,
        usage: payload.usage,
      });
      setSent({
        photos: prepared.length,
        videos: videos.length,
        bytes: prepared.reduce((sum, image) => sum + image.bytes, 0),
      });
      // Consent is per submission: the next analysis needs a fresh tick.
      setConsent(false);
      setStatus("done");
    } catch {
      setStatus("error");
      setError({
        message: "The browser could not reach the analysis service. Check the connection and try again.",
        retryable: true,
      });
    }
  }

  const unavailable = capability !== null && !capability.available;
  const canSubmit = capability?.available === true && photos.length > 0 && consent && !busy;

  return (
    <section
      aria-labelledby="visual-analysis-heading"
      className="flex flex-col gap-3 rounded-xl border border-line bg-panel px-4 py-3.5"
    >
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3
            id="visual-analysis-heading"
            className="flex items-center gap-2 text-sm font-semibold text-ink"
          >
            <Camera aria-hidden="true" className="size-4 text-accent-strong" />
            AI visual analysis
          </h3>
          <p className="mt-1 text-xs leading-5 text-ink-soft">
            The photographs you captured are sent to a vision model for an interpretation of what is
            visible. Nothing is sent until you tick the consent box below.
          </p>
        </div>
        <Badge tone="teal">Theoretical · AI interpretation</Badge>
      </header>

      {unavailable && (
        <div className="rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-3">
          <p className="text-xs font-semibold text-warn-ink">Analysis is not available</p>
          <p className="mt-1 text-xs leading-5 text-ink-soft">
            {capability?.reason}
          </p>
        </div>
      )}

      <dl className="grid gap-x-4 gap-y-1.5 text-xs sm:grid-cols-2">
        <div className="flex items-baseline gap-1.5">
          <dt className="text-ink-muted">Photographs to send:</dt>
          <dd className="font-medium text-ink">{photos.length}</dd>
        </div>
        <div className="flex items-baseline gap-1.5">
          <dt className="text-ink-muted">Recordings (not analysed):</dt>
          <dd className="font-medium text-ink">{videos.length}</dd>
        </div>
        {capability?.model && (
          <div className="flex items-baseline gap-1.5">
            <dt className="text-ink-muted">Model:</dt>
            <dd className="font-mono text-[11px] text-ink">{capability.model}</dd>
          </div>
        )}
      </dl>

      {videos.length > 0 && (
        <p className="flex items-start gap-2 text-[11px] leading-5 text-ink-muted">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          <span>
            Video analysis is not implemented.{" "}
            {videos.length === 1
              ? "The recording is"
              : `The ${videos.length} recordings are`}{" "}
            kept in this browser and never sent; the model is told a recording exists so it will not
            claim to have watched one.
          </span>
        </p>
      )}

      <label
        htmlFor={consentId}
        className="flex items-start gap-2.5 rounded-xl border border-line bg-surface-2 px-3.5 py-3 text-xs leading-5 text-ink"
      >
        <input
          id={consentId}
          type="checkbox"
          checked={consent}
          onChange={(event) => setConsent(event.target.checked)}
          disabled={busy || unavailable || photos.length === 0}
          className="mt-0.5 accent-[var(--lr-blue)]"
        />
        <span>
          I consent to sending the {photos.length || "selected"} photograph
          {photos.length === 1 ? "" : "s"} above, together with the experiment, component, instrument
          and problem details I entered, to <strong className="font-semibold">{VISION_PROVIDER_NAME}</strong>{" "}
          (<span className="font-mono text-[11px]">{PROVIDER_HOST}</span>) for AI analysis. This
          analysis is an interpretation, not a measurement, and my files stay in this browser unless
          I tick this box and submit.
        </span>
      </label>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          disabled={!canSubmit}
          onClick={() => void submit()}
        >
          {busy ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
          ) : (
            <Send aria-hidden="true" className="size-4" />
          )}
          {busy
            ? status === "preparing"
              ? "Preparing photographs…"
              : "Analysing…"
            : result
              ? "Analyse again"
              : "Submit for analysis"}
        </Button>

        {status === "error" && error?.retryable && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={busy || !consent}
            onClick={() => void submit()}
          >
            <RefreshCw aria-hidden="true" className="size-3.5" />
            Retry
          </Button>
        )}

        {status === "done" && sent && (
          <p className="text-[11px] text-ink-muted">
            Sent {sent.photos} photograph{sent.photos === 1 ? "" : "s"} ·{" "}
            {formatKilobytes(sent.bytes)} uploaded after resizing
          </p>
        )}
      </div>

      {busy && (
        <p role="status" className="flex items-center gap-2 text-xs text-ink-soft">
          <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          {status === "preparing"
            ? "Resizing the photographs in this browser before upload."
            : `Waiting for the model. A single photograph usually takes 15–40 seconds; several can take longer.`}
        </p>
      )}

      {status === "error" && error && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs leading-5 text-ink-soft"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warn-ink" />
          <span>{error.message}</span>
        </p>
      )}

      {result && (
        <div className="flex flex-col gap-3 border-t border-line pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-2 text-xs font-semibold text-ink">
              <ShieldCheck aria-hidden="true" className="size-4 text-accent-strong" />
              Interpretation from {result.imagesAnalysed} photograph
              {result.imagesAnalysed === 1 ? "" : "s"}
            </p>
            <Badge tone="warn">Not a measurement</Badge>
          </div>

          <p className="rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-2.5 text-[11px] leading-5 text-ink-soft">
            {VISION_DISCLOSURE}
          </p>

          {result.unstructured.length > 0 ? (
            <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
              <p className="text-xs font-semibold text-ink">Model response</p>
              <p className="mt-1 text-[11px] leading-5 text-ink-muted">
                The model did not use the expected seven headings, so its answer is shown as written
                rather than filed into sections it did not use.
              </p>
              <p className="mt-2 whitespace-pre-wrap text-xs leading-6 text-ink">
                {plainText(result.unstructured)}
              </p>
            </div>
          ) : (
            <ol className="flex flex-col gap-2">
              {VISION_SECTIONS.map((section, index) => {
                const body = result.sections[section.id] ?? "";
                const missing = body.length === 0;
                return (
                  <li
                    key={section.id}
                    className={cn(
                      "rounded-xl border px-3.5 py-3",
                      missing ? "border-dashed border-line-strong bg-surface-2" : "border-line bg-surface-2",
                    )}
                  >
                    <p className="flex items-baseline gap-2 text-xs font-semibold text-ink">
                      <span className="font-mono text-[10px] text-ink-muted">{index + 1}</span>
                      {section.label}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{section.blurb}</p>
                    <p
                      className={cn(
                        "mt-2 whitespace-pre-wrap text-xs leading-6",
                        missing ? "italic text-ink-muted" : "text-ink",
                      )}
                    >
                      {missing ? "The model did not report this section." : plainText(body)}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}

          <p className="text-[11px] leading-5 text-ink-muted">
            Model <span className="font-mono">{result.model}</span> ·{" "}
            {result.usage.inputTokens ?? "?"} input / {result.usage.outputTokens ?? "?"} output tokens ·
            charged {credits(result.usage.cost)}
            {result.videoCount > 0
              ? ` · ${result.videoCount} recording${result.videoCount === 1 ? "" : "s"} not analysed`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
