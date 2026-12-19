"use client";

/* eslint-disable @next/next/no-img-element --
 * The result images live on the provider's own host, which varies per result.
 * next/image would need every possible host allow-listed in next.config, and it
 * would re-serve a copyrighted diagram through our optimiser. A plain <img>
 * pointed at the source is the correct choice here: the bytes stay the source's,
 * and the attribution beside it names them.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, ExternalLink, ImageOff, Loader2, RefreshCw, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { DiagramReference } from "@/lib/circuits/diagram-search";
import { cn } from "@/lib/utils";

/**
 * External circuit-diagram search.
 *
 * The student's query goes to this app's own route, which asks Wikimedia
 * Commons and returns ranked, attributed references. Nothing here is a stored
 * result: if the network is down, the panel says so, and it never falls back to
 * a diagram this app made up.
 *
 * Retrieved images are displayed exactly as the source holds them — never
 * redrawn, recoloured or re-cropped — and each one links to the page it came
 * from, with its licence and author printed beside it.
 */

type SearchState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "done"; results: DiagramReference[]; cached: boolean; query: string }
  | { status: "error"; message: string; retryable: boolean };

type Payload = {
  results?: DiagramReference[];
  cached?: boolean;
  query?: string;
  message?: string;
  retryable?: boolean;
};

function ReferenceCard({
  reference,
  featured = false,
}: {
  reference: DiagramReference;
  featured?: boolean;
}) {
  const [imageFailed, setImageFailed] = useState(false);
  const [imageLoaded, setImageLoaded] = useState(false);

  return (
    <article className={cn(
      "flex min-w-0 flex-col overflow-hidden rounded-xl border border-line bg-panel",
      featured && "border-accent/35 shadow-card",
    )}>
      <div className={cn(
        "relative flex min-h-28 items-center justify-center border-b border-line bg-surface-2 p-2",
        featured && "min-h-40 sm:min-h-52",
      )}>
        {/* Behind the image, so a preview that is still loading — or that the
            source refuses to serve — shows a sentence rather than a blank hole. */}
        {!imageLoaded && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 px-3 py-4 text-center">
            {imageFailed ? (
              <>
                <ImageOff aria-hidden="true" className="size-4 text-ink-muted" />
                <p className="text-[11px] leading-4 text-ink-soft">
                  The source does not allow this image to be embedded. Open the
                  original to view it.
                </p>
              </>
            ) : (
              <>
                <Loader2 aria-hidden="true" className="size-4 animate-spin text-ink-muted" />
                <p className="text-[11px] leading-4 text-ink-soft">Loading preview…</p>
              </>
            )}
          </div>
        )}
        {!imageFailed && (
          <img
            src={reference.imageUrl}
            alt={`Circuit diagram from ${reference.sourceLabel}: ${reference.title}`}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            onLoad={() => setImageLoaded(true)}
            onError={() => setImageFailed(true)}
            className={cn(
              "relative max-h-52 w-full object-contain transition-opacity",
              featured && "max-h-56",
              imageLoaded ? "opacity-100" : "opacity-0",
            )}
          />
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <p className={cn("text-xs font-semibold leading-5 text-ink", featured && "text-sm")} title={reference.title}>
          {reference.title}
        </p>
        {reference.description && (
          <p className="line-clamp-3 text-[11px] leading-5 text-ink-soft">{reference.description}</p>
        )}
        <p className="mt-auto flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] leading-4 text-ink-muted">
          <span className="font-medium text-ink-soft">{reference.sourceLabel}</span>
          <span aria-hidden="true">·</span>
          <span>{reference.license}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate" title={reference.author}>
            {reference.author}
          </span>
        </p>
        <a
          href={reference.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-1 inline-flex items-center gap-1 self-start text-[11px] font-medium text-accent-strong hover:underline"
        >
          Open original source
          <ExternalLink aria-hidden="true" className="size-3" />
        </a>
      </div>
    </article>
  );
}

export function CircuitDiagramSearch({
  defaultQuery,
  experimentTitle,
  autoSearch = true,
  relatedTerms = [],
}: {
  /** The experiment and configuration the search starts from. */
  defaultQuery: string;
  experimentTitle: string;
  /** The Circuit Explainer keeps its existing automatic search; guides opt in to Show Circuit. */
  autoSearch?: boolean;
  /** Component or configuration terms that help students refine the reference search. */
  relatedTerms?: readonly string[];
}) {
  const [query, setQuery] = useState(defaultQuery);
  const [state, setState] = useState<SearchState>({ status: "idle" });
  const [hasRequested, setHasRequested] = useState(autoSearch);
  const started = useRef(false);

  const run = useCallback(async (term: string) => {
    const trimmed = term.trim();
    if (trimmed.length < 3) {
      setState({ status: "error", message: "Type at least three characters.", retryable: false });
      return;
    }

    setHasRequested(true);
    setState({ status: "loading" });
    try {
      const response = await fetch(
        `/api/circuits/diagram-search?q=${encodeURIComponent(trimmed)}`,
        { headers: { Accept: "application/json" } },
      );
      const payload = (await response.json().catch(() => ({}))) as Payload;

      if (!response.ok) {
        setState({
          status: "error",
          message:
            payload.message ??
            "The reference search failed. The built-in diagrams below still work offline.",
          retryable: payload.retryable ?? response.status >= 500,
        });
        return;
      }

      setState({
        status: "done",
        results: payload.results ?? [],
        cached: payload.cached ?? false,
        query: payload.query ?? trimmed,
      });
    } catch {
      setState({
        status: "error",
        message:
          "This device could not reach the reference service. The built-in diagrams below still work offline.",
        retryable: true,
      });
    }
  }, []);

  // One real search when the panel opens, so the student is not shown an empty
  // box and told to try something. Repeats are served from the route's cache.
  useEffect(() => {
    if (!autoSearch || started.current) return;
    started.current = true;
    void run(defaultQuery);
  }, [autoSearch, defaultQuery, run]);

  const suggestions = [
    `${experimentTitle} circuit`,
    `${experimentTitle} schematic`,
    `${experimentTitle} characteristics`,
    ...relatedTerms.map((term) => `${experimentTitle} ${term}`),
  ].filter((suggestion, index, all) => all.indexOf(suggestion) === index);

  return (
    <section
      aria-labelledby="diagram-reference-heading"
      className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-panel p-2.5 sm:p-3"
    >
      <div className="flex flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="teal">Reference</Badge>
          <h4 id="diagram-reference-heading" className="text-sm font-semibold text-ink">
            Circuit diagrams from external sources
          </h4>
        </div>
        <p className="text-[10px] leading-4 text-ink-soft">
          Unverified external references from Wikimedia Commons. Images are unchanged and retain
          their licence, author and source link; they are not a substitute for a verified schematic.
        </p>
      </div>

      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(query);
        }}
        className="flex flex-col gap-1.5 sm:flex-row sm:items-center"
      >
        <div className="relative min-w-0 flex-1">
          <label htmlFor="diagram-reference-query" className="sr-only">
            Search external sources for a circuit diagram
          </label>
            <div className="flex items-center gap-2 rounded-lg border border-field-line bg-panel px-2 transition-[border-color,box-shadow] focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
            <Search aria-hidden="true" className="size-3.5 shrink-0 text-ink-muted" />
            <input
              id="diagram-reference-query"
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Half wave rectifier circuit"
              className="min-w-0 flex-1 bg-transparent py-1.5 text-xs text-ink outline-none placeholder:text-ink-muted"
            />
          </div>
        </div>
        <button
          type="submit"
          disabled={state.status === "loading"}
          className={cn(
            "inline-flex min-h-8 items-center justify-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors",
            state.status === "loading"
              ? "cursor-wait bg-surface-2 text-ink-muted"
              : "bg-accent-solid text-white hover:bg-accent-strong",
          )}
        >
          {state.status === "loading" ? (
            <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
          ) : (
            <Search aria-hidden="true" className="size-3.5" />
          )}
          {state.status === "loading" ? "Searching…" : hasRequested ? "Search sources" : "Show Circuit"}
        </button>
      </form>

      <details className="group">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-[10px] font-medium text-ink-muted [&::-webkit-details-marker]:hidden">
          <ChevronDown aria-hidden="true" className="size-3 transition-transform group-open:rotate-180" />
          Search alternatives
        </summary>
        <div className="mt-1.5 flex flex-wrap gap-1">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              onClick={() => {
                setQuery(suggestion);
                void run(suggestion);
              }}
              className="rounded-full border border-line bg-surface-2 px-2 py-0.5 text-[10px] font-medium text-ink-soft transition-colors hover:border-accent/40 hover:text-ink"
            >
              {suggestion}
            </button>
          ))}
        </div>
      </details>

      <div aria-live="polite" aria-busy={state.status === "loading"} className="flex flex-col gap-2">
        {state.status === "loading" && (
          <div className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 py-2.5">
            <Loader2 aria-hidden="true" className="size-3.5 animate-spin text-ink-muted" />
            <p className="text-[11px] text-ink-soft">Searching external sources…</p>
          </div>
        )}

        {state.status === "error" && (
          <div className="rounded-lg border border-warn/40 bg-warn-soft px-3 py-2.5">
            <p className="text-[11px] font-medium text-warn-ink">{state.message}</p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              {state.retryable && (
                <button
                  type="button"
                  onClick={() => void run(query)}
                  className="inline-flex items-center gap-1 rounded-md border border-line bg-panel px-2 py-1 text-[10px] font-medium text-ink hover:bg-surface-2"
                >
                  <RefreshCw aria-hidden="true" className="size-3" />
                  Retry
                </button>
              )}
              <a
                href="https://commons.wikimedia.org"
                target="_blank"
                rel="noopener noreferrer"
                className="text-[10px] font-medium text-accent-strong hover:underline"
              >
                Open the source library
              </a>
            </div>
          </div>
        )}

        {state.status === "done" && state.results.length === 0 && (
          <div className="rounded-lg border border-dashed border-line-strong bg-surface-2 px-3 py-2.5">
            <p className="text-[11px] font-medium text-ink">
              Wikimedia Commons returned no suitable circuit diagram for “{state.query}”.
            </p>
            <p className="mt-1 text-[11px] leading-5 text-ink-soft">
              This is a limitation of the current reference provider, not a claim that no diagram
              exists anywhere. Nothing is substituted for it: this app will not draw a circuit and
              present it as a reference. Try a technical synonym or open the source library and
              search there.
            </p>
          </div>
        )}

        {state.status === "done" && state.results.length > 0 && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-[11px] text-ink-soft">
                {state.results.length} reference{state.results.length === 1 ? "" : "s"} for{" "}
                <span className="font-medium text-ink">{state.query}</span>
              </p>
              {state.cached && (
                <Badge tone="neutral">Cached result</Badge>
              )}
            </div>
            <div>
              <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-ink-muted">
                Best matching external reference (unverified)
              </p>
              <ReferenceCard reference={state.results[0]} featured />
            </div>
            {state.results.length > 1 && (
              <details className="group rounded-xl border border-line bg-surface-2">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2.5 text-xs font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  <span>Similar Circuit Diagrams ({state.results.length - 1})</span>
                  <ChevronDown aria-hidden="true" className="size-3.5 text-ink-muted transition-transform group-open:rotate-180" />
                </summary>
                <div className="grid gap-2.5 border-t border-line p-2.5 sm:grid-cols-2">
                  {state.results.slice(1).map((reference) => (
                    <ReferenceCard key={reference.id} reference={reference} />
                  ))}
                </div>
              </details>
            )}
            <p className="text-[10px] leading-4 text-ink-muted">
              Images remain the property of their authors and are shown here under the licence
              stated on each card. Follow the source link to verify the original.
            </p>
          </>
        )}
      </div>
    </section>
  );
}
