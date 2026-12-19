"use client";

import { useEffect, useId, useRef, useState } from "react";
import { AlertCircle, Camera, Info, Loader2, RefreshCw, Send, ShieldCheck, Sparkles, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatKilobytes, prepareImage } from "@/lib/ai/media";
import {
  VISION_DISCLOSURE,
  MAX_IMAGES,
  VISION_PROVIDER_NAME,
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
 *   how large the prepared copies are, and whether original recordings are sent.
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

type DemoStage = "idle" | "analysing" | "done";

const DEMO_SECTIONS = {
  components: "[visible] NE555 timer, RA, RB, timing capacitor, LED and breadboard rails.",
  connections: "The red supply wire reaches the rail, but the LED return wire appears loose at the breadboard row.",
  issues: "Illustrative issue: the LED return is placed one row away from the intended node. This is demonstration data, not a claim about a real circuit.",
  checks: "Switch off and isolate power. Confirm the LED return wire and continuity of the intended breadboard row with an instructor or meter.",
  steps: "1. Disconnect the supply. 2. Compare the wire endpoints with the circuit diagram. 3. Correct the return connection. 4. Recheck polarity and resistor placement before supervised power-up.",
} as const;

const DEMO_PROGRESS = [
  "Preparing the demonstration circuit",
  "Identifying illustrative components",
  "Comparing visible wire endpoints",
  "Building safe inspection checks",
];

function DemoCircuitIllustration() {
  return (
    <svg viewBox="0 0 520 220" role="img" aria-label="Demonstration breadboard circuit illustration" className="h-auto w-full rounded-xl bg-[#0b111c] p-3">
      <rect x="58" y="45" width="404" height="130" rx="12" fill="#172337" stroke="#5b6f8d" />
      <path d="M82 70H438M82 150H438" stroke="#ef767a" strokeWidth="4" opacity=".8" />
      <path d="M100 92H420M100 126H420" stroke="#6b7f9e" strokeWidth="2" strokeDasharray="4 5" />
      <rect x="224" y="82" width="72" height="52" rx="6" fill="#263b5b" stroke="#9cc7ff" />
      <text x="260" y="113" textAnchor="middle" fill="#dbeafe" fontSize="13">NE555</text>
      <path d="M125 70V92H224M296 92H365V70M296 126H392V150M224 126H166V150" fill="none" stroke="#50d4c2" strokeWidth="4" />
      <path d="M365 70V50M392 150V184" stroke="#f4c95d" strokeWidth="4" />
      <circle cx="392" cy="184" r="10" fill="#ef767a" stroke="#ffd4d4" strokeWidth="2" />
      <text x="390" y="211" textAnchor="middle" fill="#fca5a5" fontSize="11">loose return</text>
      <text x="95" y="35" fill="#dbeafe" fontSize="12">DEMONSTRATION DATA</text>
    </svg>
  );
}

function DemoResults() {
  const sections = [
    ["A. Detected Components", DEMO_SECTIONS.components],
    ["B. Visible Connections", DEMO_SECTIONS.connections],
    ["C. Possible Issues", DEMO_SECTIONS.issues],
    ["D. Recommended Checks", DEMO_SECTIONS.checks],
    ["E. Step-by-Step Troubleshooting", DEMO_SECTIONS.steps],
  ] as const;

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {sections.map(([title, body], index) => (
        <section key={title} className={cn("rounded-xl border border-teal/25 bg-teal-soft px-3.5 py-3", index === 4 && "sm:col-span-2")}>
          <h4 className="text-xs font-semibold text-ink">{title}</h4>
          <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-ink-soft">{body}</p>
        </section>
      ))}
    </div>
  );
}

const RESULT_GROUPS = [
  { title: "A. Detected Components", id: "components" as VisionSectionId, blurb: "What the model could identify in the submitted views." },
  { title: "B. Visible Connections", id: "observed" as VisionSectionId, blurb: "Visible symptoms and connection evidence; visual adjacency is not electrical proof." },
  { title: "C. Possible Issues", id: "fault" as VisionSectionId, blurb: "Potential issues and the evidence that may support them." },
  { title: "D. Recommended Checks", id: "corrective" as VisionSectionId, blurb: "Safe inspection and corrective suggestions." },
  { title: "E. Step-by-Step Troubleshooting", id: "verification" as VisionSectionId, blurb: "Ordered checks to confirm or rule out a possible fault." },
] as const;

type PreparedFrame = { label: string; file: File; timestamp: number };

async function extractVideoFrames(file: File, limit: number): Promise<PreparedFrame[]> {
  if (typeof document === "undefined" || limit <= 0) return [];
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "metadata";
  video.muted = true;
  video.src = url;

  try {
    await new Promise<void>((resolve, reject) => {
      video.onloadedmetadata = () => resolve();
      video.onerror = () => reject(new Error("The video metadata could not be read."));
    });
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    if (duration <= 0) return [];
    const times = Array.from({ length: Math.min(limit, 3) }, (_, index) =>
      duration * ((index + 1) / (Math.min(limit, 3) + 1)),
    );
    const frames: PreparedFrame[] = [];
    for (const timestamp of times) {
      video.currentTime = timestamp;
      await new Promise<void>((resolve, reject) => {
        video.onseeked = () => resolve();
        video.onerror = () => reject(new Error("The video frame could not be read."));
      });
      const canvas = document.createElement("canvas");
      canvas.width = Math.min(video.videoWidth || 1280, 1280);
      canvas.height = Math.max(1, Math.round(canvas.width * (video.videoHeight / Math.max(1, video.videoWidth))));
      const context = canvas.getContext("2d");
      if (!context) continue;
      context.drawImage(video, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.86));
      if (!blob) continue;
      frames.push({
        label: `Video frame at ${timestamp.toFixed(1)} s`,
        file: new File([blob], `video-frame-${Math.round(timestamp * 10)}.jpg`, { type: "image/jpeg" }),
        timestamp,
      });
    }
    return frames;
  } finally {
    URL.revokeObjectURL(url);
  }
}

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
  const [sent, setSent] = useState<{ photos: number; frames: number; videos: number; bytes: number } | null>(null);
  const [demoStage, setDemoStage] = useState(0);
  const [demoStatus, setDemoStatus] = useState<DemoStage>("idle");
  const [followUp, setFollowUp] = useState("");
  const [followUpAnswer, setFollowUpAnswer] = useState<string | null>(null);
  const [followUpBusy, setFollowUpBusy] = useState(false);
  const [analysedFrameLabels, setAnalysedFrameLabels] = useState<string[]>([]);
  const demoTimerRef = useRef<number | null>(null);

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
      if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
    };
  }, []);

  function startDemo() {
    if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
    setDemoStage(0);
    setDemoStatus("analysing");
    demoTimerRef.current = window.setInterval(() => {
      setDemoStage((stage) => {
        if (stage >= DEMO_PROGRESS.length - 1) {
          if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
          setDemoStatus("done");
          return DEMO_PROGRESS.length - 1;
        }
        return stage + 1;
      });
    }, 650);
  }

  function resetDemo() {
    if (demoTimerRef.current !== null) window.clearInterval(demoTimerRef.current);
    setDemoStage(0);
    setDemoStatus("idle");
  }

  async function submit() {
    if ((photos.length === 0 && videos.length === 0) || busy) return;

    setError(null);
    setResult(null);
    setStatus("preparing");

    let prepared: { label: string; dataUrl: string; bytes: number }[];
    let analysedVideoFrames: PreparedFrame[] = [];
    try {
      const availableSlots = Math.max(0, MAX_IMAGES - photos.length);
      analysedVideoFrames = (await Promise.all(
        videos.slice(0, availableSlots).map((item) => extractVideoFrames(item.file, Math.max(1, Math.floor(availableSlots / Math.max(1, videos.length))))),
      )).flat().slice(0, availableSlots);
      const imageFiles = [
        ...photos.map((item) => ({ label: item.label, file: item.file })),
        ...analysedVideoFrames.map((frame) => ({ label: frame.label, file: frame.file })),
      ].slice(0, MAX_IMAGES);
      if (imageFiles.length === 0) {
        throw new Error("No representative frame could be extracted from the video. Try another supported recording or add a circuit photograph.");
      }
      prepared = await Promise.all(
        imageFiles.map(async (item) => {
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
        photos: photos.length,
        frames: analysedVideoFrames.length,
        videos: videos.length,
        bytes: prepared.reduce((sum, image) => sum + image.bytes, 0),
      });
      setAnalysedFrameLabels(analysedVideoFrames.map((frame) => frame.label));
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

  async function askFollowUp() {
    const question = followUp.trim();
    if (!question || followUpBusy) return;
    setFollowUpBusy(true);
    setFollowUpAnswer(null);
    if (demoStatus === "done") {
      setFollowUpAnswer("DEMONSTRATION DATA: This sample indicates a possible loose return wire. Switch off and isolate the circuit, then verify the row continuity before changing any connection.");
      setFollowUpBusy(false);
      return;
    }
    try {
      const response = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: [
            { role: "user", content: `Visual setup result: ${result ? JSON.stringify(result.sections) : "No result"}\nQuestion: ${question}` },
          ],
        }),
      });
      const payload = (await response.json().catch(() => null)) as { text?: string; message?: string } | null;
      setFollowUpAnswer(response.ok && payload?.text ? payload.text : payload?.message ?? "The configured AI provider could not answer this follow-up.");
    } catch {
      setFollowUpAnswer("The follow-up service could not be reached. The visual result above remains an interpretation, not a measurement.");
    } finally {
      setFollowUpBusy(false);
    }
  }

  const unavailable = capability !== null && !capability.available;
  const hasEvidence = photos.length > 0 || videos.length > 0;
  const canSubmit = capability?.available === true && hasEvidence && consent && !busy;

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
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal">Theoretical · AI interpretation</Badge>
          <Button type="button" variant="secondary" size="sm" onClick={startDemo} disabled={demoStatus === "analysing"}>
            <Sparkles aria-hidden="true" className="size-3.5" />
            {demoStatus === "analysing"
              ? "Analysing demo…"
              : demoStatus === "done"
                ? "Analyse Demo Again"
                : "Analyse Demo"}
          </Button>
          {demoStatus !== "idle" && (
            <Button type="button" variant="ghost" size="sm" onClick={resetDemo} aria-label="Reset demonstration">
              <X aria-hidden="true" className="size-3.5" />
            </Button>
          )}
        </div>
      </header>

      {(demoStatus !== "idle" || demoStage > 0) && (
        <section aria-labelledby="demo-analysis-heading" className="flex flex-col gap-3 rounded-xl border border-accent/35 bg-accent-soft/40 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 id="demo-analysis-heading" className="flex items-center gap-2 text-sm font-semibold text-ink">
              <Sparkles aria-hidden="true" className="size-4 text-accent-strong" />
              Visual AI Troubleshooter demo
            </h4>
            <Badge tone="warn">DEMONSTRATION DATA</Badge>
          </div>
          <DemoCircuitIllustration />
          {demoStatus === "analysing" && (
            <div role="status" className="flex flex-col gap-2">
              <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-accent-solid transition-[width] duration-500" style={{ width: `${((demoStage + 1) / DEMO_PROGRESS.length) * 100}%` }} />
              </div>
              <p className="text-xs text-ink-soft">{DEMO_PROGRESS[demoStage]}</p>
            </div>
          )}
          {demoStatus === "done" && (
            <>
              <p className="text-[11px] leading-5 text-warn-ink">This sample is illustrative only. It was generated locally and did not use your file, an API key, the internet, or an AI provider.</p>
              <DemoResults />
            </>
          )}
        </section>
      )}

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
          <dt className="text-ink-muted">Video recordings:</dt>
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
            Representative video frames are sampled locally when image capacity remains. The
            original recording is never uploaded; analysed frame timestamps are shown below.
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
          disabled={busy}
          className="mt-0.5 accent-[var(--lr-blue)]"
        />
        <span>
          I consent to sending the selected photograph{photos.length === 1 ? "" : "s"}
          {videos.length > 0 ? " and representative frames from the selected video recording" : ""} above,
          together with the experiment, component, instrument and problem details I entered, to <strong className="font-semibold">{VISION_PROVIDER_NAME}</strong>{" "}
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
            Sent {sent.photos} photograph{sent.photos === 1 ? "" : "s"}
            {sent.frames > 0 ? ` and ${sent.frames} locally sampled video frame${sent.frames === 1 ? "" : "s"}` : ""} ·{" "}
            {formatKilobytes(sent.bytes)} uploaded after resizing
          </p>
        )}
      </div>

      {!busy && !canSubmit && (
        <p className="text-[11px] leading-5 text-ink-muted">
          {!hasEvidence
            ? "Attach a circuit photograph or supported video before submitting."
            : unavailable
              ? "The analysis service is unavailable, so submission is disabled. Your setup and evidence remain in this browser."
              : !consent
                ? "Tick the confirmation above to enable submission."
                : "Complete the required evidence and setup checks before submitting."}
        </p>
      )}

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
              Interpretation from {result.imagesAnalysed} submitted image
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
            <div className="grid gap-2 sm:grid-cols-2">
              {RESULT_GROUPS.map((group, index) => {
                const body = result.sections[group.id] ?? "";
                const missing = body.length === 0;
                return (
                  <section
                    key={group.id}
                    className={cn(
                      "rounded-xl border px-3.5 py-3",
                      index === RESULT_GROUPS.length - 1 && "sm:col-span-2",
                      missing ? "border-dashed border-line-strong bg-surface-2" : "border-line bg-surface-2",
                    )}
                  >
                    <p className="flex items-baseline gap-2 text-xs font-semibold text-ink">
                      <span className="font-mono text-[10px] text-ink-muted">{index + 1}</span>
                      {group.title}
                    </p>
                    <p className="mt-0.5 text-[11px] leading-5 text-ink-muted">{group.blurb}</p>
                    <p
                      className={cn(
                        "mt-2 whitespace-pre-wrap text-xs leading-6",
                        missing ? "italic text-ink-muted" : "text-ink",
                      )}
                    >
                      {missing ? "The model did not report this section." : plainText(body)}
                    </p>
                  </section>
                );
              })}
            </div>
          )}

          {!result.unstructured && result.sections.measurements && (
            <section className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
              <h4 className="text-xs font-semibold text-ink">Expected measurements</h4>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-ink-soft">{plainText(result.sections.measurements)}</p>
            </section>
          )}

          {!result.unstructured && result.sections.safety && (
            <section className="rounded-xl border border-warn/35 bg-warn-soft px-3.5 py-3">
              <h4 className="text-xs font-semibold text-warn-ink">Safety warnings</h4>
              <p className="mt-1 whitespace-pre-wrap text-xs leading-6 text-ink-soft">{plainText(result.sections.safety)}</p>
            </section>
          )}

          {analysedFrameLabels.length > 0 && (
            <p className="text-[11px] leading-5 text-ink-muted">
              Video frames analysed: {analysedFrameLabels.join(", ")}. Only representative frames were sent; the original video was not uploaded.
            </p>
          )}

          <form
            className="flex flex-col gap-2 border-t border-line pt-3"
            onSubmit={(event) => { event.preventDefault(); void askFollowUp(); }}
          >
            <label htmlFor={`${consentId}-follow-up`} className="text-xs font-semibold text-ink">Ask a follow-up about this setup</label>
            <div className="flex gap-2">
              <input id={`${consentId}-follow-up`} value={followUp} onChange={(event) => setFollowUp(event.target.value)} placeholder="What should I inspect next?" className="min-w-0 flex-1 rounded-xl border border-field-line bg-panel px-3 py-2 text-xs text-ink outline-none focus:border-accent" />
              <Button type="submit" size="sm" disabled={!followUp.trim() || followUpBusy}>{followUpBusy ? "Asking…" : "Ask"}</Button>
            </div>
            {followUpAnswer && <p className="whitespace-pre-wrap rounded-xl border border-line bg-surface-2 px-3 py-2 text-xs leading-5 text-ink-soft">{followUpAnswer}</p>}
          </form>

          <p className="text-[11px] leading-5 text-ink-muted">
            Model <span className="font-mono">{result.model}</span> ·{" "}
            {result.usage.inputTokens ?? "?"} input / {result.usage.outputTokens ?? "?"} output tokens ·
            charged {credits(result.usage.cost)}
            {result.videoCount > 0
              ? ` · ${result.videoCount} recording${result.videoCount === 1 ? "" : "s"} sampled locally; original video not uploaded`
              : ""}
          </p>
        </div>
      )}
    </section>
  );
}
