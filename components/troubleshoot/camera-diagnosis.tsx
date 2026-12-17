"use client";

import { useEffect, useId, useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleStop,
  Info,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
  Upload,
  Video,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { VisualAnalysisPanel } from "@/components/troubleshoot/visual-analysis-panel";
import { EXPERIMENTS, type Experiment } from "@/lib/experiments";
import { cn } from "@/lib/utils";

const SETUP_STEPS = [
  "Experiment",
  "Components",
  "Wire mapping",
  "Instruments",
  "Physical layout",
  "Review & safety",
] as const;

const WIRE_ROLES = [
  { id: "positive", label: "Positive supply (+)" },
  { id: "negative", label: "Negative supply (−)" },
  { id: "ground", label: "Ground / reference" },
  { id: "input", label: "Input signal" },
  { id: "output", label: "Output signal" },
  { id: "other", label: "Other connection" },
] as const;

const WIRE_COLOURS = [
  "Unknown / not confirmed",
  "Not applicable",
  "Red",
  "Black",
  "Blue",
  "Green",
  "Yellow",
  "White",
  "Orange",
  "Purple",
  "Custom colour",
] as const;

const INSTRUMENTS = [
  "Digital multimeter",
  "Analog multimeter",
  "CRO",
  "Digital oscilloscope",
  "Function generator",
  "DC power supply",
  "Other instrument",
] as const;

const LAYOUTS = [
  "Breadboard",
  "General-purpose PCB",
  "Trainer kit",
  "Soldered circuit board",
  "Other setup",
  "Not sure",
] as const;

const MEDIA_LABELS = [
  "Circuit overview",
  "Suspected fault close-up",
  "Component markings",
  "Instrument readings",
  "Oscilloscope waveform",
  "Other view",
] as const;

const MAX_MEDIA_ITEMS = 6;
const MAX_PHOTO_BYTES = 12 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;
const MAX_RECORDING_SECONDS = 30;

type ComponentEntry = {
  id: string;
  name: string;
  catalogueSpecification?: string;
  modelOrValue: string;
  confirmed: boolean;
};

type WireMapping = {
  colour: string;
  customColour: string;
};

type EvidenceItem = {
  id: string;
  kind: "photo" | "video";
  source: "camera" | "upload";
  file: File;
  url: string;
  label: string;
  durationSeconds?: number;
};

type CaptureMode = "photo" | "video" | "upload";
type PermissionState = "idle" | "granted" | "denied" | "unavailable" | "error";

const EMPTY_WIRE_MAP: Record<string, WireMapping> = Object.fromEntries(
  WIRE_ROLES.map(({ id }) => [id, { colour: "", customColour: "" }]),
);

function makeId(): string {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
}

function formatBytes(bytes: number): string {
  return bytes >= 1024 * 1024
    ? `${(bytes / (1024 * 1024)).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

function experimentComponents(experiment: Experiment | undefined): ComponentEntry[] {
  return (experiment?.apparatus ?? []).map((item, index) => ({
    id: `${experiment?.slug ?? "custom"}-${index}`,
    name: item.name,
    catalogueSpecification: item.specification,
    modelOrValue: "",
    confirmed: false,
  }));
}

export function CameraDiagnosis() {
  const [setupStep, setSetupStep] = useState(0);
  const [captureReady, setCaptureReady] = useState(false);
  const [experimentSlug, setExperimentSlug] = useState("");
  const [customSelected, setCustomSelected] = useState(false);
  const [customExperiment, setCustomExperiment] = useState("");
  const [components, setComponents] = useState<ComponentEntry[]>([]);
  const [newComponent, setNewComponent] = useState("");
  const [wireMap, setWireMap] = useState<Record<string, WireMapping>>(EMPTY_WIRE_MAP);
  const [selectedInstruments, setSelectedInstruments] = useState<string[]>([]);
  const [instrumentNotes, setInstrumentNotes] = useState("");
  const [scopeInputChannel, setScopeInputChannel] = useState("");
  const [scopeOutputChannel, setScopeOutputChannel] = useState("");
  const [layout, setLayout] = useState("");
  const [layoutNotes, setLayoutNotes] = useState("");
  const [layoutConfirmed, setLayoutConfirmed] = useState(false);
  const [connectionNarration, setConnectionNarration] = useState("");
  const [symptom, setSymptom] = useState("");
  const [safetyAcknowledged, setSafetyAcknowledged] = useState(false);

  const [captureMode, setCaptureMode] = useState<CaptureMode>("photo");
  const [permission, setPermission] = useState<PermissionState>("idle");
  const [permissionMessage, setPermissionMessage] = useState(
    "Camera access starts only after you choose a capture action.",
  );
  const [captureError, setCaptureError] = useState<string | null>(null);
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState("");
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [recording, setRecording] = useState(false);
  const [recordingStartedAt, setRecordingStartedAt] = useState<number | null>(null);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [dropActive, setDropActive] = useState(false);

  const experimentSelectId = useId();
  const customExperimentId = useId();
  const componentNameId = useId();
  const photoUploadId = useId();
  const videoUploadId = useId();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const recordingStartedAtRef = useRef<number | null>(null);
  const evidenceRef = useRef<EvidenceItem[]>([]);

  const selectedExperiment = EXPERIMENTS.find(
    (experiment) => experiment.slug === experimentSlug,
  );
  const experimentName = selectedExperiment?.title || customExperiment.trim();

  useEffect(() => {
    evidenceRef.current = evidence;
  }, [evidence]);

  useEffect(() => {
    if (!stream || !videoRef.current) return;
    videoRef.current.srcObject = stream;
    void videoRef.current.play().catch(() => {
      setCaptureError("The camera opened, but the live preview could not start in this browser.");
    });
  }, [stream]);

  useEffect(() => {
    if (!recording || recordingStartedAt === null) return;

    timerRef.current = window.setInterval(() => {
      const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);
      setRecordingSeconds(Math.min(elapsed, MAX_RECORDING_SECONDS));
      if (elapsed >= MAX_RECORDING_SECONDS) recorderRef.current?.stop();
    }, 250);

    return () => {
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      timerRef.current = null;
    };
  }, [recording, recordingStartedAt]);

  useEffect(
    () => () => {
      if (recorderRef.current && recorderRef.current.state !== "inactive") {
        recorderRef.current.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
      evidenceRef.current.forEach((item) => URL.revokeObjectURL(item.url));
    },
    [],
  );

  function chooseExperiment(slug: string) {
    setExperimentSlug(slug);
    setCustomSelected(false);
    setCustomExperiment("");
    setComponents(experimentComponents(EXPERIMENTS.find((item) => item.slug === slug)));
    setWireMap({ ...EMPTY_WIRE_MAP });
    setSelectedInstruments([]);
    setInstrumentNotes("");
    setScopeInputChannel("");
    setScopeOutputChannel("");
    setLayout("");
    setLayoutNotes("");
    setLayoutConfirmed(false);
    setConnectionNarration("");
    setSafetyAcknowledged(false);
  }

  function chooseCustomExperiment() {
    setExperimentSlug("");
    setCustomSelected(true);
    setCustomExperiment("");
    setComponents([]);
    setWireMap({ ...EMPTY_WIRE_MAP });
    setSelectedInstruments([]);
    setInstrumentNotes("");
    setScopeInputChannel("");
    setScopeOutputChannel("");
    setLayout("");
    setLayoutNotes("");
    setLayoutConfirmed(false);
    setConnectionNarration("");
    setSafetyAcknowledged(false);
  }

  function addComponent() {
    const name = newComponent.trim();
    if (!name) return;
    setComponents((items) => [
      ...items,
      { id: makeId(), name, modelOrValue: "", confirmed: true },
    ]);
    setNewComponent("");
  }

  function updateComponent(id: string, patch: Partial<ComponentEntry>) {
    setComponents((items) =>
      items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  }

  function updateWireMapping(role: string, patch: Partial<WireMapping>) {
    setWireMap((current) => ({
      ...current,
      [role]: { ...current[role], ...patch },
    }));
  }

  function toggleInstrument(instrument: string) {
    setSelectedInstruments((current) =>
      current.includes(instrument)
        ? current.filter((entry) => entry !== instrument)
        : [...current, instrument],
    );
  }

  function canAdvance(): boolean {
    if (setupStep === 0) return Boolean(experimentSlug || (customSelected && customExperiment.trim()));
    if (setupStep === 1) return components.some((component) => component.confirmed);
    if (setupStep === 4) return Boolean(layout) && layoutConfirmed;
    if (setupStep === 5) {
      return connectionNarration.trim().length > 0 && safetyAcknowledged;
    }
    return true;
  }

  function advanceSetup() {
    if (!canAdvance()) return;
    if (setupStep < SETUP_STEPS.length - 1) {
      setSetupStep((step) => step + 1);
      return;
    }
    setCaptureReady(true);
  }

  function editSetup() {
    setCaptureReady(false);
    setSetupStep(0);
    setSafetyAcknowledged(false);
  }

  function stopCamera() {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setStream(null);
    setCameraDevices([]);
    setSelectedDeviceId("");
    setRecording(false);
    setRecordingStartedAt(null);
    recordingStartedAtRef.current = null;
  }

  async function startCamera(deviceId?: string): Promise<MediaStream | null> {
    setCaptureError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermission("unavailable");
      setPermissionMessage("This browser does not support camera access. You can still upload a photo or video.");
      return null;
    }

    stopCamera();
    try {
      const nextStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } },
      });
      streamRef.current = nextStream;
      setStream(nextStream);
      setPermission("granted");
      setPermissionMessage("Camera permission granted for this diagnosis session.");

      try {
        const devices = await navigator.mediaDevices.enumerateDevices();
        const videoDevices = devices.filter((device) => device.kind === "videoinput");
        setCameraDevices(videoDevices);
        const activeDeviceId =
          deviceId ??
          nextStream.getVideoTracks()[0]?.getSettings().deviceId ??
          videoDevices[0]?.deviceId ??
          "";
        setSelectedDeviceId(activeDeviceId);
      } catch {
        setCaptureError("The camera is active, but this browser did not allow its device list to be read.");
      }

      return nextStream;
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      if (name === "NotAllowedError" || name === "SecurityError") {
        setPermission("denied");
        setPermissionMessage("Camera permission was denied. Allow it in browser settings or use file upload.");
      } else if (name === "NotFoundError" || name === "DevicesNotFoundError") {
        setPermission("unavailable");
        setPermissionMessage("No camera was found. You can still upload a photo or video.");
      } else {
        setPermission("error");
        setPermissionMessage("Camera access failed. Check that the device is available, then try again or upload a file.");
      }
      return null;
    }
  }

  function addEvidence(
    file: File,
    kind: EvidenceItem["kind"],
    durationSeconds?: number,
    source: EvidenceItem["source"] = "upload",
  ) {
    const limit = kind === "photo" ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES;
    if (file.size > limit) {
      setCaptureError(
        `${kind === "photo" ? "Photo" : "Video"} is ${formatBytes(file.size)}; the limit is ${formatBytes(limit)}.`,
      );
      return false;
    }
    if (evidenceRef.current.length >= MAX_MEDIA_ITEMS) {
      setCaptureError(`A diagnosis session can hold up to ${MAX_MEDIA_ITEMS} media items.`);
      return false;
    }

    const item: EvidenceItem = {
      id: makeId(),
      kind,
      source,
      file,
      url: URL.createObjectURL(file),
      label: kind === "photo" ? MEDIA_LABELS[0] : "Circuit walkthrough",
      durationSeconds,
    };
    const nextEvidence = [...evidenceRef.current, item];
    evidenceRef.current = nextEvidence;
    setEvidence(nextEvidence);
    setCaptureError(null);
    return true;
  }

  function capturePhoto() {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
      setCaptureError("Wait for the live preview to appear before taking a photo.");
      return;
    }

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      setCaptureError("This browser could not prepare a photo from the live preview.");
      return;
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      if (!blob) {
        setCaptureError("The photo could not be captured. Try again or upload an image.");
        return;
      }
      const file = new File([blob], `circuit-photo-${Date.now()}.jpg`, {
        type: "image/jpeg",
        lastModified: Date.now(),
      });
      addEvidence(file, "photo", undefined, "camera");
    }, "image/jpeg", 0.9);
  }

  async function startRecording() {
    if (typeof MediaRecorder === "undefined") {
      setCaptureError("Video recording is not supported by this browser. You can upload an existing video.");
      return;
    }
    const camera = streamRef.current ?? (await startCamera());
    if (!camera) return;

    try {
      const supportedTypes = [
        "video/webm;codecs=vp9",
        "video/webm;codecs=vp8",
        "video/webm",
      ];
      const mimeType = supportedTypes.find((type) => MediaRecorder.isTypeSupported(type));
      const recorder = mimeType
        ? new MediaRecorder(camera, { mimeType })
        : new MediaRecorder(camera);
      chunksRef.current = [];
      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) chunksRef.current.push(event.data);
      };
      recorder.onstop = () => {
        const recordingStartedAt = recordingStartedAtRef.current;
        const elapsed = recordingStartedAt === null
          ? recordingSeconds
          : Math.min(MAX_RECORDING_SECONDS, Math.ceil((Date.now() - recordingStartedAt) / 1000));
        const blob = new Blob(chunksRef.current, {
          type: recorder.mimeType || "video/webm",
        });
        setRecording(false);
        setRecordingStartedAt(null);
        recordingStartedAtRef.current = null;
        setRecordingSeconds(elapsed);
        if (blob.size === 0) {
          setCaptureError("The browser produced an empty recording. Try again or upload a video.");
          return;
        }
        const file = new File([blob], `circuit-video-${Date.now()}.webm`, {
          type: blob.type || "video/webm",
          lastModified: Date.now(),
        });
        addEvidence(file, "video", elapsed, "camera");
      };
      recorder.onerror = () => {
        setRecording(false);
        setRecordingStartedAt(null);
        setCaptureError("Video recording stopped because the browser reported a media error.");
      };
      recorderRef.current = recorder;
      setRecordingSeconds(0);
      const startedAt = Date.now();
      recordingStartedAtRef.current = startedAt;
      setRecordingStartedAt(startedAt);
      recorder.start(500);
      setRecording(true);
      setCaptureError(null);
    } catch {
      setCaptureError("The browser could not start video recording. Try another camera or upload a video.");
    }
  }

  function stopRecording() {
    if (recorderRef.current?.state === "recording") recorderRef.current.stop();
  }

  function removeEvidence(id: string) {
    const removed = evidenceRef.current.find((item) => item.id === id);
    if (removed) URL.revokeObjectURL(removed.url);
    const nextEvidence = evidenceRef.current.filter((item) => item.id !== id);
    evidenceRef.current = nextEvidence;
    setEvidence(nextEvidence);
  }

  function updateEvidenceLabel(id: string, label: string) {
    const nextEvidence = evidenceRef.current.map((item) =>
      item.id === id ? { ...item, label } : item,
    );
    evidenceRef.current = nextEvidence;
    setEvidence(nextEvidence);
  }

  async function handleUpload(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      if (["image/jpeg", "image/png", "image/webp"].includes(file.type.toLowerCase())) {
        addEvidence(file, "photo");
      } else if (["video/mp4", "video/webm"].includes(file.type.toLowerCase())) {
        addEvidence(file, "video");
      } else {
        setCaptureError(`${file.name} is not supported. Use JPEG, PNG or WebP photographs, or MP4/WebM video.`);
      }
    }
  }

  const stepName = SETUP_STEPS[setupStep];

  return (
    <section
      aria-labelledby="camera-diagnosis-heading"
      className="flex flex-col gap-5 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-6"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="teal">Physical circuit inspection</Badge>
            <Badge tone="neutral">Media stays local until you submit</Badge>
          </div>
          <h2
            id="camera-diagnosis-heading"
            className="mt-2 text-lg font-semibold tracking-tight text-ink"
          >
            Photo and video workspace
          </h2>
          <p className="mt-1 text-sm leading-6 text-ink-soft">
            Confirm the actual experiment, bench components, wire roles and instrument
            connections before capturing anything. Nothing leaves this browser until you
            review the setup and give consent on the evidence step.
          </p>
        </div>
        {captureReady && (
          <Button type="button" variant="secondary" size="sm" onClick={editSetup}>
            <RotateCcw aria-hidden="true" className="size-3.5" />
            Edit setup
          </Button>
        )}
      </header>

      {!captureReady ? (
        <div className="flex flex-col gap-4">
          <div>
            <div className="mb-2 flex items-center justify-between gap-3">
              <p className="lr-label">Guided setup · step {setupStep + 1} of {SETUP_STEPS.length}</p>
              <span className="text-xs font-medium text-ink">{stepName}</span>
            </div>
            <div
              role="progressbar"
              aria-label="Guided setup progress"
              aria-valuemin={1}
              aria-valuemax={SETUP_STEPS.length}
              aria-valuenow={setupStep + 1}
              className="h-1.5 overflow-hidden rounded-full bg-surface-3"
            >
              <div
                className="h-full rounded-full bg-accent-solid transition-[width] duration-300 motion-reduce:transition-none"
                style={{ width: `${((setupStep + 1) / SETUP_STEPS.length) * 100}%` }}
              />
            </div>
            <ol className="mt-3 grid grid-cols-3 gap-1.5 sm:grid-cols-6">
              {SETUP_STEPS.map((title, index) => (
                <li key={title}>
                  <button
                    type="button"
                    onClick={() => {
                      if (index <= setupStep) {
                        if (setupStep === SETUP_STEPS.length - 1 && index < setupStep) {
                          setSafetyAcknowledged(false);
                        }
                        setSetupStep(index);
                      }
                    }}
                    disabled={index > setupStep}
                    aria-current={index === setupStep ? "step" : undefined}
                    className={cn(
                      "w-full rounded-lg border px-2 py-1.5 text-left text-[10px] leading-4 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
                      index === setupStep
                        ? "border-accent/50 bg-accent-soft font-medium text-accent-strong"
                        : "border-line bg-surface-2 text-ink-muted hover:border-accent/30",
                    )}
                  >
                    {index + 1}. {title}
                  </button>
                </li>
              ))}
            </ol>
          </div>

          {setupStep === 0 && (
            <div className="grid gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
              <div className="flex flex-col gap-2">
                <label htmlFor={experimentSelectId} className="lr-label">
                  Experiment or circuit
                </label>
                <select
                  id={experimentSelectId}
                  value={experimentSlug || (customSelected ? "custom" : "")}
                  onChange={(event) => {
                    if (event.target.value === "custom") {
                      chooseCustomExperiment();
                      return;
                    }
                    chooseExperiment(event.target.value);
                  }}
                  className="h-11 w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none focus:border-accent"
                >
                  <option value="">Choose from the experiment guide</option>
                  {EXPERIMENTS.map((experiment) => (
                    <option key={experiment.slug} value={experiment.slug}>
                      {experiment.title}
                    </option>
                  ))}
                  <option value="custom">Other / Custom Circuit</option>
                </select>
                {selectedExperiment && (
                  <div className="rounded-xl border border-line bg-surface-2 px-3.5 py-3">
                    <p className="text-sm font-medium text-ink">{selectedExperiment.title}</p>
                    <p className="mt-1 text-xs leading-5 text-ink-soft">{selectedExperiment.summary}</p>
                    <p className="mt-2 text-[11px] leading-5 text-ink-muted">
                      This record is a reference only; confirm what is actually on your bench.
                    </p>
                  </div>
                )}
                {customSelected && (
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor={customExperimentId} className="lr-label">
                      Custom circuit name
                    </label>
                    <input
                      id={customExperimentId}
                      value={customExperiment}
                      onChange={(event) => setCustomExperiment(event.target.value)}
                      placeholder="Name the circuit you are working on"
                      className="h-11 rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none focus:border-accent"
                    />
                  </div>
                )}
              </div>
              <div className="rounded-xl border border-teal/25 bg-teal-soft px-4 py-3.5">
                <h3 className="text-sm font-semibold text-ink">No assumed wiring conventions</h3>
                <p className="mt-1.5 text-xs leading-6 text-ink-soft">
                  Wire colour, component appearance and physical layout vary between benches.
                  Unknown or custom circuits are welcome; the guide will not substitute a
                  different schematic.
                </p>
              </div>
            </div>
          )}

          {setupStep === 1 && (
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Confirm the components actually present</h3>
                <p className="mt-1 text-xs leading-5 text-ink-soft">
                  The catalogue list is only a checklist. Mark present items; leave uncertain markings blank.
                </p>
              </div>
              {components.length === 0 ? (
                <p className="rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm text-ink-soft">
                  No expected apparatus is available for this custom circuit yet. Add the items you can identify.
                </p>
              ) : (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {components.map((component) => (
                    <li key={component.id} className="rounded-xl border border-line bg-surface-2 p-3">
                      <label className="flex items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={component.confirmed}
                          onChange={(event) =>
                            updateComponent(component.id, { confirmed: event.target.checked })
                          }
                          className="mt-1 accent-[var(--lr-blue)]"
                        />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-medium text-ink">{component.name}</span>
                          {component.catalogueSpecification && (
                            <span className="mt-0.5 block text-[11px] leading-5 text-ink-muted">
                              Catalogue note: {component.catalogueSpecification}
                            </span>
                          )}
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${component.name}`}
                          onClick={() =>
                            setComponents((items) => items.filter((item) => item.id !== component.id))
                          }
                          className="rounded-md p-1 text-ink-muted hover:bg-danger-soft hover:text-danger-ink"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </button>
                      </label>
                      {component.confirmed && (
                        <label className="mt-2 block">
                          <span className="sr-only">Confirmed value or model for {component.name}</span>
                          <input
                            value={component.modelOrValue}
                            onChange={(event) =>
                              updateComponent(component.id, { modelOrValue: event.target.value })
                            }
                            placeholder="Value / model if known; otherwise leave blank"
                            className="h-9 w-full rounded-lg border border-field-line bg-panel px-2.5 text-xs text-ink outline-none focus:border-accent"
                          />
                        </label>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              <form
                className="flex flex-wrap gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  addComponent();
                }}
              >
                <label htmlFor={componentNameId} className="sr-only">Add a component</label>
                <input
                  id={componentNameId}
                  value={newComponent}
                  onChange={(event) => setNewComponent(event.target.value)}
                  placeholder="Add an unlisted component or instrument"
                  className="h-10 min-w-0 flex-1 rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none focus:border-accent"
                />
                <Button type="submit" variant="secondary" disabled={!newComponent.trim()}>
                  <Plus aria-hidden="true" className="size-4" />
                  Add item
                </Button>
              </form>
              {!components.some((component) => component.confirmed) && (
                <p className="text-xs text-warn-ink">Confirm at least one component or add a known item to continue.</p>
              )}
            </div>
          )}

          {setupStep === 2 && (
            <div className="flex flex-col gap-3">
              <div>
                <h3 className="text-sm font-semibold text-ink">Map observed wire colours to roles</h3>
                <p className="mt-1 text-xs leading-5 text-ink-soft">
                  No role is preselected. Never identify polarity or ground from colour alone.
                </p>
              </div>
              <div className="overflow-x-auto rounded-xl border border-line">
                <table className="w-full min-w-[36rem] border-collapse text-sm">
                  <thead>
                    <tr className="bg-surface-2 text-left text-[11px] text-ink-muted">
                      <th scope="col" className="px-3 py-2.5 font-medium">Electrical role</th>
                      <th scope="col" className="px-3 py-2.5 font-medium">Student-confirmed colour</th>
                    </tr>
                  </thead>
                  <tbody>
                    {WIRE_ROLES.map((role) => {
                      const mapping = wireMap[role.id];
                      return (
                        <tr key={role.id} className="border-t border-line">
                          <th scope="row" className="px-3 py-2.5 text-left text-xs font-medium text-ink">
                            {role.label}
                          </th>
                          <td className="px-3 py-2.5">
                            <div className="flex flex-wrap gap-2">
                              <select
                                aria-label={`${role.label} wire colour`}
                                value={mapping.colour}
                                onChange={(event) =>
                                  updateWireMapping(role.id, { colour: event.target.value })
                                }
                                className="h-9 min-w-48 rounded-lg border border-field-line bg-panel px-2.5 text-xs text-ink"
                              >
                                <option value="">Not confirmed</option>
                                {WIRE_COLOURS.map((colour) => (
                                  <option key={colour} value={colour}>{colour}</option>
                                ))}
                              </select>
                              {mapping.colour === "Custom colour" && (
                                <input
                                  aria-label={`${role.label} custom colour`}
                                  value={mapping.customColour}
                                  onChange={(event) =>
                                    updateWireMapping(role.id, { customColour: event.target.value })
                                  }
                                  placeholder="Describe the colour"
                                  className="h-9 min-w-36 rounded-lg border border-field-line bg-panel px-2.5 text-xs text-ink"
                                />
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <p className="flex items-start gap-2 text-xs leading-5 text-ink-muted">
                <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
                <span>Unknown and not-applicable values stay explicitly unconfirmed; the mapping is session context, not a verified electrical connection.</span>
              </p>
            </div>
          )}

          {setupStep === 3 && (
            <div className="grid gap-4 lg:grid-cols-2">
              <fieldset className="flex flex-col gap-2">
                <legend className="text-sm font-semibold text-ink">Instruments actually in use</legend>
                <div className="grid gap-2 sm:grid-cols-2">
                  {INSTRUMENTS.map((instrument) => (
                    <label key={instrument} className="flex items-center gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs text-ink">
                      <input
                        type="checkbox"
                        checked={selectedInstruments.includes(instrument)}
                        onChange={() => toggleInstrument(instrument)}
                        className="accent-[var(--lr-blue)]"
                      />
                      {instrument}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="flex flex-col gap-3">
                <label className="flex flex-col gap-1.5">
                  <span className="lr-label">Model, terminal labels, and cable connections</span>
                  <textarea
                    value={instrumentNotes}
                    onChange={(event) => setInstrumentNotes(event.target.value)}
                    rows={3}
                    placeholder="Describe the terminals actually labelled on your equipment and where each cable goes."
                    className="resize-y rounded-xl border border-field-line bg-panel px-3 py-2.5 text-xs leading-5 text-ink outline-none focus:border-accent"
                  />
                </label>
                <div className="grid gap-2 sm:grid-cols-2">
                  <label className="flex flex-col gap-1.5">
                    <span className="lr-label">Scope channel on input</span>
                    <input
                      value={scopeInputChannel}
                      onChange={(event) => setScopeInputChannel(event.target.value)}
                      placeholder="Student-confirmed channel or N/A"
                      className="h-10 rounded-xl border border-field-line bg-panel px-3 text-xs text-ink outline-none focus:border-accent"
                    />
                  </label>
                  <label className="flex flex-col gap-1.5">
                    <span className="lr-label">Scope channel on output</span>
                    <input
                      value={scopeOutputChannel}
                      onChange={(event) => setScopeOutputChannel(event.target.value)}
                      placeholder="Student-confirmed channel or N/A"
                      className="h-10 rounded-xl border border-field-line bg-panel px-3 text-xs text-ink outline-none focus:border-accent"
                    />
                  </label>
                </div>
                <p className="text-[11px] leading-5 text-ink-muted">
                  Terminal labels differ between instrument models; describe the markings on this bench rather than relying on a standard pinout.
                </p>
              </div>
            </div>
          )}

          {setupStep === 4 && (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <label className="lr-label" htmlFor={`${experimentSelectId}-layout`}>Physical layout</label>
                <select
                  id={`${experimentSelectId}-layout`}
                  value={layout}
                  onChange={(event) => {
                    setLayout(event.target.value);
                    setLayoutConfirmed(false);
                  }}
                  className="h-11 rounded-xl border border-field-line bg-panel px-3 text-sm text-ink"
                >
                  <option value="">Choose the actual layout</option>
                  {LAYOUTS.map((entry) => <option key={entry} value={entry}>{entry}</option>)}
                </select>
                <label className="mt-1 flex items-start gap-2 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-xs leading-5 text-ink-soft">
                  <input
                    type="checkbox"
                    checked={layoutConfirmed}
                    onChange={(event) => setLayoutConfirmed(event.target.checked)}
                    className="mt-1 accent-[var(--lr-blue)]"
                  />
                  I reviewed the physical layout and marked uncertainty where I cannot confirm rows, rails, orientation, or connections.
                </label>
                {!layoutConfirmed && (
                  <p className="text-xs text-warn-ink">Review the layout checklist before proceeding.</p>
                )}
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="lr-label">Breadboard / board layout details</span>
                <textarea
                  value={layoutNotes}
                  onChange={(event) => setLayoutNotes(event.target.value)}
                  rows={5}
                  placeholder="If applicable, note confirmed power rails, connected rows, IC orientation, or jumper paths. State what is uncertain."
                  className="resize-y rounded-xl border border-field-line bg-panel px-3 py-2.5 text-xs leading-6 text-ink outline-none focus:border-accent"
                />
              </label>
              <div className="md:col-span-2 rounded-xl border border-warn/30 bg-warn-soft px-3.5 py-3 text-xs leading-5 text-ink-soft">
                Visual adjacency does not prove electrical continuity. Confirm breadboard rows and rails from the board&apos;s own documentation or an instructor.
              </div>
            </div>
          )}

          {setupStep === 5 && (
            <div className="flex flex-col gap-4">
              <div>
                <h3 className="text-sm font-semibold text-ink">Connection narration and review</h3>
                <p className="mt-1 text-xs leading-5 text-ink-soft">
                  Summarise the connections you have personally confirmed. If something is hidden or unknown, say so.
                </p>
              </div>
              <label className="flex flex-col gap-1.5">
                <span className="lr-label">Confirmed connections / uncertain points</span>
                <textarea
                  value={connectionNarration}
                  onChange={(event) => setConnectionNarration(event.target.value)}
                  rows={4}
                  placeholder="For example: describe which supply terminal connects to which circuit node, and which connections are not visible or confirmed."
                  className="resize-y rounded-xl border border-field-line bg-panel px-3 py-2.5 text-sm leading-6 text-ink outline-none focus:border-accent"
                />
              </label>
              {/* Optional. The photographs are the evidence, but knowing what the
                  student expects to be wrong is what makes an analysis specific. */}
              <label className="flex flex-col gap-1.5">
                <span className="lr-label">What is going wrong? (optional)</span>
                <textarea
                  value={symptom}
                  onChange={(event) => setSymptom(event.target.value)}
                  rows={3}
                  placeholder="For example: the output stays at 0 V whatever the input, the regulator gets hot, or the trace is a flat line."
                  className="resize-y rounded-xl border border-field-line bg-panel px-3 py-2.5 text-sm leading-6 text-ink outline-none focus:border-accent"
                />
                <span className="text-[11px] leading-5 text-ink-muted">
                  Sent with the photographs if you fill it in. Leave it blank and the analysis relies on
                  the images and the connections above.
                </span>
              </label>
              <div className="rounded-xl border border-line bg-surface-2 px-4 py-3.5">
                <h4 className="text-xs font-semibold text-ink">Setup summary</h4>
                <dl className="mt-2 grid gap-x-4 gap-y-2 text-xs sm:grid-cols-2">
                  <div><dt className="text-ink-muted">Experiment</dt><dd className="mt-0.5 font-medium text-ink">{experimentName || "Not confirmed"}</dd></div>
                  <div><dt className="text-ink-muted">Physical layout</dt><dd className="mt-0.5 font-medium text-ink">{layout || "Not confirmed"}{layoutConfirmed ? " · reviewed" : " · unreviewed"}</dd></div>
                  <div><dt className="text-ink-muted">Confirmed items</dt><dd className="mt-0.5 font-medium text-ink">{components.filter((item) => item.confirmed).map((item) => `${item.name}${item.modelOrValue ? ` (${item.modelOrValue})` : ""}`).join(", ") || "None"}</dd></div>
                  <div><dt className="text-ink-muted">Instruments</dt><dd className="mt-0.5 font-medium text-ink">{selectedInstruments.join(", ") || "None selected"}</dd></div>
                  <div className="sm:col-span-2"><dt className="text-ink-muted">Wire mapping</dt><dd className="mt-0.5 leading-5 text-ink">{WIRE_ROLES.map((role) => `${role.label}: ${wireMap[role.id].colour || "not confirmed"}${wireMap[role.id].colour === "Custom colour" && wireMap[role.id].customColour ? ` (${wireMap[role.id].customColour})` : ""}`).join(" · ")}</dd></div>
                </dl>
              </div>
              <div className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3.5">
                <h4 className="flex items-center gap-2 text-sm font-semibold text-warn-ink">
                  <ShieldAlert aria-hidden="true" className="size-4" />
                  Before capture: electrical safety
                </h4>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-5 text-ink-soft">
                  <li>Disconnect the supply before changing circuit connections; do not touch exposed conductors.</li>
                  <li>Discharge capacitors appropriately before handling the circuit.</li>
                  <li>Do not use this student workflow to probe mains-voltage circuits.</li>
                  <li>Ask a laboratory instructor whenever the setup or safety is uncertain.</li>
                </ul>
                <label className="mt-3 flex items-start gap-2 border-t border-warn/20 pt-3 text-xs leading-5 text-ink">
                  <input
                    type="checkbox"
                    checked={safetyAcknowledged}
                    onChange={(event) => setSafetyAcknowledged(event.target.checked)}
                    className="mt-1 accent-[var(--lr-blue)]"
                  />
                  I have read this reminder. This does not certify that my circuit is safe.
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 border-t border-line pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                if (setupStep === SETUP_STEPS.length - 1) setSafetyAcknowledged(false);
                setSetupStep((step) => Math.max(0, step - 1));
              }}
              disabled={setupStep === 0}
            >
              <ChevronLeft aria-hidden="true" className="size-4" />
              Previous
            </Button>
            <Button type="button" onClick={advanceSetup} disabled={!canAdvance()}>
              {setupStep === SETUP_STEPS.length - 1 ? "Review complete · capture evidence" : "Continue"}
              <ChevronRight aria-hidden="true" className="size-4" />
            </Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="success"><Check aria-hidden="true" className="mr-1 size-3" />Setup reviewed</Badge>
            <span className="text-xs text-ink-soft">{experimentName}</span>
            <span className="ml-auto text-[11px] text-ink-muted">
              {evidence.length}/{MAX_MEDIA_ITEMS} evidence items
            </span>
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(250px,0.75fr)]">
            <div className="flex min-h-[300px] flex-col overflow-hidden rounded-2xl border border-line bg-[#0b111c]">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3">
                <div className="flex items-center gap-2 text-white">
                  {recording ? (
                    <span className="size-2 animate-pulse rounded-full bg-rose-400" />
                  ) : (
                    <Camera aria-hidden="true" className="size-4 text-cyan-300" />
                  )}
                  <span className="text-sm font-medium">
                    {recording ? `Recording · 00:${String(recordingSeconds).padStart(2, "0")}` : stream ? "Camera preview" : "Camera not active"}
                  </span>
                </div>
                {cameraDevices.length > 1 && stream && (
                  <label className="flex items-center gap-2 text-xs text-white/70">
                    <span className="sr-only">Select camera</span>
                    <select
                      value={selectedDeviceId}
                      onChange={(event) => void startCamera(event.target.value)}
                      className="max-w-48 rounded-lg border border-white/15 bg-[#111b2a] px-2.5 py-1.5 text-xs text-white"
                    >
                      {cameraDevices.map((device, index) => (
                        <option key={device.deviceId} value={device.deviceId}>
                          {device.label || `Camera ${index + 1}`}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>

              <div className="relative flex min-h-[260px] flex-1 items-center justify-center p-4">
                {stream ? (
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    aria-label="Live physical circuit camera preview"
                    className="max-h-[440px] w-full rounded-xl object-contain"
                  />
                ) : (
                  <div className="flex max-w-sm flex-col items-center text-center">
                    <span className="grid size-14 place-items-center rounded-2xl border border-cyan-300/20 bg-cyan-300/10 text-cyan-200">
                      {captureMode === "video" ? <Video aria-hidden="true" className="size-6" /> : <Camera aria-hidden="true" className="size-6" />}
                    </span>
                    <p className="mt-3 text-sm font-medium text-white">Position the full circuit in view</p>
                    <p className="mt-1 text-xs leading-5 text-white/60">
                      Keep labels and connections visible. Do not move or touch an energised circuit to record it.
                    </p>
                    <Button type="button" className="mt-4" onClick={() => void startCamera()}>
                      <Camera aria-hidden="true" className="size-4" />
                      Enable camera
                    </Button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2 border-t border-white/10 px-4 py-3">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => {
                    setCaptureMode("photo");
                    if (!stream) void startCamera();
                    else capturePhoto();
                  }}
                >
                  <Camera aria-hidden="true" className="size-4" />
                  {stream ? "Take photo" : "Start photo camera"}
                </Button>
                {recording ? (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={stopRecording}
                    className="border-rose-300/40 bg-rose-500/10 text-rose-100 hover:border-rose-300/70 hover:bg-rose-500/20 hover:text-white"
                  >
                    <CircleStop aria-hidden="true" className="size-4" />
                    Stop recording
                  </Button>
                ) : (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => {
                      setCaptureMode("video");
                      void startRecording();
                    }}
                  >
                    <Video aria-hidden="true" className="size-4" />
                    Record video
                  </Button>
                )}
                {stream && (
                  <Button type="button" variant="ghost" onClick={stopCamera}>
                    Stop camera
                  </Button>
                )}
              </div>
            </div>

            <aside className="flex flex-col gap-3">
              <div className={cn(
                "rounded-xl border px-3.5 py-3",
                permission === "denied" || permission === "error"
                  ? "border-warn/40 bg-warn-soft"
                  : "border-line bg-surface-2",
              )}>
                <p className="text-xs font-semibold text-ink">Camera permission</p>
                <p className="mt-1 text-xs leading-5 text-ink-soft">{permissionMessage}</p>
              </div>
              <div className="rounded-xl border border-line bg-panel px-3.5 py-3">
                <p className="text-xs font-semibold text-ink">Clear evidence checklist</p>
                <ul className="mt-2 space-y-1.5 text-[11px] leading-5 text-ink-soft">
                  <li>Keep the complete circuit in frame.</li>
                  <li>Use sufficient light and avoid glare.</li>
                  <li>Do not cover component labels or connection points.</li>
                  <li>Add a close-up for markings or instrument readings.</li>
                  <li>Move slowly; do not touch a powered circuit.</li>
                </ul>
              </div>
              <div
                className={cn(
                  "flex flex-col gap-2 rounded-xl border border-dashed px-3 py-3 transition-colors",
                  dropActive ? "border-accent bg-accent-soft" : "border-accent/40 bg-accent-soft/60",
                )}
                onDragOver={(event) => { event.preventDefault(); setDropActive(true); }}
                onDragLeave={() => setDropActive(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDropActive(false);
                  void handleUpload(event.dataTransfer.files);
                }}
              >
                <p className="text-center text-[11px] font-medium text-accent-strong">Drop photographs or videos here</p>
                <div className="flex flex-wrap justify-center gap-2">
                  <label htmlFor={photoUploadId} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-accent/40 bg-panel px-3 py-2 text-xs font-medium text-accent-strong hover:border-accent">
                    <Upload aria-hidden="true" className="size-3.5" /> Upload Photograph
                    <input id={photoUploadId} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={(event) => { void handleUpload(event.target.files); event.currentTarget.value = ""; }} className="sr-only" />
                  </label>
                  <label htmlFor={videoUploadId} className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-accent/40 bg-panel px-3 py-2 text-xs font-medium text-accent-strong hover:border-accent">
                    <Video aria-hidden="true" className="size-3.5" /> Upload Video
                    <input id={videoUploadId} type="file" accept="video/mp4,video/webm" multiple onChange={(event) => { void handleUpload(event.target.files); event.currentTarget.value = ""; }} className="sr-only" />
                  </label>
                </div>
                <p className="text-center text-[10px] text-ink-muted">JPEG, PNG, WebP · MP4, WebM · size limits apply</p>
              </div>
            </aside>
          </div>

          {captureError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-warn/40 bg-warn-soft px-3.5 py-2.5 text-xs leading-5 text-ink-soft">
              <AlertCircle aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warn-ink" />
              {captureError}
            </p>
          )}

          {evidence.length > 0 && (
            <section aria-labelledby="evidence-heading" className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 id="evidence-heading" className="text-sm font-semibold text-ink">Captured evidence</h3>
                  <p className="text-xs text-ink-muted">Retake by removing an item and capturing it again.</p>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => evidence.forEach((item) => removeEvidence(item.id))}
                >
                  Clear all
                </Button>
              </div>
              <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {evidence.map((item, index) => (
                  <li key={item.id} className="overflow-hidden rounded-xl border border-line bg-panel">
                    {item.kind === "photo" ? (
                      // This image is a local object URL, never a remote source.
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.url} alt={`${item.label}, evidence ${index + 1}`} className="aspect-video w-full bg-surface-2 object-contain" />
                    ) : (
                      <video src={item.url} controls playsInline className="aspect-video w-full bg-[#0b111c] object-contain" />
                    )}
                    <div className="flex flex-col gap-2 p-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-ink">
                          {item.kind === "photo" ? "Photo" : `Video${item.durationSeconds ? ` · ${item.durationSeconds}s` : ""}`}
                          {" · "}{formatBytes(item.file.size)}
                        </span>
                        <div className="flex items-center gap-1">
                          {item.source === "camera" && (
                            <button
                              type="button"
                              onClick={() => {
                                removeEvidence(item.id);
                                if (item.kind === "photo") {
                                  setCaptureMode("photo");
                                  if (streamRef.current) capturePhoto();
                                  else void startCamera();
                                } else {
                                  setCaptureMode("video");
                                  void startRecording();
                                }
                              }}
                              className="rounded-full px-2 py-1 text-[10px] font-medium text-accent-strong hover:bg-accent-soft"
                            >
                              Retake
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => removeEvidence(item.id)}
                            aria-label={`Delete evidence ${index + 1}`}
                            className="rounded-md p-1 text-ink-muted hover:bg-danger-soft hover:text-danger-ink"
                          >
                            <Trash2 aria-hidden="true" className="size-3.5" />
                          </button>
                        </div>
                      </div>
                      <label className="flex flex-col gap-1">
                        <span className="lr-label">What does this view show?</span>
                        <select
                          value={item.label}
                          onChange={(event) => updateEvidenceLabel(item.id, event.target.value)}
                          className="h-9 rounded-lg border border-field-line bg-panel px-2.5 text-xs text-ink"
                        >
                          {MEDIA_LABELS.map((label) => <option key={label}>{label}</option>)}
                          {item.label === "Circuit walkthrough" && <option>Circuit walkthrough</option>}
                        </select>
                      </label>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <VisualAnalysisPanel
            setup={{
              experiment: experimentName,
              symptom,
              components: components.map((component) => ({
                name: component.name,
                value: component.modelOrValue,
                confirmed: component.confirmed,
              })),
              wires: WIRE_ROLES.map((role) => {
                const mapping = wireMap[role.id];
                return {
                  role: role.label,
                  colour:
                    mapping.colour === "Custom colour" ? mapping.customColour : mapping.colour,
                };
              }),
              instruments: selectedInstruments,
              instrumentNotes,
              scopeInputChannel,
              scopeOutputChannel,
              layout,
              layoutNotes,
              connectionNarration,
            }}
            evidence={evidence}
          />


          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <Button type="button" variant="ghost" onClick={editSetup}>
              <ChevronLeft aria-hidden="true" className="size-4" />
              Edit setup
            </Button>
            <Button type="button" variant="secondary" onClick={stopCamera} disabled={!stream && !recording}>
              Stop camera
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
