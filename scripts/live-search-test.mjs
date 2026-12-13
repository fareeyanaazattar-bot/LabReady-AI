/**
 * Live external-search test (Part 9).
 *
 * Calls the real Wikimedia Commons API through the same functions the route
 * uses — `commonsSearchUrl` and `parseCommonsPayload` — so a pass here means the
 * shipped code path works against the live service, not against a fixture.
 *
 * Two query shapes are covered for each experiment, because the panel can be
 * driven either way: the experiment title the UI sends, and the phrase a student
 * types into the box.
 *
 * Run: node --require ./tests/support/resolve-alias.cjs scripts/live-search-test.mjs
 */

import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const {
  commonsSearchUrl,
  parseCommonsPayload,
  diagramQuery,
  characteristicQuery,
  COMMONS_USER_AGENT,
} = require("../.test-dist/lib/circuits/diagram-search.js");

const CASES = [
  { label: "PN Junction Diode", title: "PN Junction Diode Characteristics", typed: "PN Junction Diode" },
  { label: "Zener Diode", title: "Zener Diode Characteristics", typed: "Zener Diode" },
  { label: "Half Wave Rectifier", title: "Half-Wave and Full-Wave Rectifiers", typed: "Half Wave Rectifier" },
  { label: "Full Wave Rectifier", title: "Half-Wave and Full-Wave Rectifiers", typed: "Full Wave Rectifier" },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let failures = 0;

function check(name, condition, detail) {
  if (condition) {
    console.log(`  PASS  ${name}${detail ? ` — ${detail}` : ""}`);
  } else {
    failures += 1;
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ""}`);
  }
}

/**
 * Fetch an image the way a browser would.
 *
 * Wikimedia rate-limits bursts of anonymous requests, so a single 429 says
 * nothing about whether the URL is displayable. The test waits and retries once,
 * and reports how many attempts it took rather than hiding the retry.
 */
async function fetchImage(url) {
  let attempts = 0;
  for (let wait = 500; wait <= 4000; wait *= 2) {
    attempts += 1;
    const response = await fetch(url, {
      headers: {
        "User-Agent": COMMONS_USER_AGENT,
        Accept: "image/*",
        Referer: "http://localhost:3106/",
      },
      signal: AbortSignal.timeout(20000),
    });
    const type = response.headers.get("content-type") ?? "";
    if (response.ok && type.startsWith("image/")) {
      return { ok: true, status: response.status, type, attempts };
    }
    if (response.status !== 429) {
      return { ok: false, status: response.status, type, attempts };
    }
    await sleep(wait);
  }
  return { ok: false, status: 429, type: "rate limited", attempts };
}

async function search(query) {
  const response = await fetch(commonsSearchUrl(query), {
    headers: { "User-Agent": COMMONS_USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) return { ok: false, status: response.status, results: [] };
  const payload = await response.json();
  return { ok: true, status: response.status, results: parseCommonsPayload(payload, query) };
}

for (const testCase of CASES) {
  const uiQuery = diagramQuery(testCase.title);
  console.log(`\n=== ${testCase.label}`);
  console.log(`    UI query: "${uiQuery}"`);

  const ui = await search(uiQuery);
  check("upstream responds 200", ui.ok, `HTTP ${ui.status}`);
  check("at least one relevant reference", ui.results.length > 0, `${ui.results.length} kept`);

  for (const reference of ui.results.slice(0, 3)) {
    console.log(`    - ${reference.title}  [score ${reference.score}] ${reference.license}`);
    console.log(`      ${reference.sourceUrl}`);
  }

  if (ui.results[0]) {
    const source = await fetch(ui.results[0].sourceUrl, {
      headers: { "User-Agent": COMMONS_USER_AGENT },
      signal: AbortSignal.timeout(20000),
    });
    check("top result's source page opens", source.ok, `HTTP ${source.status}`);

    const image = await fetchImage(ui.results[0].imageUrl);
    check(
      "top result's image is displayable",
      image.ok,
      `HTTP ${image.status} ${image.type}${image.attempts > 1 ? ` after ${image.attempts} attempts` : ""}`,
    );

    const titleTerms = ui.results[0].title.toLowerCase();
    check(
      "top result matches the experiment",
      testCase.label
        .toLowerCase()
        .split(/\s+/)
        .filter((word) => word.length > 3)
        .some((word) => titleTerms.includes(word)),
      ui.results[0].title,
    );
  }

  check(
    "every result carries attribution",
    ui.results.every((reference) => reference.license && reference.author && reference.sourceUrl),
    `${ui.results.length} checked`,
  );

  // The phrase a student types, including the route's fallback when the first
  // query finds nothing.
  await sleep(1200);
  const typedQuery = diagramQuery(testCase.typed);
  let typed = await search(typedQuery);
  let answered = typedQuery;
  if (typed.results.length === 0) {
    answered = characteristicQuery(testCase.typed);
    await sleep(800);
    typed = await search(answered);
  }
  console.log(`    typed query: "${typedQuery}" → ${typed.results.length} kept${answered !== typedQuery ? ` (fell back to "${answered}")` : ""}`);
  check("student-typed phrase also finds a reference", typed.results.length > 0, `${typed.results.length} kept`);

  await sleep(1200);
}

console.log(`\nTOTAL ${failures === 0 ? "all checks passed" : `${failures} failed`}`);
process.exitCode = failures === 0 ? 0 : 1;
