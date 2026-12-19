import { NextResponse } from "next/server";

import {
  COMMONS_USER_AGENT,
  DIAGRAM_PROVIDER,
  DIAGRAM_PROVIDER_LABEL,
  commonsSearchUrl,
  diagramQueryAliases,
  diagramQueries,
  mergeDiagramReferences,
  parseCommonsPayload,
  type DiagramReference,
} from "@/lib/circuits/diagram-search";

/**
 * External circuit-diagram search.
 *
 * The browser asks this route; the route asks Wikimedia Commons. Nothing about
 * the provider reaches the client except the results and their attribution, so
 * there is no key to leak and no third-party script in the page.
 *
 * Three behaviours matter more than the happy path:
 *
 * - **Caching.** Commons is fast but not free, and a student refining a query
 *   repeats it constantly. Results are held for ten minutes, keyed on the
 *   normalised query, and the response says whether it came from the cache.
 * - **Failure is reported, not hidden.** A timeout, a rate limit and a bad query
 *   produce different statuses and different sentences, because the retry
 *   button is only useful if the student knows what failed.
 * - **An empty list is a real answer.** When the ranking rejects everything, the
 *   route returns `results: []` with 200. The UI then says no reference was
 *   found rather than filling the space with something invented.
 */

const CACHE_TTL_MS = 10 * 60 * 1000;
const CACHE_LIMIT = 60;
const REQUEST_TIMEOUT_MS = 12_000;
const MIN_QUERY = 3;
const MAX_QUERY = 120;
const MIN_USEFUL_RESULTS = 3;

type CacheEntry = { at: number; results: DiagramReference[]; query: string };

/** Process-local cache. Deliberately not shared, so nothing is written to disk. */
const cache = new Map<string, CacheEntry>();

function cacheKey(query: string): string {
  return query.trim().toLowerCase().replace(/\s+/g, " ");
}

function readCache(key: string): CacheEntry | null {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > CACHE_TTL_MS) {
    cache.delete(key);
    return null;
  }
  return entry;
}

function writeCache(key: string, results: DiagramReference[], query: string): void {
  if (cache.size >= CACHE_LIMIT) {
    // Oldest insertion first: a Map keeps insertion order.
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  // The query that actually answered is cached with the results, so a cache hit
  // reports the same source query as the original response.
  cache.set(key, { at: Date.now(), results, query });
}

function fail(status: number, message: string, retryable: boolean) {
  return NextResponse.json(
    { error: status === 429 ? "rate_limited" : status >= 500 ? "upstream" : "bad_request", message, retryable },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const raw = (url.searchParams.get("q") ?? "").trim();

  if (raw.length < MIN_QUERY) {
    return fail(400, "Type at least three characters to search for a circuit diagram.", false);
  }
  if (raw.length > MAX_QUERY) {
    return fail(400, "That search is too long. Try just the experiment name.", false);
  }

  const queries = diagramQueries(raw);
  const query = queries[0] ?? raw;
  const key = cacheKey(queries.join(" | "));
  const aliasSearchStart = queries.length - diagramQueryAliases(raw).length;

  const cached = readCache(key);
  if (cached) {
    return NextResponse.json(
      {
        provider: DIAGRAM_PROVIDER,
        providerLabel: DIAGRAM_PROVIDER_LABEL,
        query: cached.query,
        results: cached.results,
        cached: true,
        fetchedAt: new Date(cached.at).toISOString(),
      },
      { headers: { "Cache-Control": "public, max-age=60" } },
    );
  }

  /**
   * One upstream search.
   *
   * Returns a discriminated result so the two failure shapes — "the network did
   * not answer" and "the library answered with an error" — are mapped to
   * sentences in exactly one place.
   */
  async function searchCommons(searchQuery: string) {
    let response: Response;
    try {
      response = await fetch(commonsSearchUrl(searchQuery), {
        headers: {
          // Wikimedia requires a descriptive agent and rejects generic ones.
          "User-Agent": COMMONS_USER_AGENT,
          Accept: "application/json",
        },
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        // Next's own fetch cache is bypassed: this route keeps its own, and the
        // upstream result is not something the framework should memoise.
        cache: "no-store",
      });
    } catch (error) {
      const timedOut = error instanceof Error && error.name === "TimeoutError";
      return {
        ok: false as const,
        status: timedOut ? 504 : 502,
        message: timedOut
          ? "The reference library did not answer in time. Check the connection and retry."
          : "The reference library could not be reached from this server. The built-in diagrams still work offline.",
        retryable: true,
      };
    }

    if (!response.ok) {
      if (response.status === 429) {
        return {
          ok: false as const,
          status: 429,
          message: "The reference library is rate limiting requests. Wait a moment and retry.",
          retryable: true,
        };
      }
      return {
        ok: false as const,
        status: 502,
        message: `The reference library returned an error (${response.status}). Retry, or open the source library directly.`,
        retryable: true,
      };
    }

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      return {
        ok: false as const,
        status: 502,
        message:
          "The reference library returned something that was not JSON. Nothing is shown rather than a guess.",
        retryable: true,
      };
    }

    return { ok: true as const, results: parseCommonsPayload(payload, searchQuery) };
  }

  // Try each shaped query in order until one finds something. At most three
  // real searches, and the response reports which one answered.
  const batches: DiagramReference[][] = [];
  let answeredQuery = query;

  for (const [index, candidate] of queries.entries()) {
    const attempt = await searchCommons(candidate);
    if (!attempt.ok) return fail(attempt.status, attempt.message, attempt.retryable);
    if (attempt.results.length > 0) {
      batches.push(attempt.results);
      if (batches.length === 1) answeredQuery = candidate;
      const hasTriedAnAlias = diagramQueryAliases(raw).length === 0 || index >= aliasSearchStart;
      if (hasTriedAnAlias && mergeDiagramReferences(batches).length >= MIN_USEFUL_RESULTS) break;
    }
  }


  const results = mergeDiagramReferences(batches);
  writeCache(key, results, answeredQuery);

  return NextResponse.json(
    {
      provider: DIAGRAM_PROVIDER,
      providerLabel: DIAGRAM_PROVIDER_LABEL,
      query: answeredQuery,
      results,
      cached: false,
      fetchedAt: new Date().toISOString(),
    },
    { headers: { "Cache-Control": "public, max-age=60" } },
  );
}
