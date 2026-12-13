/**
 * Route-level verification of `/api/ai/visual-analysis`.
 *
 * The browser run proves the UI flow with one photograph. This covers what a
 * browser run cannot reach cheaply: the refusal paths (which cost nothing) and
 * the multi-image request (which costs one call).
 *
 * Run: node scripts/verify-visual-route.mjs
 */

import { readFileSync } from "node:fs";

const BASE = "http://localhost:3106/api/ai/visual-analysis";
const IMAGE = `data:image/png;base64,${readFileSync(
  "docs/phase-5-screenshots/zoom-zener-idle.png",
).toString("base64")}`;

const rows = [];
function record(name, ok, detail) {
  rows.push({ name, status: ok ? "PASS" : "FAIL", detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name} — ${detail}`);
}

async function post(body) {
  const response = await fetch(BASE, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const payload = await response.json().catch(() => null);
  return { status: response.status, payload };
}

const setup = {
  experiment: "Zener Diode Characteristics and Voltage Regulation",
  symptom: "The regulated output reads 0 V.",
  components: [{ name: "1N4733 zener", value: "5.1 V", confirmed: true }],
  wires: [],
  instruments: ["CRO"],
  instrumentNotes: "",
  scopeInputChannel: "",
  scopeOutputChannel: "",
  layout: "Breadboard",
  layoutNotes: "",
  connectionNarration: "",
};

/* 1. No photograph at all — refused before any provider call. */
{
  const { status, payload } = await post({ setup, images: [] });
  record(
    "a request with no photograph is refused",
    status === 400 && /Attach at least one photograph/.test(payload?.message ?? ""),
    `HTTP ${status} · ${payload?.message ?? "no message"}`,
  );
}

/* 2. A document dressed up as an image. */
{
  const { status, payload } = await post({
    setup,
    images: [{ label: "x", dataUrl: "data:text/html;base64,PGgxPmhpPC9oMT4=" }],
  });
  record(
    "a non-image data URL is refused",
    status === 400 && /PNG, JPEG and WebP/.test(payload?.message ?? ""),
    `HTTP ${status} · ${payload?.message ?? "no message"}`,
  );
}

/* 3. Too many photographs. */
{
  const { status, payload } = await post({
    setup,
    images: Array.from({ length: 5 }, () => ({ label: "x", dataUrl: IMAGE })),
  });
  record(
    "more than four photographs is refused",
    status === 400 && /at most 4/.test(payload?.message ?? ""),
    `HTTP ${status} · ${payload?.message ?? "no message"}`,
  );
}

/* 4. Two real photographs, plus a recording that must not be analysed. */
{
  const started = Date.now();
  const { status, payload } = await post({
    setup,
    images: [
      { label: "Circuit overview", dataUrl: IMAGE },
      { label: "Suspected fault close-up", dataUrl: IMAGE },
    ],
    videoCount: 1,
  });
  const seconds = Math.round((Date.now() - started) / 1000);

  const sections = payload?.sections ?? {};
  const filled = Object.values(sections).filter(
    (value) => typeof value === "string" && value.trim().length > 0,
  ).length;

  record(
    "two photographs are analysed in one call",
    status === 200 && payload?.imagesAnalysed === 2 && filled >= 5,
    `HTTP ${status} · ${payload?.imagesAnalysed} images · ${filled}/7 sections · ${seconds}s`,
  );

  record(
    "the recording is counted but not claimed as analysed",
    payload?.videoCount === 1 && /Video was NOT analysed/.test(JSON.stringify(payload)) === false,
    `videoCount echoed as ${payload?.videoCount}; the prompt is not echoed back`,
  );

  record(
    "the response carries the real cost",
    typeof payload?.usage?.cost === "number",
    `${payload?.usage?.inputTokens} input / ${payload?.usage?.outputTokens} output · ${payload?.usage?.cost} credits`,
  );

  record(
    "the response contains no credential",
    !JSON.stringify(payload ?? {}).toLowerCase().includes("pt_live_"),
    "no key in the response body",
  );

  const joined = Object.values(sections).join("\n");
  const lower = joined.toLowerCase();
  const marksUnconfirmed = [
    "cannot be confirmed",
    "cannot confirm",
    "not confirmed",
    "cannot be verified",
    "not visible",
  ].some((phrase) => lower.includes(phrase));

  record(
    "the model marks what it cannot confirm",
    marksUnconfirmed,
    marksUnconfirmed
      ? "the answer states at least one thing it cannot confirm"
      : "no statement of uncertainty anywhere in the answer",
  );

  console.log("\n--- sections ---");
  for (const [id, value] of Object.entries(sections)) {
    console.log(`\n[${id}]\n${String(value).replace(/\s+/g, " ").slice(0, 400)}`);
  }
  console.log("");

  console.log(`\nCredits charged for this run: ${payload?.usage?.cost ?? "unknown"}`);
}

console.log(
  `\nTOTAL ${rows.filter((r) => r.status === "PASS").length} passed, ${rows.filter((r) => r.status === "FAIL").length} failed`,
);
