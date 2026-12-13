/**
 * Minimal end-to-end live inference test for LabReady AI.
 *
 * SAFETY / HONESTY CONTRACT
 *  - The API key is read from .env.local and is never printed or written.
 *  - Every line printed comes from a real HTTP response; nothing is simulated.
 *  - It makes a small, fixed number of inference calls and records the cost the
 *    provider reports for each one.
 *
 * USAGE
 *   node scripts/live-test.mjs          # route calls: the two questions + context
 *   node scripts/live-test.mjs raw      # one direct provider call, raw annotation dump
 *
 * The `raw` mode exists only to inspect the annotation shape that the app drops.
 * It uses the compiled `buildChatRequest`, so the request body is byte-identical
 * to the one `POST /api/ai/chat` sends.
 */

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

const APP = "http://localhost:3000";
const ADAPTION_BASE_URL = "https://api.prod.adaptionlabs.ai/api/v1";

const Q1 = "Explain high-pass and low-pass filters.";
const Q2 = "What is the cutoff frequency of an RC low-pass filter?";
const Q3 = "If I double R in that same filter, what happens to the cutoff frequency?";

const results = [];

function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  for (const rawLine of readFileSync(path, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = value;
  }
}

async function getJson(path) {
  const started = Date.now();
  const res = await fetch(`${APP}${path}`, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(30_000),
  });
  const raw = await res.text();
  let json = null;
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ms: Date.now() - started, json, raw };
}

async function postJson(path, body, timeoutMs = 120_000) {
  const started = Date.now();
  const res = await fetch(`${APP}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  });
  const raw = await res.text();
  let json = null;
  try {
    json = raw ? JSON.parse(raw) : null;
  } catch {
    json = null;
  }
  return { status: res.status, ms: Date.now() - started, json, raw };
}

/** Every word in the answer that mentions the unrelated topics we are watching for. */
function contamination(text) {
  const hits = [];
  for (const term of ["rectif", "amplifier", "emitter", "zener", "bypass"]) {
    const re = new RegExp(`\\w*${term}\\w*`, "gi");
    const found = text.match(re);
    if (found) hits.push(...found.map((word) => word.toLowerCase()));
  }
  return [...new Set(hits)];
}

function record(label, question, result) {
  const body = result.json ?? {};
  const text = typeof body.text === "string" ? body.text : "";
  const entry = {
    label,
    question,
    httpStatus: result.status,
    ms: result.ms,
    live: body.live ?? null,
    responseId: body.responseId ?? null,
    usage: body.usage ?? null,
    sources: body.sources ?? null,
    incomplete: body.incomplete ?? null,
    note: body.note ?? null,
    error: body.error ?? null,
    message: body.message ?? null,
    text,
    contamination: contamination(text),
  };
  results.push(entry);

  console.log("\n" + "=".repeat(76));
  console.log(label);
  console.log(`question    : ${question}`);
  console.log(`http        : ${entry.httpStatus}  (${entry.ms} ms)`);
  console.log(`live        : ${entry.live}`);
  console.log(`responseId  : ${entry.responseId ?? "(none)"}`);
  console.log(
    `usage       : in=${entry.usage?.inputTokens ?? "?"} out=${entry.usage?.outputTokens ?? "?"} cost=${entry.usage?.cost ?? "?"}`,
  );
  console.log(`sources     : ${Array.isArray(entry.sources) ? entry.sources.length : 0}`);
  for (const source of entry.sources ?? []) {
    console.log(`              - ${source.title} <${source.url}>`);
  }
  console.log(`incomplete  : ${entry.incomplete ?? "(no)"}`);
  console.log(`error       : ${entry.error ?? "(none)"}${entry.message ? ` — ${entry.message}` : ""}`);
  console.log(`unrelated   : ${entry.contamination.length > 0 ? entry.contamination.join(", ") : "(none)"}`);
  console.log("-".repeat(76));
  console.log(text.length > 0 ? text : "(no answer text)");
  console.log("=".repeat(76));

  return entry;
}

/* -------------------------------------------------------------------------- */
/* Mode 1: the app's own route                                                 */
/* -------------------------------------------------------------------------- */

async function routeMode() {
  console.log("LabReady AI — live inference test through POST /api/ai/chat");
  console.log("No key is printed. Every value below comes from a real response.");

  const status = await getJson("/api/ai/status");
  console.log(`\nGET /api/ai/status → ${status.status} (${status.ms} ms)`);
  console.log(`configured : ${status.json?.configured}`);
  console.log(`model      : ${status.json?.model}`);
  console.log(`webSearch  : ${status.json?.webSearch}`);
  if (status.json?.fileSearch) {
    console.log(`fileSearch : ${JSON.stringify(status.json.fileSearch)}`);
  }

  // The local engine must refuse both questions, or the model is never asked.
  try {
    const { answerQuestion } = require("../.test-dist/lib/assistant/answer.js");
    console.log("\nLocal engine decision (the gate before any model call):");
    for (const question of [Q1, Q2, Q3]) {
      const answer = answerQuestion(question);
      console.log(
        `  ${answer.unresolved === true ? "ESCALATES" : "ANSWERS  "}  intent=${answer.intent}  ${question}`,
      );
      console.log(`             headline: ${answer.headline}`);
    }
  } catch (error) {
    console.log(`\nLocal engine check skipped: ${error instanceof Error ? error.message : error}`);
  }

  const first = await postJson("/api/ai/chat", { messages: [{ role: "user", content: Q1 }] });
  const a1 = record("Question 1 — filters", Q1, first);

  // The transcript the UI would send for the second turn: question, its answer,
  // then the new question. This is what "preserve conversation context" means
  // here — the provider stores nothing (`store: false`), so context can only
  // come from the transcript.
  const second = await postJson("/api/ai/chat", {
    messages: [
      { role: "user", content: Q1 },
      { role: "assistant", content: a1.text },
      { role: "user", content: Q2 },
    ],
  });
  const a2 = record("Question 2 — RC cutoff frequency (with turn 1 as context)", Q2, second);

  // A follow-up that is meaningless without the previous turns. If the model
  // answers this correctly, context really is reaching it.
  const third = await postJson("/api/ai/chat", {
    messages: [
      { role: "user", content: Q1 },
      { role: "assistant", content: a1.text },
      { role: "user", content: Q2 },
      { role: "assistant", content: a2.text },
      { role: "user", content: Q3 },
    ],
  });
  record("Context check — follow-up that depends on the previous turns", Q3, third);

  const totals = results.reduce(
    (sum, entry) => ({
      input: sum.input + (entry.usage?.inputTokens ?? 0),
      output: sum.output + (entry.usage?.outputTokens ?? 0),
      cost: sum.cost + (entry.usage?.cost ?? 0),
    }),
    { input: 0, output: 0, cost: 0 },
  );

  console.log("\n" + "#".repeat(76));
  console.log(`TOTAL  input=${totals.input} tokens  output=${totals.output} tokens  cost=${totals.cost}`);
  console.log("#".repeat(76));
}

/* -------------------------------------------------------------------------- */
/* Mode 2: one direct provider call, to see the annotations the app drops       */
/* -------------------------------------------------------------------------- */

async function rawMode() {
  const key = (process.env.ADAPTION_API_KEY ?? "").trim();
  if (!key) {
    console.log("ADAPTION_API_KEY is not set.");
    return;
  }

  const { buildChatRequest, ASSISTANT_INSTRUCTIONS } = require("../.test-dist/lib/ai/adaption.js");
  const { resolveAiConfig } = require("../.test-dist/lib/ai/config.js");

  const config = resolveAiConfig(process.env);
  const body = buildChatRequest({
    model: config.model,
    messages: [{ role: "user", content: Q2 }],
    instructions: ASSISTANT_INSTRUCTIONS,
    tools: {
      webSearch: config.webSearch,
      datasetIds: config.datasetId ? [config.datasetId] : [],
    },
    metadata: { app: "labready-ai", surface: "assistant" },
  });

  console.log("Direct provider call — request body shape (no key):");
  console.log(
    JSON.stringify(
      {
        ...body,
        instructions: `[${String(body.instructions).length} chars]`,
        input: body.input,
      },
      null,
      2,
    ),
  );

  const started = Date.now();
  const res = await fetch(`${ADAPTION_BASE_URL}/responses`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(120_000),
  });
  const raw = await res.text();
  console.log(`\nHTTP ${res.status} (${Date.now() - started} ms)`);

  let payload = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    payload = null;
  }

  if (!payload) {
    console.log(`unparseable body: ${raw.slice(0, 800)}`);
    return;
  }

  console.log(`\nusage       : ${JSON.stringify(payload.usage)}`);
  console.log(`output_text : ${(payload.output_text ?? "").slice(0, 2000)}`);

  // Every annotation, whatever its type, with the item and content kind it sat on.
  console.log("\n--- annotations (raw) ---");
  let count = 0;
  for (const [i, item] of (Array.isArray(payload.output) ? payload.output : []).entries()) {
    for (const [j, part] of (Array.isArray(item?.content) ? item.content : []).entries()) {
      const annotations = Array.isArray(part?.annotations) ? part.annotations : [];
      if (annotations.length === 0) continue;
      for (const annotation of annotations) {
        count += 1;
        console.log(`output[${i}].content[${j}] type=${part?.type}`);
        console.log(`  ${JSON.stringify(annotation)}`);
      }
    }
  }
  if (count === 0) console.log("(none)");

  console.log("\n--- output item types ---");
  for (const [i, item] of (Array.isArray(payload.output) ? payload.output : []).entries()) {
    console.log(
      `output[${i}] type=${item?.type} keys=${Object.keys(item ?? {}).join(",")}` +
        (item?.type === "file_search_call" ? ` status=${item?.status}` : ""),
    );
  }

  writeFileSync(
    "scripts/live-test-raw.json",
    JSON.stringify(payload, null, 2),
    "utf8",
  );
  console.log("\nRaw payload saved to scripts/live-test-raw.json");
}

async function main() {
  loadEnvLocal();
  const mode = process.argv[2];

  if (mode === "raw") {
    await rawMode();
  } else if (mode === "verify") {
    // One call, to confirm the route now returns the dataset citations it used
    // to drop. Nothing else is exercised here.
    const result = await postJson("/api/ai/chat", {
      messages: [{ role: "user", content: Q2 }],
    });
    const body = result.json ?? {};
    console.log(`POST /api/ai/chat → ${result.status} (${result.ms} ms)`);
    console.log(`live      : ${body.live}`);
    console.log(`usage     : ${JSON.stringify(body.usage)}`);
    console.log(`sources   : ${JSON.stringify(body.sources)}`);
    console.log(`citations : ${JSON.stringify(body.citations)}`);
    console.log("-".repeat(76));
    console.log((body.text ?? body.message ?? "").slice(0, 1200));
  } else {
    await routeMode();
    writeFileSync("scripts/live-test-results.json", JSON.stringify(results, null, 2), "utf8");
    console.log("\nFull results saved to scripts/live-test-results.json");
  }
}

main().catch((error) => {
  console.error("Live test crashed:", error instanceof Error ? error.stack : error);
  process.exitCode = 1;
});
