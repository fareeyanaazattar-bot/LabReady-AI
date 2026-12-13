/**
 * Source references, and the rules that keep them real.
 *
 * Two different things are called "sources" in this project and they must not be
 * confused:
 *
 * - **Project sources** — a module link such as `/circuit/zener-regulator`. These
 *   are internal, relative, and always valid because the route is enumerated by
 *   `generateStaticParams`. `AnswerSource` in `lib/assistant/types.ts` is this
 *   kind, and this file does not touch them.
 * - **Web sources** — a URL a research call returned. These arrive as untrusted
 *   strings from outside the app, so they are validated here before anything
 *   renders them as a link.
 *
 * The rules exist because a language model will happily produce a plausible URL
 * that does not exist. Nothing here can tell whether a real page is at an
 * address; what it can do is refuse anything that is not a plain web URL, drop
 * duplicates, and refuse to invent a title.
 */

export type WebSource = {
  /** A validated `http:` or `https:` URL. Nothing else survives. */
  url: string;
  /** The page title as returned, or the hostname when none was given. */
  title: string;
  /** The host, lowercased, without `www.`. Shown on the source card. */
  host: string;
};

/** At most this many sources are kept per answer or per research result. */
export const MAX_SOURCES = 8;

/** Longer than any real URL we want to display. */
const MAX_URL_LENGTH = 2048;

/**
 * Schemes that are allowed.
 *
 * `javascript:` is script execution, `data:` can smuggle a document into the
 * page, and `file:` reads the local disk. All three are refused by omission
 * rather than by a blocklist, so a scheme nobody has thought of yet is also
 * refused.
 */
const ALLOWED_PROTOCOLS = new Set(["http:", "https:"]);

export type SourceRejection =
  | "empty"
  | "too-long"
  | "not-a-url"
  | "unsafe-protocol"
  | "no-host"
  | "local-host";

/**
 * Validate one URL.
 *
 * Returns the parsed URL or the reason it was refused, so a caller can report
 * *why* a source was dropped instead of silently losing it.
 */
export function validateSourceUrl(
  raw: string,
): { ok: true; url: URL } | { ok: false; reason: SourceRejection } {
  const text = typeof raw === "string" ? raw.trim() : "";
  if (text.length === 0) return { ok: false, reason: "empty" };
  if (text.length > MAX_URL_LENGTH) return { ok: false, reason: "too-long" };

  let parsed: URL;
  try {
    parsed = new URL(text);
  } catch {
    return { ok: false, reason: "not-a-url" };
  }

  if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
    return { ok: false, reason: "unsafe-protocol" };
  }

  const host = parsed.hostname.toLowerCase();
  if (host.length === 0) return { ok: false, reason: "no-host" };

  // A model citing `localhost` or a bare internal name is not citing a public
  // reference, and linking to it would be misleading.
  if (host === "localhost" || host === "127.0.0.1" || host === "::1" || !host.includes(".")) {
    return { ok: false, reason: "local-host" };
  }

  return { ok: true, url: parsed };
}

/** `www.example.com` → `example.com`, for display. */
export function sourceHost(url: URL): string {
  return url.hostname.toLowerCase().replace(/^www\./, "");
}

/**
 * Turn whatever a provider returned into a list of renderable sources.
 *
 * `title` is optional at the input because a model may cite a bare URL. When it
 * is missing the host is used — that is a fact about the URL, not an invented
 * title.
 */
export function normaliseSources(
  raw: readonly { url?: unknown; title?: unknown }[],
  limit: number = MAX_SOURCES,
): WebSource[] {
  const seen = new Set<string>();
  const sources: WebSource[] = [];

  for (const candidate of raw) {
    if (sources.length >= limit) break;

    const result = validateSourceUrl(typeof candidate.url === "string" ? candidate.url : "");
    if (!result.ok) continue;

    // Trailing slashes and fragments do not make a source distinct.
    const key = `${result.url.origin}${result.url.pathname}${result.url.search}`.replace(/\/$/, "");
    if (seen.has(key)) continue;
    seen.add(key);

    const title = typeof candidate.title === "string" ? candidate.title.trim() : "";
    sources.push({
      url: result.url.toString(),
      title: title.length > 0 ? title.slice(0, 200) : sourceHost(result.url),
      host: sourceHost(result.url),
    });
  }

  return sources;
}

/**
 * A citation to a row of an adapted dataset.
 *
 * Deliberately **not** a `WebSource` and deliberately not a link. A
 * `file_citation` annotation carries the dataset it came from and the row it
 * drew on, but no URL — so there is nothing to open. Dressing the dataset name
 * up as a page title, or inventing a URL for the row, would be fabricating a
 * source, which is the one thing this project refuses to do. Every field below
 * is copied from the annotation; `score` stays null when the provider did not
 * report one.
 */
export type DatasetCitation = {
  /** The label the answer used for it, e.g. "S1". Empty when none was given. */
  label: string;
  /** The dataset's reported name. */
  dataset: string;
  /** The provider's row identifier, so the citation can be traced. */
  rowId: string;
  /** Retrieval score as reported. Null rather than an estimate. */
  score: number | null;
};

/**
 * Turn `file_citation` annotations into displayable dataset citations.
 *
 * Anything that is not a `file_citation`, or that names neither a dataset nor a
 * row, is dropped: a citation with nothing identifiable behind it would be
 * decoration pretending to be evidence.
 */
export function normaliseCitations(raw: readonly unknown[]): DatasetCitation[] {
  const seen = new Set<string>();
  const citations: DatasetCitation[] = [];

  for (const candidate of raw) {
    if (citations.length >= MAX_SOURCES) break;
    if (typeof candidate !== "object" || candidate === null) continue;

    const record = candidate as Record<string, unknown>;
    if (record.type !== "file_citation") continue;

    const dataset =
      typeof record.dataset_name === "string" && record.dataset_name.trim().length > 0
        ? record.dataset_name.trim()
        : typeof record.filename === "string"
          ? record.filename.trim()
          : "";
    const rowId = typeof record.row_id === "string" ? record.row_id.trim() : "";
    if (dataset.length === 0 || rowId.length === 0) continue;

    const key = `${dataset}:${rowId}`;
    if (seen.has(key)) continue;
    seen.add(key);

    citations.push({
      label: typeof record.citation_id === "string" ? record.citation_id.trim() : "",
      dataset: dataset.slice(0, 120),
      rowId,
      score:
        typeof record.score === "number" && Number.isFinite(record.score) ? record.score : null,
    });
  }

  return citations;
}

/** Whether an answer may claim it used the web. False with no sources. */
export function hasWebEvidence(sources: readonly WebSource[]): boolean {
  return sources.length > 0;
}

/** The sentence shown when a live call was made but returned no usable citation. */
export const NO_SOURCES_NOTE =
  "No sources were returned with this answer, so treat it as the assistant's explanation rather than a cited fact.";

/** The sentence shown when no live call was made at all. */
export const NO_LIVE_RESEARCH_NOTE =
  "This answer was not researched on the internet. It comes from LabReady AI's own content only.";
