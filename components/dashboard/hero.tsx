import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Calculator,
  FlaskConical,
  MessageSquareText,
  Sparkles,
  Wrench,
} from "lucide-react";

import { CircuitSceneThumbnail } from "@/components/circuits/circuit-scene-thumbnail";
import { CircuitSchematicIcon } from "@/components/ui/circuit-schematic-icon";
import { ShinyText } from "@/components/ui/shiny-text";
import { getExperiment } from "@/lib/experiments";

import { CircuitPattern } from "./circuit-pattern";
import { HeroVideo } from "./hero-video";

const FEATURED_EXPERIMENT = getExperiment("thevenin-theorem");
const FEATURED_SCENE = FEATURED_EXPERIMENT?.circuitAnalysis?.scenes.find(
  (scene) => scene.id === "original-loaded",
);

export function Hero() {
  const verifiedConfigurations = FEATURED_EXPERIMENT?.circuitAnalysis?.scenes.length ?? 0;

  return (
    <section
      aria-labelledby="home-hero-title"
      className="lr-hero relative isolate overflow-hidden border-y border-white/10"
    >
      <HeroVideo />
      <div className="lr-hero-vignette absolute inset-0" aria-hidden="true" />
      <div className="lr-hero-cyan-wash absolute inset-0" aria-hidden="true" />
      <div className="lr-hero-grid absolute inset-0" aria-hidden="true" />
      <CircuitPattern className="lr-hero-circuit-pattern pointer-events-none absolute inset-y-0 right-0 hidden h-full w-[58%] opacity-90 [mask-image:linear-gradient(to_right,transparent,black_22%)] lg:block" />

      <div className="lr-hero-content relative z-10 mx-auto grid w-full max-w-[1500px] items-center gap-8 px-5 py-12 sm:px-8 sm:py-14 lg:min-h-[calc(100svh-5rem)] lg:grid-cols-[minmax(0,1.1fr)_minmax(420px,0.9fr)] lg:gap-10 lg:px-12 xl:px-16">
        <div className="flex max-w-2xl flex-col gap-6">
          <div className="flex flex-wrap items-center gap-2">
            <span className="lr-hero-chip">
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-[#55DDF5] shadow-[0_0_16px_#55DDF5]"
              />
              Engineering lab workspace
            </span>
          </div>

          <h1 id="home-hero-title" className="lr-hero-title">
            <span>Your Smart Companion</span>
            <ShinyText>for Engineering</ShinyText>
            <ShinyText>Laboratories</ShinyText>
          </h1>

          <p className="max-w-xl text-[15px] leading-7 text-[#D3DFEC] sm:text-base sm:leading-8">
            Explore experiments, understand circuits, solve electrical problems
            and prepare for your laboratory sessions with intelligent
            engineering assistance.
          </p>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="#tools"
              className="lr-hero-primary inline-flex h-12 items-center gap-2 rounded-full px-5 text-sm font-semibold"
            >
              Explore Lab Tools
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link
              href="/experiments"
              className="lr-hero-secondary inline-flex h-12 items-center gap-2 rounded-full border px-5 text-sm font-medium"
            >
              Discover Experiments
              <FlaskConical aria-hidden="true" className="size-4" />
            </Link>
          </div>

          <p className="flex items-center gap-2 text-xs text-[#AFC2D8]">
            <span
              aria-hidden="true"
              className="size-1.5 rounded-full bg-[#55DDF5]"
            />
            Practical tools for the next step at the bench.
          </p>
        </div>

        <div
          className="lr-glass-circuit"
          aria-label="LabReady AI tool previews"
        >
          <Link
            href="/experiments"
            className="lr-glass-panel lr-glass-panel-experiment group"
          >
            <span className="lr-glass-panel-top">
              <span className="lr-glass-icon">
                <FlaskConical aria-hidden="true" />
              </span>
              <span className="lr-glass-meta">01 / experiments</span>
            </span>
            <strong>Experiment Guide</strong>
            <span className="lr-glass-experiment-preview">
              <span className="lr-glass-preview-title">
                {FEATURED_EXPERIMENT?.title ?? "Browse experiment guides"}
              </span>
              {FEATURED_EXPERIMENT && FEATURED_SCENE && (
                <CircuitSceneThumbnail
                  scene={FEATURED_SCENE}
                  experimentTitle={FEATURED_EXPERIMENT.title}
                />
              )}
            </span>
            <span className="lr-glass-footnote">
              {verifiedConfigurations
                ? `${verifiedConfigurations} verified configurations`
                : "Experiment-specific lab references"}
            </span>
          </Link>

          <Link
            href="/calculator"
            className="lr-glass-panel lr-glass-panel-calculator group"
          >
            <span className="lr-glass-panel-top">
              <span className="lr-glass-icon">
                <Calculator aria-hidden="true" />
              </span>
              <span className="lr-glass-meta">02 / calculations</span>
            </span>
            <strong>Electrical Calculator</strong>
            <span className="lr-glass-formula" aria-label="Voltage equals current times resistance">
              V = I × R
            </span>
            <span className="lr-glass-footnote">Formula-led working</span>
          </Link>

          <Link
            href="/circuit"
            className="lr-glass-panel lr-glass-panel-circuit group"
          >
            <span className="lr-glass-circuit-art" aria-hidden="true">
              <CircuitSchematicIcon className="lr-circuit-feature-icon" />
            </span>
            <span className="lr-glass-circuit-copy">
              <span className="lr-glass-meta">03 / circuits</span>
              <strong>Circuit Explainer</strong>
              <span className="lr-glass-footnote">
                Inspect supported diagrams by parameter
              </span>
            </span>
            <span className="lr-glass-signal" aria-hidden="true">
              <span />
            </span>
          </Link>

          <Link
            href="/assistant"
            className="lr-glass-panel lr-glass-panel-assistant group"
          >
            <span className="lr-glass-panel-top">
              <span className="lr-glass-icon">
                <Sparkles aria-hidden="true" />
              </span>
              <span className="lr-glass-meta">04 / study</span>
            </span>
            <strong>AI Lab Assistant</strong>
            <span className="lr-glass-chat-preview">
              <MessageSquareText aria-hidden="true" />
              “V = I × R links voltage, current and resistance.”
            </span>
            <span className="lr-glass-footnote">Example concept response</span>
          </Link>

          <Link
            href="/troubleshoot"
            className="lr-glass-panel lr-glass-panel-diagnosis group"
          >
            <span className="lr-glass-panel-top">
              <span className="lr-glass-icon">
                <Wrench aria-hidden="true" />
              </span>
              <span className="lr-glass-meta">05 / diagnosis</span>
            </span>
            <strong>Troubleshooting</strong>
            <span className="lr-glass-status">
              <span aria-hidden="true" />
              Guided checks · 24 common faults
            </span>
            <span className="lr-glass-footnote">One observation at a time</span>
          </Link>
        </div>
      </div>

      <Link href="#tools" className="lr-hero-scroll-cue hidden lg:flex">
        Scroll to explore
        <ArrowDown aria-hidden="true" className="size-3.5" />
      </Link>
    </section>
  );
}
