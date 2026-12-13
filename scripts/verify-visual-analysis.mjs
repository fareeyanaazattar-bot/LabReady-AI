/**
 * End-to-end verification of the AI visual analysis workflow.
 *
 * Drives the real app in headless Chrome and makes **one real provider call**, so
 * it costs a fraction of a credit. Every assertion reads the rendered DOM or the
 * network, so a pass means the photograph actually travelled and an answer
 * actually came back.
 *
 * Run: node scripts/verify-visual-analysis.mjs
 */

import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";

const BASE = "http://localhost:3106";
const SHOTS = "docs/phase-7-screenshots";
const UPLOAD = "docs/phase-5-screenshots/zoom-series-current.png";
mkdirSync(SHOTS, { recursive: true });

const rows = [];
function record(area, name, ok, detail) {
  rows.push({ area, name, status: ok ? "PASS" : "FAIL", detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${area} · ${name} — ${detail}`);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 1100 } });
const page = await context.newPage();

const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));

/** Every POST that actually left the browser for the analysis route. */
const analysisCalls = [];
page.on("request", (request) => {
  if (request.method() !== "POST" || !request.url().includes("/api/ai/visual-analysis")) return;
  let body = null;
  try {
    body = request.postDataJSON();
  } catch {
    body = null;
  }
  analysisCalls.push({ body });
});

const symptomText = "The regulated output sits at 0 V even though the input is 12 V.";
const narrationText = "Zener cathode to the load node, anode to the supply return rail.";
const instrumentNote = "Bench CRO, channels labelled CH1 and CH2 on the front panel.";

try {
  /* ------------------------------------------------------------------------ */
  /* 1. Walk the existing guided setup to the evidence step                   */
  /* ------------------------------------------------------------------------ */

  await page.goto(`${BASE}/troubleshoot`, { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Photo \/ video setup/ }).click();

  record(
    "privacy",
    "the badge no longer claims media stays in the browser",
    (await page.getByText("Media stays local until you submit").count()) === 1 &&
      (await page.getByText("Media stays in this browser").count()) === 0,
    "badge reads 'Media stays local until you submit'",
  );

  await page.getByLabel("Experiment or circuit").selectOption("zener-diode");
  await page.getByRole("button", { name: /^Continue$/ }).click();

  // Step 2 — components actually on the bench.
  const firstComponent = page.locator("ul li input[type=checkbox]").first();
  await firstComponent.check();
  await page.getByRole("button", { name: /^Continue$/ }).click();

  // Step 3 — wire mapping: leave the roles unconfirmed, as a student would.
  await page.getByRole("button", { name: /^Continue$/ }).click();

  // Step 4 — instruments actually in use.
  await page.locator("label", { hasText: "CRO" }).first().locator("input[type=checkbox]").check();
  await page.getByLabel(/Model, terminal labels, and cable connections/).fill(instrumentNote);
  await page.getByLabel("Scope channel on input").fill("CH1");
  await page.getByLabel("Scope channel on output").fill("CH2");
  await page.getByRole("button", { name: /^Continue$/ }).click();

  // Step 5 — physical layout.
  await page.getByLabel("Physical layout", { exact: true }).selectOption("Breadboard");
  await page
    .locator("label", { hasText: "I reviewed the physical layout" })
    .locator("input[type=checkbox]")
    .check();
  await page.getByRole("button", { name: /^Continue$/ }).click();

  // Step 6 — narration, the new optional symptom, and safety.
  await page.getByLabel("Confirmed connections / uncertain points").fill(narrationText);
  const symptomField = page.getByLabel(/What is going wrong\? \(optional\)/);
  record(
    "setup",
    "the optional symptom field exists in the existing review step",
    (await symptomField.count()) === 1,
    "found 'What is going wrong? (optional)'",
  );
  await symptomField.fill(symptomText);

  const safety = page.locator("label", { hasText: "I have read this reminder" });
  await safety.locator("input[type=checkbox]").check();
  await page.getByRole("button", { name: /Review complete · capture evidence/ }).click();
  await page.waitForTimeout(300);

  /* ------------------------------------------------------------------------ */
  /* 2. Attach a photograph and inspect the panel before consent              */
  /* ------------------------------------------------------------------------ */

  // A real camera photo is several megabytes. The fixture is a small PNG, so it
  // is upscaled in the page to photo dimensions first: that keeps the content a
  // circuit while giving the downscaler something genuine to reduce.
  const sourcePng = readFileSync(UPLOAD).toString("base64");
  const bigPng = await page.evaluate(async (base64) => {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = reject;
      image.src = `data:image/png;base64,${base64}`;
    });
    const canvas = document.createElement("canvas");
    canvas.width = 3200;
    canvas.height = 2400;
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/png");
  }, sourcePng);
  const bigBuffer = Buffer.from(bigPng.split(",")[1], "base64");

  await page
    .locator("input[type=file]")
    .setInputFiles({ name: "bench-circuit.png", mimeType: "image/png", buffer: bigBuffer });
  await page.waitForTimeout(700);

  record(
    "panel",
    "the 'not connected' state is gone",
    (await page.getByText("Visual analysis is not connected").count()) === 0 &&
      (await page.getByText("no visual-analysis backend is configured").count()) === 0,
    "no stale 'not connected' copy on the page",
  );

  const consentBox = page.getByLabel(/I consent to sending/);
  const submitButton = page.getByRole("button", { name: /Submit for analysis/ });

  record(
    "privacy",
    "consent is required before submitting",
    (await consentBox.isChecked()) === false && (await submitButton.isDisabled()) === true,
    "checkbox unchecked and submit disabled on first paint",
  );

  const consentCopy = await page.locator("label", { hasText: "I consent to sending" }).innerText();
  record(
    "privacy",
    "the consent text names the provider and the host",
    consentCopy.includes("Adaption Labs") && consentCopy.includes("api.prod.adaptionlabs.ai"),
    consentCopy.replace(/\s+/g, " ").slice(0, 150),
  );

  record(
    "privacy",
    "nothing was sent before consent",
    analysisCalls.length === 0,
    `${analysisCalls.length} request(s) to /api/ai/visual-analysis before consent`,
  );

  await page.screenshot({ path: `${SHOTS}/panel-before-consent.png`, fullPage: false });

  /* ------------------------------------------------------------------------ */
  /* 3. Consent, submit, and read the real answer                             */
  /* ------------------------------------------------------------------------ */

  await consentBox.check();
  record(
    "panel",
    "submit becomes available after consent",
    (await submitButton.isEnabled()) === true,
    "submit enabled once the consent box is ticked",
  );

  const startedAt = Date.now();
  await submitButton.click();

  await page
    .getByText(/Interpretation from \d+ photograph/)
    .waitFor({ state: "visible", timeout: 180_000 });
  const elapsed = Math.round((Date.now() - startedAt) / 1000);

  record("panel", "a real answer came back", true, `result rendered after ${elapsed}s`);

  const panelText = await page
    .locator("section[aria-labelledby='visual-analysis-heading']")
    .innerText();

  const expectedSections = [
    "Observed symptoms",
    "Identified components",
    "Possible fault and reasoning",
    "Step-by-step verification",
    "Expected measurements",
    "Corrective action",
    "Safety warnings",
  ];
  const missingSections = expectedSections.filter((title) => !panelText.includes(title));
  record(
    "result",
    "all seven sections are presented",
    missingSections.length === 0,
    missingSections.length === 0
      ? "observed, components, fault, verification, measurements, corrective, safety"
      : `missing: ${missingSections.join(", ")}`,
  );

  const notReported = (panelText.match(/The model did not report this section/g) ?? []).length;
  record(
    "result",
    "empty sections are declared rather than filled",
    notReported === 0,
    notReported === 0
      ? "every section carried content"
      : `${notReported} section(s) the model left out are labelled as such`,
  );

  // Badge labels are rendered with `text-transform: uppercase`, so the DOM text
  // is the styled form. The check is about the words, not their casing.
  const panelLower = panelText.toLowerCase();
  record(
    "result",
    "the answer is labelled as an interpretation, not a measurement",
    panelLower.includes("not a measurement") &&
      panelLower.includes("ai interpretation") &&
      panelLower.includes("confirm anything you act on"),
    "badge and disclosure present above the sections",
  );

  const costMatch = panelText.match(/charged ([\d.]+) credits/);
  const tokensMatch = panelText.match(/(\d+) input \/ (\d+) output tokens/);
  record(
    "cost",
    "the real usage and cost are displayed",
    costMatch !== null && tokensMatch !== null,
    costMatch
      ? `${tokensMatch?.[1]} input / ${tokensMatch?.[2]} output tokens · ${costMatch[1]} credits`
      : "no cost line found",
  );

  const cost = costMatch ? Number(costMatch[1]) : null;

  /* ------------------------------------------------------------------------ */
  /* 4. What the browser actually sent                                        */
  /* ------------------------------------------------------------------------ */

  record(
    "privacy",
    "exactly one analysis request left the browser",
    analysisCalls.length === 1,
    `${analysisCalls.length} POST to /api/ai/visual-analysis`,
  );

  const body = analysisCalls[0]?.body ?? null;
  record(
    "privacy",
    "the request carried the photograph and the student's own words",
    body !== null &&
      Array.isArray(body.images) &&
      body.images.length === 1 &&
      body.setup?.symptom === symptomText &&
      body.setup?.connectionNarration === narrationText &&
      body.setup?.experiment === "Zener Diode Characteristics and Voltage Regulation",
    `images=${body?.images?.length ?? "?"} · symptom sent · narration sent · experiment sent`,
  );

  record(
    "privacy",
    "the request carried no API key",
    JSON.stringify(body ?? {}).toLowerCase().includes("pt_live_") === false &&
      JSON.stringify(body ?? {}).toLowerCase().includes("authorization") === false,
    "no credential in the request body",
  );

  const imageBytes = body?.images?.[0]?.dataUrl?.length ?? 0;
  const sourceBytes = bigBuffer.length;
  record(
    "privacy",
    "the photograph was reduced before upload",
    imageBytes > 0 && imageBytes < sourceBytes / 2,
    `${Math.round(imageBytes / 1024)} KB on the wire from a ${Math.round(sourceBytes / 1024)} KB capture`,
  );

  const instrumentInBody =
    typeof body?.setup?.instrumentNotes === "string" && body.setup.instrumentNotes.length > 0;
  record(
    "setup",
    "instrument details travel with the photograph",
    instrumentInBody &&
      body?.setup?.scopeInputChannel === "CH1" &&
      body.setup.scopeOutputChannel === "CH2",
    "instrument notes, CH1 and CH2 all present",
  );

  /* ------------------------------------------------------------------------ */
  /* 5. Consent is per submission, and mobile layout still fits               */
  /* ------------------------------------------------------------------------ */

  record(
    "privacy",
    "consent resets after a submission",
    (await consentBox.isChecked()) === false,
    "checkbox cleared after the analysis completed",
  );

  await page.screenshot({ path: `${SHOTS}/analysis-result.png`, fullPage: false });

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  record(
    "layout",
    "the result fits a 390 px viewport",
    overflow <= 0,
    `horizontal overflow ${overflow}px`,
  );
  await page.screenshot({ path: `${SHOTS}/analysis-mobile.png`, fullPage: false });

  record(
    "environment",
    "no console or page errors during the run",
    consoleErrors.length === 0,
    consoleErrors.length === 0 ? "none" : consoleErrors.slice(0, 3).join(" | "),
  );

  writeFileSync(
    `${SHOTS}/visual-analysis-report.json`,
    JSON.stringify(
      { ranAt: new Date().toISOString(), elapsedSeconds: elapsed, cost, rows },
      null,
      2,
    ),
  );

  console.log(`\nTOTAL ${rows.filter((r) => r.status === "PASS").length} passed, ${rows.filter((r) => r.status === "FAIL").length} failed`);
  console.log(`Credits charged for this run: ${cost ?? "unknown"}`);
} catch (error) {
  console.log(`\nFAIL  run aborted — ${error.message}`);
  writeFileSync(
    `${SHOTS}/visual-analysis-report.json`,
    JSON.stringify({ ranAt: new Date().toISOString(), aborted: error.message, rows }, null, 2),
  );
  process.exitCode = 1;
} finally {
  await browser.close();
}
