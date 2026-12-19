/**
 * External circuit-diagram search.
 *
 * The provider is the **Wikimedia Commons MediaWiki API** — a public, documented,
 * keyless API over a repository of freely licensed technical media. It is used
 * through its search endpoint (`action=query&generator=search`), never by
 * scraping a search-results page, and never through Google or Bing.
 *
 * Why this provider rather than the Adaption model call:
 *
 * - It returns *images*. Adaption's `web_search` tool returns text and citations,
 *   so it can name a page but cannot hand back a picture to display.
 * - It needs no credential, so nothing can leak and no credits are spent.
 * - Every result carries a licence, an author and a permanent source page, which
 *   is exactly what attribution requires.
 *
 * The API's own relevance is only a starting point: a query for "PN junction
 * diode circuit" returns photographs of lab apparatus and PDFs of dissertations.
 * `rankReferences` is the filter that turns those into something a student can
 * use, and it is a pure function so the rules are testable without a network.
 */

export type DiagramProvider = "wikimedia-commons";

export type DiagramReference = {
  /** Stable id: the file title with spaces replaced. */
  id: string;
  /** The file name, without the "File:" prefix. */
  title: string;
  /** The file's own description, stripped of markup. Empty when it has none. */
  description: string;
  /** A displayable thumbnail. */
  imageUrl: string;
  /** The page the image lives on — the original source reference. */
  sourceUrl: string;
  /** The host, for the attribution line. */
  sourceLabel: string;
  /** As the source states it. "Unknown" when the source states nothing. */
  license: string;
  author: string;
  width: number;
  height: number;
  /** Relevance score, so the ordering is inspectable rather than mysterious. */
  score: number;
};

export const DIAGRAM_PROVIDER: DiagramProvider = "wikimedia-commons";
export const DIAGRAM_PROVIDER_LABEL = "Wikimedia Commons";
export const DIAGRAM_PROVIDER_URL = "https://commons.wikimedia.org";

/**
 * How many references one search may return.
 *
 * Six rather than a full page: the browser loads every thumbnail from the
 * provider's host at once, and a burst of eight is enough for Wikimedia to start
 * answering 429. Six still covers the useful variants of a circuit.
 */
export const MAX_REFERENCES = 6;

/** Words that carry no discriminating power in a file title. */
const STOPWORDS = new Set([
  "a",
  "an",
  "the",
  "of",
  "and",
  "or",
  "for",
  "with",
  "to",
  "in",
  "on",
  "experiment",
  "experiments",
  "file",
]);

/**
 * Tokens that identify a *different* circuit or device. If one of these appears
 * in a title that the query did not ask for, the result is demoted: a six-phase
 * rectifier is not the half-wave rectifier the student wanted.
 */
const OFF_TOPIC = [
  "three-phase",
  "three phase",
  "3-phase",
  "3 phase",
  "6 phase",
  "six phase",
  "polyphase",
  "tunnel",
  "gunn",
  "laser",
  "photodiode",
  "photovoltaic",
  "germanium",
  "schottky",
  "varactor",
  "thyristor",
  "scr",
  "mosfet",
  "jfet",
  "igbt",
  "breakdown",
  "zener",
];

/** File names that are equipment photographs rather than drawings. */
const NOT_A_DIAGRAM = ["apparatus", "zoom", "photo", "photograph", "bench", "equipment", "kit"];

/** Useful measurement references that must not be presented as schematics. */
const NOT_A_SCHEMATIC = ["characteristic", "curve", "graph", "plot", "chart", "waveform", "oscillogram", "block diagram"];

const TOPOLOGY_ANCHORS: readonly [RegExp, readonly string[]][] = [
  [/\bzener\b/i, ["zener"]],
  [/\brectifier\b/i, ["rectifier"]],
  [/\binverting\b/i, ["inverting"]],
  [/\bhalf[- ]wave\b/i, ["half-wave", "half wave"]],
  [/\bpn\b|\bjunction\b/i, ["pn", "junction"]],
  [/common[- ]emitter|\bbjt\b/i, ["common-emitter", "common emitter", "transistor", "bjt"]],
  [/\b555\b|astable|monostable/i, ["555", "timer", "multivibrator"]],
  [/r\s*[-–]?\s*2r|ladder\s*dac/i, ["r-2r", "r2r", "ladder", "dac"]],
  [/resonance|\brlc\b/i, ["resonance", "rlc"]],
  [/\brc\b|charging|discharging/i, ["rc", "capacitor", "charging", "discharging"]],
  [/thevenin/i, ["thevenin"]],
  [/norton/i, ["norton"]],
  [/kirchhoff|\bkvl\b|\bkcl\b/i, ["kirchhoff", "kvl", "kcl"]],
];

const TECHNICAL_FOCUS_TERMS = ["regulat", "stabil", "shunt", "load", "supply", "series"];
const ZENER_UNRELATED_TERMS = ["protection", "noise", "equivalent", "forward"];

/** File names that are a symbol or an icon, not a circuit. */
const SYMBOL_ONLY = ["symbol", "icon", "logo"];

/**
 * Query words that describe the *kind* of artefact rather than the circuit.
 * A file matching only these has told us nothing about which circuit it is.
 */
const GENERIC_TERMS = new Set(["circuit", "circuits", "diagram", "schematic"]);

/** Titles that end in a language suffix, other than English. */
const LANGUAGE_SUFFIX = /-(?:ar|bn|ca|cs|da|de|el|es|fa|fi|fr|he|hi|hu|id|it|ja|ko|nl|no|pl|pt|ro|ru|sk|sv|ta|te|th|tr|uk|vi|zh)(?:-[a-z]{2,4})?\.(?:svg|png|jpe?g|gif)$/i;

/** Anything outside the Latin script: the guide is written in English. */
const NON_LATIN = /[^\u0000-\u024f\u2000-\u206f]/;

type QueryAliasGroup = {
  matches: RegExp;
  aliases: readonly string[];
};

/** Technical names that Commons uses for the same laboratory circuit. */
const QUERY_ALIAS_GROUPS: readonly QueryAliasGroup[] = [
  {
    matches: /\bzener\b.*\b(?:characteristic|regulat|stabil)|\b(?:regulat|stabil).*\bzener\b/i,
    aliases: [
      "Zener diode voltage regulator circuit diagram",
      "Zener diode regulated DC power supply schematic",
      "Zener diode shunt voltage regulator circuit",
      "Zener diode reverse bias voltage regulation circuit",
      "Zener diode series resistor load circuit",
      "Zener diode voltage stabilizer circuit schematic",
    ],
  },
  {
    matches: /\binverting\b.*\bamplifier\b|\bamplifier\b.*\binverting\b/i,
    aliases: ["op-amp inverting configuration circuit", "inverting operational amplifier schematic"],
  },
  {
    matches: /\bhalf[- ]wave\b.*\brectifier\b/i,
    aliases: ["single diode half-wave rectifier circuit", "half-wave rectifier diode schematic"],
  },
  {
    matches: /\bpn\b.*\bjunction\b|\bjunction\b.*\bdiode\b/i,
    aliases: ["PN diode forward and reverse bias test circuit", "PN junction diode biasing schematic"],
  },
  {
    matches: /\bcommon[- ]emitter\b|\bbjt\b/i,
    aliases: ["BJT common emitter amplifier circuit", "common emitter transistor schematic"],
  },
  {
    matches: /\brc\b/i,
    aliases: ["RC charging discharging circuit schematic", "RC transient response circuit"],
  },
  {
    matches: /resonance|\brlc\b/i,
    aliases: ["series RLC resonance circuit schematic", "parallel resonance RLC circuit"],
  },
  {
    matches: /\b555\b|astable|monostable/i,
    aliases: ["NE555 astable multivibrator circuit schematic", "NE555 monostable multivibrator circuit schematic"],
  },
  {
    matches: /r\s*[-–]?\s*2r|ladder\s*dac/i,
    aliases: ["R-2R ladder DAC circuit schematic", "digital to analog R-2R ladder circuit"],
  },
  {
    matches: /thevenin/i,
    aliases: ["Thevenin equivalent circuit laboratory schematic"],
  },
  {
    matches: /norton/i,
    aliases: ["Norton equivalent circuit laboratory schematic"],
  },
  {
    matches: /kirchhoff|\bkvl\b|\bkcl\b/i,
    aliases: ["Kirchhoff laws electrical network circuit schematic"],
  },
];

/** Return the technical alternatives applicable to one experiment/query. */
export function diagramQueryAliases(experimentTitle: string): string[] {
  const aliases: string[] = [];
  for (const group of QUERY_ALIAS_GROUPS) {
    if (group.matches.test(experimentTitle)) aliases.push(...group.aliases);
  }
  return aliases;
}

/**
 * Split a file title into searchable words.
 *
 * The extension is dropped first. Leaving it in made "png" a token, and "pn"
 * then matched it — which is how a Russian bridge-circuit file ranked first for
 * "PN junction diode".
 */
function tokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/\.(svg|png|jpe?g|gif|webp|tiff?)$/i, " ")
    .replace(/[^a-z0-9+.\s-]/g, " ")
    .split(/[\s-]+/)
    .filter((token) => token.length > 1 && !STOPWORDS.has(token));
}

/**
 * Whether one file word answers one query word.
 *
 * Exact equality, plus the plural/derivative cases that are genuinely the same
 * word ("rectifier" / "rectifiers", "wave" / "waveforms"). A short word such as
 * "pn" only matches itself, so it cannot be swallowed by a longer unrelated one.
 */
function tokenMatches(token: string, term: string): boolean {
  if (token === term) return true;
  if (term.length >= 4 && token.startsWith(term)) return true;
  if (token.length >= 4 && term.startsWith(token)) return true;
  let commonPrefix = 0;
  while (commonPrefix < token.length && commonPrefix < term.length && token[commonPrefix] === term[commonPrefix]) {
    commonPrefix += 1;
  }
  if (commonPrefix >= 6) return true;
  return false;
}


function stripMarkup(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** The clauses of a title joined by "and" / "&". */
function clausesOf(title: string): string[] {
  return title
    .split(/\s+(?:and|&)\s+/i)
    .map((clause) => clause.trim())
    .filter((clause) => clause.length > 0);
}

/** Shape one clause into a query: clean it, singularise it, add the suffix. */
function shapeQuery(clause: string, suffix: string, configuration?: string): string {
  const base = clause
    .replace(/\b(characteristics?|experiment|study|measurement of)\b/gi, " ")
    // Singularise the head noun: Commons file names are usually singular.
    .replace(/\b([A-Za-z]{4,})s\b$/, "$1")
    .replace(/\s+/g, " ")
    .trim();

  // A phrase that already says what kind of artefact it wants is left alone, so
  // a student's own wording is not turned into "circuit circuit".
  const wantsKind = /\b(circuits?|schematics?|diagrams?|characteristics?)\b/i.test(base);

  const parts = [base.length > 0 ? base : clause.trim()];
  if (configuration && configuration.trim().length > 0) parts.push(configuration.trim());
  if (!wantsKind) parts.push(suffix);

  return parts.join(" ").replace(/\s+/g, " ").trim();
}

/** Circuit-reference searches always ask for a schematic, never a measurement plot. */
function suffixFor(): "circuit" {
  return "circuit";
}

/**
 * Turn an experiment name into the primary search phrase.
 *
 * The suffix follows the experiment rather than being fixed. A characteristics
 * experiment — "PN Junction Diode Characteristics" — is answered by a V–I curve,
 * and asking Commons for a "circuit" returns dissertations and datasheet scans
 * instead. A configuration experiment — a rectifier, an amplifier, an RC
 * transient — is answered by a schematic, and asking for a "characteristic"
 * misses it. Both shapes were measured against the live API before being chosen.
 *
 * A title joined by "and" names two configurations of one device — "Half-Wave
 * and Full-Wave Rectifiers". The last clause carries the head noun Commons
 * indexes, and searching the whole conjunction returns one unrelated schematic.
 */
export function diagramQuery(experimentTitle: string, configuration?: string): string {
  const clauses = clausesOf(experimentTitle);
  const head = clauses[clauses.length - 1] ?? experimentTitle;
  return shapeQuery(head, suffixFor(), configuration);
}

/**
 * The queries tried, in order, until one of them finds something.
 *
 * Three real searches at most, and each is a different question about the same
 * experiment:
 *
 * 1. the head clause — best for "Half-Wave and Full-Wave Rectifiers";
 * 2. the leading clause — best when the device name comes first, as in "Zener
 *    Diode Characteristics and Voltage Regulation", where the trailing clause
 *    is a topic rather than a device;
 * 3. the characteristic — best when the repository holds a curve but no
 *    schematic, as for "PN Junction Diode".
 *
 * The route reports which query produced the results, so a fallback is never
 * presented as the first query's answer.
 */
export function diagramQueries(experimentTitle: string, configuration?: string): string[] {
  const suffix = suffixFor();
  const clauses = clausesOf(experimentTitle);
  const candidates = [
    diagramQuery(experimentTitle, configuration),
    clauses.length > 1 ? shapeQuery(clauses[0], suffix, configuration) : "",
    ...diagramQueryAliases(experimentTitle),
  ];

  const seen = new Set<string>();
  const ordered: string[] = [];
  for (const candidate of candidates) {
    const key = candidate.toLowerCase();
    if (candidate.length === 0 || seen.has(key)) continue;
    seen.add(key);
    ordered.push(candidate);
  }
  return ordered;
}

/** Combine progressive search batches, retaining the strongest duplicate. */
export function mergeDiagramReferences(
  batches: readonly (readonly DiagramReference[])[],
): DiagramReference[] {
  const merged = new Map<string, DiagramReference>();
  for (const batch of batches) {
    for (const reference of batch) {
      const key = reference.sourceUrl.toLowerCase() || reference.id.toLowerCase();
      const previous = merged.get(key);
      if (!previous || reference.score > previous.score) merged.set(key, reference);
    }
  }
  return [...merged.values()]
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, MAX_REFERENCES);
}

/**
 * The last-resort query: the characteristic rather than the circuit.
 *
 * A student who types "PN Junction Diode" into the box gets a circuit query,
 * and Commons has no schematic for it — but it does hold the V–I characteristic,
 * which is the reference that experiment actually needs.
 */
export function characteristicQuery(experimentTitle: string): string {
  const base = experimentTitle
    .replace(/\b(characteristics?|experiment|study|measurement of|circuit)\b/gi, " ")
    .replace(/\s+/g, " ")

    .trim();
  return `${base.length > 0 ? base : experimentTitle.trim()} characteristic`;
}


/** The raw shape one MediaWiki page takes, as far as this module cares. */
type CommonsPage = {
  title?: unknown;
  imageinfo?: unknown;
};

/**
 * Score one candidate against the query.
 *
 * Positive contributions: query terms in the title (strong) and in the
 * description (weak), plus a nudge for words that say "this is a drawing".
 * Negative contributions: a topology or device the query did not ask for, and a
 * non-English file name.
 */
export function scoreReference(
  candidate: { title: string; description: string },
  query: string,
): number {
  const queryTerms = tokens(query);
  if (queryTerms.length === 0) return 0;

  const titleTerms = tokens(candidate.title);
  const descriptionTerms = tokens(candidate.description);
  const titleText = candidate.title.toLowerCase();

  let score = 0;
  let titleMatches = 0;
  let genericTitleMatches = 0;
  let descriptionMatches = 0;

  for (const term of queryTerms) {
    const inTitle = titleTerms.some((token) => tokenMatches(token, term));
    const inDescription = descriptionTerms.some((token) => tokenMatches(token, term));
    if (inTitle) {
      score += 3;
      titleMatches += 1;
      if (GENERIC_TERMS.has(term)) genericTitleMatches += 1;
    } else if (inDescription) {
      score += 1;
      descriptionMatches += 1;
    }
  }

  // The title has to carry the result, and it has to carry a *specific* word
  // from it. Matching only "circuit" is how a valley-fill schematic, whose
  // description mentioned a half-wave rectifier, outranked the rectifier
  // itself — so a generic match alone does not qualify a file.
  if (titleMatches === 0) return 0;
  if (genericTitleMatches === titleMatches) return 0;


  // And the result has to be about at least a third of what was asked for.
  const matched = titleMatches + Math.min(descriptionMatches, titleMatches);
  if (matched / queryTerms.length < 1 / 3) return 0;

  if (/circuit|schematic/.test(titleText)) score += 2;
  if (/characteristic|curve/.test(titleText)) score += 1;

  for (const offTopic of OFF_TOPIC) {
    if (titleText.includes(offTopic) && !query.toLowerCase().includes(offTopic)) return 0;
  }
  const descriptionText = candidate.description.toLowerCase();
  if (
    NOT_A_DIAGRAM.some((word) => titleText.includes(word) || descriptionText.includes(word))
  ) return 0;
  if (NOT_A_SCHEMATIC.some((word) => titleText.includes(word))) return 0;
  for (const [queryAnchor, candidateAnchors] of TOPOLOGY_ANCHORS) {
    if (queryAnchor.test(query) && !candidateAnchors.some((anchor) => titleText.includes(anchor) || descriptionText.includes(anchor))) {
      return 0;
    }
  }
  for (const term of TECHNICAL_FOCUS_TERMS) {
    if (query.includes(term) && (titleText.includes(term) || descriptionText.includes(term))) score += 6;
  }
  if (query.includes("zener")) {
    for (const term of ZENER_UNRELATED_TERMS) {
      if (titleText.includes(term) && !query.includes(term)) return 0;
    }
  }
  if (SYMBOL_ONLY.some((word) => titleText.includes(word))) score -= 6;
  if (NON_LATIN.test(candidate.title) || LANGUAGE_SUFFIX.test(candidate.title)) return 0;

  return score;

}

function asRecord(value: unknown): Record<string, unknown> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function asNumber(value: unknown): number {
  return typeof value === "number" && Number.isFinite(value) ? value : 0;
}

/**
 * Turn one API payload into displayable references.
 *
 * Everything is validated here rather than in the component: a result with no
 * image URL or no source page is dropped, because a card that cannot show the
 * picture and cannot link to where it came from has nothing to offer a student.
 */
export function parseCommonsPayload(
  payload: unknown,
  query: string,
  limit = MAX_REFERENCES,
): DiagramReference[] {
  const root = asRecord(payload);
  const queryBlock = asRecord(root?.query);
  const pages = Array.isArray(queryBlock?.pages) ? (queryBlock.pages as CommonsPage[]) : [];

  const seen = new Set<string>();
  const scored: DiagramReference[] = [];

  for (const page of pages) {
    const title = asString(page.title);
    if (title.length === 0) continue;

    const info = Array.isArray(page.imageinfo) ? asRecord(page.imageinfo[0]) : null;
    if (!info) continue;

    const mime = asString(info.mime);
    if (!mime.startsWith("image/")) continue;
    if (mime === "image/svg+xml" && asString(info.thumburl).length === 0) {
      // An SVG with no rendered thumbnail cannot be displayed as an <img>.
      continue;
    }

    const imageUrl = asString(info.thumburl) || asString(info.url);
    const sourceUrl = asString(info.descriptionurl);
    if (imageUrl.length === 0 || sourceUrl.length === 0) continue;

    const metadata = asRecord(info.extmetadata) ?? {};
    const description = stripMarkup(asRecord(metadata.ImageDescription)?.value);
    const license = stripMarkup(asRecord(metadata.LicenseShortName)?.value) || "See source page";
    const author = stripMarkup(asRecord(metadata.Artist)?.value) || "Not stated at source";

    const display = title.replace(/^File:/i, "");
    // A symbol or an icon is never the circuit the experiment is wired from.
    if (SYMBOL_ONLY.some((word) => display.toLowerCase().includes(word))) continue;
    const key = display.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    // A photograph of a piece of equipment is not a circuit diagram. Line art
    // arrives as SVG or PNG; JPEG is almost always a camera image, so it is
    // demoted rather than excluded — a few scanned schematics are JPEGs.
    const score =
      scoreReference({ title: display, description }, query) -
      (mime === "image/jpeg" ? 4 : 0);
    if (score <= 0) continue;
    scored.push({
      id: display.replace(/\s+/g, "_"),
      title: display,
      description: description.slice(0, 240),
      imageUrl,
      sourceUrl,
      sourceLabel: DIAGRAM_PROVIDER_LABEL,
      license,
      author: author.slice(0, 120),
      width: asNumber(info.width),
      height: asNumber(info.height),
      score,
    });
  }

  return scored.sort((a, b) => b.score - a.score || a.title.localeCompare(b.title)).slice(0, limit);
}

/** The URL the route calls. Exported so a test can assert its parameters. */
export function commonsSearchUrl(query: string): string {
  const url = new URL("https://commons.wikimedia.org/w/api.php");
  url.searchParams.set("action", "query");
  url.searchParams.set("format", "json");
  url.searchParams.set("formatversion", "2");
  url.searchParams.set("generator", "search");
  url.searchParams.set("gsrsearch", query);
  url.searchParams.set("gsrnamespace", "6");
  // Asked for more than is displayed: the ranking throws most of them away.
  url.searchParams.set("gsrlimit", "20");
  url.searchParams.set("prop", "imageinfo");
  url.searchParams.set("iiprop", "url|size|mime|extmetadata");
  url.searchParams.set("iiurlwidth", "720");
  return url.toString();
}

/** Requests must identify themselves; Wikimedia rejects anonymous generic agents. */
export const COMMONS_USER_AGENT =
  "LabReadyAI/0.1 (engineering education; circuit reference lookup)";
