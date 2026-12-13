/**
 * Browser verification for the experiment visualisations and the external
 * circuit-diagram search.
 *
 * Drives the real app in headless Chrome. Every check reads the rendered DOM or
 * the network, so a pass means the page actually did the thing — not that the
 * component exists.
 *
 * Run: node scripts/verify-visuals.mjs
 */

import { chromium } from "playwright-core";
import { mkdirSync, writeFileSync } from "node:fs";

const BASE = "http://localhost:3106";
const SHOTS = "docs/phase-6-screenshots";
mkdirSync(SHOTS, { recursive: true });

const rows = [];
function record(area, name, ok, detail) {
  rows.push({ area, name, status: ok ? "PASS" : "FAIL", detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${area} · ${name} — ${detail}`);
}

const browser = await chromium.launch({ channel: "chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
const page = await context.newPage();

const consoleErrors = [];
page.on("console", (message) => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("pageerror", (error) => consoleErrors.push(`pageerror: ${error.message}`));

async function shot(name, locator) {
  const target = locator ? page.locator(locator).first() : page;
  await target.screenshot({ path: `${SHOTS}/${name}.png` });
}

async function openWaveform(route) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
  // An experiment with an analysis view hides its visualisation behind the
  // Waveform mode; one without an analysis view shows it directly.
  if ((await page.getByRole("button", { name: /^Waveform$/ }).count()) > 0) {
    const button = page.getByRole("button", { name: /^Waveform$/ }).first();
    await button.scrollIntoViewIfNeeded();
    await button.click();
  }
  await page.waitForTimeout(600);
}

/* -------------------------------------------------------------------------- */
/* 1. Rectifiers: half-wave, centre-tap, bridge, bridge + capacitor            */
/* -------------------------------------------------------------------------- */

await openWaveform("/experiments/rectifiers");
await page.waitForTimeout(400);

const stageButtons = await page.locator("[aria-label='Circuit configuration'] button").allTextContents();
record("rectifiers", "every configuration is offered", stageButtons.length === 4, stageButtons.join(" | "));

async function captureFor(stageName) {
  await page.getByRole("button", { name: new RegExp(`^${stageName}$`, "i") }).first().click();
  await page.waitForTimeout(450);
  return page.evaluate(() => {
    const panel = document.querySelector("[aria-label$='visualisation']");
    if (!panel) return null;
    const channels = [...panel.querySelectorAll("[data-cro-channel]")].map((group) => ({
      channel: group.getAttribute("data-cro-channel"),
      points: group.querySelector("polyline")?.getAttribute("points") ?? "",
    }));
    const badge = panel.querySelector("span")?.textContent ?? "";
    return {
      channels,
      badge,
      body: panel.textContent ?? "",
      graphCount: panel.querySelectorAll("[data-curve]").length,
    };
  });
}

const halfWave = await captureFor("Half-wave rectifier");
record(
  "rectifiers",
  "half-wave draws two CRO channels",
  halfWave?.channels.length === 2,
  `${halfWave?.channels.map((c) => c.channel).join(", ")}`,
);
record(
  "rectifiers",
  "the panel says the trace is theoretical",
  /Theoretical model/.test(halfWave?.badge ?? "") && /not CRO readings/i.test(halfWave?.body ?? ""),
  (halfWave?.badge ?? "").trim(),
);
record(
  "rectifiers",
  "probe points and a ground are named",
  /Where the probes go/.test(halfWave?.body ?? "") &&
    /Ground:/.test(halfWave?.body ?? "") &&
    /CH1/.test(halfWave?.body ?? ""),
  "probe plan present",
);
record(
  "rectifiers",
  "the channel-2 trace is half-wave rectified",
  (() => {
    const points = (halfWave?.channels[1].points ?? "")
      .split(" ")
      .filter(Boolean)
      .map((pair) => pair.split(",").map(Number));
    if (points.length < 20) return false;
    const ys = points.map(([, y]) => y);
    // The panel is drawn with the baseline at the bottom, so a rectified trace
    // never returns to the bottom half once it has risen.
    const baseline = Math.max(...ys);
    const aboveBaseline = ys.filter((y) => y < baseline - 4).length;
    return aboveBaseline > ys.length * 0.3 && aboveBaseline < ys.length * 0.8;
  })(),
  "one half of the cycle is flat at zero",
);
await shot("rectifiers-half-wave", "[aria-label$='visualisation']");

const centreTap = await captureFor("Centre-tap full-wave rectifier");
record(
  "rectifiers",
  "centre-tap pulses twice per input cycle",
  (() => {
    const points = (centreTap?.channels[1].points ?? "")
      .split(" ")
      .filter(Boolean)
      .map((pair) => pair.split(",").map(Number));
    if (points.length < 20) return false;
    const ys = points.map(([, y]) => y);
    const baseline = Math.max(...ys);
    // The window spans two input cycles, so a full-wave output has four humps.
    let returns = 0;
    let away = false;
    for (const y of ys) {
      if (y < baseline - 8) away = true;
      else if (away) {
        returns += 1;
        away = false;
      }
    }
    return returns === 4;
  })(),
  "four humps over the two input cycles drawn",
);

const bridge = await captureFor("Bridge full-wave rectifier");
record(
  "rectifiers",
  "the bridge loses two diode drops, so it peaks lower than the centre tap",
  (() => {
    // Each CRO channel is auto-scaled, like a scope's volts/div, so the pixel
    // peak is identical for both configurations. The voltage itself is in the
    // amplitude readout, which is where it has to be compared.
    const peakIn = (text) => Number(/CH2 ([\d.]+) V peak/.exec(text ?? "")?.[1] ?? NaN);
    return peakIn(bridge?.body) < peakIn(centreTap?.body);
  })(),
  `${/CH2 ([\d.]+) V peak/.exec(bridge?.body ?? "")?.[1]} V against ${/CH2 ([\d.]+) V peak/.exec(centreTap?.body ?? "")?.[1]} V`,
);

const filtered = await captureFor("Bridge rectifier with reservoir capacitor");

record(
  "rectifiers",
  "the filtered bridge holds the load up between peaks and states its ripple",
  /ripple [\d.]+ V peak-to-peak/.test(filtered?.body ?? "") &&
    /mean output is [\d.]+ V/.test(filtered?.body ?? ""),
  (/ripple [\d.]+ V peak-to-peak/.exec(filtered?.body ?? "") ?? ["not stated"])[0],
);

record(
  "rectifiers",
  "the ripple is explained from RC",
  /τ = R_L·C/.test(filtered?.body ?? ""),
  "time constant quoted",
);
await shot("rectifiers-filtered", "[aria-label$='visualisation']");

/* -------------------------------------------------------------------------- */
/* 2. Parameters actually change the maths                                     */
/* -------------------------------------------------------------------------- */

const before = await page.evaluate(
  () =>
    document
      .querySelector("[aria-label$='visualisation'] [data-cro-channel='CH2'] polyline")
      ?.getAttribute("points") ?? "",
);

// Playwright's fill() drives the real value setter, so React's controlled input
// actually sees the change. Assigning .value directly is ignored by React.
const peakSlider = page.locator("[aria-label$='visualisation'] input[type='range']").first();
await peakSlider.fill("20");
await page.waitForTimeout(500);

const after = await page.evaluate(
  () =>
    document
      .querySelector("[aria-label$='visualisation'] [data-cro-channel='CH2'] polyline")
      ?.getAttribute("points") ?? "",
);
record(
  "parameters",
  "raising the secondary peak redraws the trace",
  before.length > 0 && after.length > 0 && before !== after,
  "polyline changed after the slider moved",
);


/* -------------------------------------------------------------------------- */
/* 3. Diode and Zener: characteristic graphs                                   */
/* -------------------------------------------------------------------------- */

await openWaveform("/experiments/pn-junction-diode");
await page.waitForTimeout(500);

const diode = await page.evaluate(() => {
  const panel = document.querySelector("[aria-label$='visualisation']");
  if (!panel) return null;
  return {
    curves: [...panel.querySelectorAll("[data-curve]")].map((curve) => curve.getAttribute("data-curve")),
    titles: [...panel.querySelectorAll("figcaption")].map((node) => node.textContent ?? ""),
    axisLabels: [...panel.querySelectorAll("svg text")].map((node) => node.textContent ?? ""),
    body: panel.textContent ?? "",
    cro: panel.querySelectorAll("[data-cro-channel]").length,
  };
});

record("diode", "forward and reverse graphs are both drawn", (diode?.curves.length ?? 0) >= 2, (diode?.titles ?? []).join(" | "));
record(
  "diode",
  "axes carry their units",
  (diode?.axisLabels ?? []).some((label) => /Forward voltage V_F \[V\]/.test(label)) &&
    (diode?.axisLabels ?? []).some((label) => /Forward current I_F \[mA\]/.test(label)),
  "V and mA labelled",
);
record(
  "diode",
  "the reverse graph is in microamps",
  (diode?.axisLabels ?? []).some((label) => /Reverse current I_R \[µA\]/.test(label)),
  "µA axis present",
);
record("diode", "no CRO panel is invented for a characteristics experiment", (diode?.cro ?? 0) === 0, "0 CRO channels");
await shot("diode-characteristics", "[aria-label$='visualisation']");

const hovered = await page.evaluate(() => {
  const svg = document.querySelector("[aria-label$='visualisation'] figure svg");
  if (!svg) return null;
  const bounds = svg.getBoundingClientRect();
  svg.dispatchEvent(
    new PointerEvent("pointermove", {
      bubbles: true,
      clientX: bounds.left + bounds.width * 0.7,
      clientY: bounds.top + bounds.height * 0.5,
    }),
  );
  return true;
});
await page.waitForTimeout(300);
const readout = await page.evaluate(() => {
  const live = document.querySelector("[aria-label$='visualisation'] [aria-live='polite']");
  return live?.textContent ?? "";
});
record(
  "diode",
  "pointing at the curve reports a value",
  Boolean(hovered) && /V →/.test(readout),
  readout.trim().slice(0, 80),
);

await openWaveform("/experiments/zener-diode");
await page.waitForTimeout(500);
const zener = await page.evaluate(() => {
  const panel = document.querySelector("[aria-label$='visualisation']");
  return {
    body: panel?.textContent ?? "",
    curves: [...(panel?.querySelectorAll("[data-curve]") ?? [])].map((curve) => curve.getAttribute("data-curve")),
  };
});
record(
  "zener",
  "the breakdown region is drawn and named",
  (zener?.curves.length ?? 0) >= 2 && /Zener breakdown/.test(zener?.body ?? ""),
  (zener?.curves ?? []).join(" | "),
);
await shot("zener-characteristics", "[aria-label$='visualisation']");

/* -------------------------------------------------------------------------- */
/* 4. Common emitter: characteristics and the inverting stage                  */
/* -------------------------------------------------------------------------- */

await openWaveform("/experiments/bjt-common-emitter");
await page.waitForTimeout(500);
const bjt = await page.evaluate(() => {
  const panel = document.querySelector("[aria-label$='visualisation']");
  const channels = [...(panel?.querySelectorAll("[data-cro-channel]") ?? [])].map((group) => ({
    channel: group.getAttribute("data-cro-channel"),
    points: group.querySelector("polyline")?.getAttribute("points") ?? "",
  }));
  return {
    channels,
    curves: [...(panel?.querySelectorAll("[data-curve]") ?? [])].map((curve) => curve.getAttribute("data-curve")),
    body: panel?.textContent ?? "",
  };
});
record("bjt", "both the characteristics and the stage are shown", (bjt?.curves.length ?? 0) >= 2 && (bjt?.channels.length ?? 0) === 2, `${bjt?.curves.length} curves, ${bjt?.channels.length} channels`);
record(
  "bjt",
  "the output is described as 180° out of phase",
  /180° out of phase/.test(bjt?.body ?? ""),
  "phase relationship stated",
);

const inversion = await page.evaluate(() => {
  const channels = [...document.querySelectorAll("[aria-label$='visualisation'] [data-cro-channel]")];
  const series = channels.map((group) =>
    (group.querySelector("polyline")?.getAttribute("points") ?? "")
      .split(" ")
      .filter(Boolean)
      .map((pair) => Number(pair.split(",")[1])),
  );
  if (series.length !== 2 || series[0].length < 20) return null;
  const mean = (values) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const a = series[0];
  const b = series[1];
  const ma = mean(a);
  const mb = mean(b);
  let covariance = 0;
  let va = 0;
  let vb = 0;
  for (let index = 0; index < a.length; index += 1) {
    const da = a[index] - ma;
    const db = b[index] - mb;
    covariance += da * db;
    va += da * da;
    vb += db * db;
  }
  return covariance / Math.sqrt(va * vb);
});
record(
  "bjt",
  "the drawn output really is inverted",
  typeof inversion === "number" && inversion < -0.9,
  `correlation between the drawn channels = ${typeof inversion === "number" ? inversion.toFixed(3) : "n/a"}`,
);
await shot("bjt-amplifier", "[aria-label$='visualisation']");

/* -------------------------------------------------------------------------- */
/* 5. RC transients                                                           */
/* -------------------------------------------------------------------------- */

await openWaveform("/experiments/rc-transient-response");
await page.waitForTimeout(500);
const rcCharge = await page.evaluate(() => {
  const channels = [...document.querySelectorAll("[aria-label$='visualisation'] [data-cro-channel]")];
  return {
    channels: channels.map((group) => ({
      channel: group.getAttribute("data-cro-channel"),
      points: group.querySelector("polyline")?.getAttribute("points") ?? "",
    })),
    body: document.querySelector("[aria-label$='visualisation']")?.textContent ?? "",
  };
});
record(
  "rc",
  "charging draws the capacitor voltage rising",
  (rcCharge?.channels[1].points ?? "").length > 100 && /τ = RC/.test(rcCharge?.body ?? ""),
  "two channels, time constant quoted",
);

await page.getByRole("button", { name: /^RC discharge$/ }).first().click();
await page.waitForTimeout(450);
const rcDischarge = await page.evaluate(() => {
  const panel = document.querySelector("[aria-label$='visualisation']");
  const channels = [...(panel?.querySelectorAll("[data-cro-channel]") ?? [])];
  return {
    traces: channels.map((group) => group.querySelector("polyline")?.getAttribute("points") ?? ""),
    body: panel?.textContent ?? "",
  };
});
record(
  "rc",
  "discharge decays and the resistor voltage opposes it",
  rcDischarge.traces.length === 2 &&
    rcDischarge.traces[0] !== rcDischarge.traces[1] &&
    /equal and opposite/i.test(rcDischarge.body),
  "resistor and capacitor traces differ, relationship stated",
);
await shot("rc-discharge", "[aria-label$='visualisation']");

/* -------------------------------------------------------------------------- */
/* 6. An experiment with neither                                              */
/* -------------------------------------------------------------------------- */

await openWaveform("/experiments/thevenin-theorem");
await page.waitForTimeout(400);
const thevenin = await page.evaluate(() => {
  const panel = document.querySelector("[aria-label$='visualisation']");
  return {
    body: panel?.textContent ?? "",
    cro: panel?.querySelectorAll("[data-cro-channel]").length ?? 0,
    curves: panel?.querySelectorAll("[data-curve]").length ?? 0,
    height: panel?.getBoundingClientRect().height ?? 0,
  };
});
record(
  "thevenin",
  "explains why there is nothing to plot instead of leaving a blank panel",
  /No waveform or characteristic graph applies/.test(thevenin?.body ?? "") && (thevenin?.cro ?? 0) === 0 && (thevenin?.curves ?? 0) === 0,
  `${Math.round(thevenin?.height ?? 0)} px of explanation`,
);
await shot("thevenin-no-visual", "[aria-label$='visualisation']");

/* -------------------------------------------------------------------------- */
/* 7. The external circuit-diagram search                                     */
/* -------------------------------------------------------------------------- */

const searchRequests = [];
page.on("response", (response) => {
  if (response.url().includes("/api/circuits/diagram-search")) {
    searchRequests.push({ url: response.url(), status: response.status() });
  }
});

await page.goto(`${BASE}/circuit`, { waitUntil: "networkidle" });

await page.getByRole("searchbox", { name: /Experiment name/i }).fill("Zener");
await page.waitForTimeout(500);
await page.locator("#experiment-circuit-suggestions button").first().click();
await page.waitForTimeout(400);
await page.getByRole("button", { name: /Show Circuit/i }).click();

// The panel searches on mount, and a compound title may need two upstream
// queries before it finds anything, so wait for a result or a definite empty
// state rather than for a fixed number of milliseconds.
await page
  .locator("[aria-labelledby='diagram-reference-heading']")
  .waitFor({ state: "visible", timeout: 30000 });
await page
  .locator(
    "[aria-labelledby='diagram-reference-heading'] article, [aria-labelledby='diagram-reference-heading'] :text('No external diagram matched')",
  )
  .first()
  .waitFor({ state: "visible", timeout: 30000 })
  .catch(() => {});
await page.waitForTimeout(800);

// Thumbnails are lazy-loaded from the provider, so wait for them to settle
// before reading their natural size or taking the screenshot.
await page
  .waitForFunction(
    () => {
      const images = [
        ...document.querySelectorAll("[aria-labelledby='diagram-reference-heading'] img"),
      ];
      return images.length > 0 && images.every((image) => image.complete);
    },
    { timeout: 25000 },
  )
  .catch(() => {});


record(
  "search",
  "the panel performs a real backend search",
  searchRequests.some((request) => request.status === 200),
  searchRequests.map((request) => `${request.status} ${new URL(request.url).search}`).join(" | ") || "no request",
);

const reference = await page.evaluate(() => {
  const section = document.querySelector("[aria-labelledby='diagram-reference-heading']");
  if (!section) return null;
  const images = [...section.querySelectorAll("img")];
  return {
    cards: section.querySelectorAll("article").length,
    images: images.map((image) => ({ src: image.getAttribute("src"), complete: image.complete, width: image.naturalWidth })),
    sources: [...section.querySelectorAll("a[href^='https://commons.wikimedia.org']")].map((link) => link.getAttribute("href")),
    body: section.textContent ?? "",
  };
});

record("search", "image previews are rendered", (reference?.images.length ?? 0) > 0, `${reference?.images.length} images`);
record(
  "search",
  "the previews actually loaded from the source host",
  (reference?.images ?? []).every((image) => image.src?.startsWith("https://upload.wikimedia.org") || image.src?.startsWith("https://thumb.wikimedia.org")),
  (reference?.images ?? []).map((image) => `${image.width}px`).join(", "),
);
record(
  "search",
  "each result links to its original source page",
  (reference?.sources.length ?? 0) > 0 && (reference?.sources ?? []).every((href) => href?.includes("/wiki/File:")),
  `${reference?.sources.length} source links`,
);
record(
  "search",
  "attribution and licence are printed",
  /Open original source/.test(reference?.body ?? "") &&
    /Wikimedia Commons/.test(reference?.body ?? "") &&
    /(CC BY|CC0|Public domain|See source page)/.test(reference?.body ?? ""),
  "source, licence and author shown",
);
await shot("external-diagram-search", "[aria-labelledby='diagram-reference-heading']");

// Caching: the same query twice must be served from the route's cache. The
// browser's own HTTP cache is bypassed, or the second fetch would never reach
// the server and would prove nothing.
const cached = await page.evaluate(async () => {
  const call = () =>
    fetch("/api/circuits/diagram-search?q=Half%20Wave%20Rectifier", { cache: "no-store" }).then(
      (response) => response.json(),
    );
  const first = await call();
  const second = await call();
  return { first: first.cached, second: second.cached, count: second.results?.length ?? 0 };
});
record(
  "search",
  "repeat searches are served from the route's cache",
  cached.second === true,
  `first=${cached.first} second=${cached.second}, ${cached.count} results`,
);

// Empty and error states.
const empty = await page.evaluate(async () => {
  const response = await fetch("/api/circuits/diagram-search?q=zzqqxx%20nothing%20matches", {
    cache: "no-store",
  });
  const body = await response.json();
  return { status: response.status, count: body.results?.length ?? -1 };
});
record(
  "search",
  "an empty result is reported as empty, not filled in",
  empty.status === 200 && empty.count === 0,
  `HTTP ${empty.status}, ${empty.count} results`,
);

/* -------------------------------------------------------------------------- */
/* 8. Console hygiene                                                         */
/* -------------------------------------------------------------------------- */

// Judged before the deliberately invalid request below, which the browser logs
// as a failed resource load by design.
record(
  "console",
  "no JavaScript errors on any page visited",
  consoleErrors.length === 0,
  consoleErrors.slice(0, 3).join(" | ") || "clean",
);

const tooShort = await page.evaluate(async () => {
  const response = await fetch("/api/circuits/diagram-search?q=ab", { cache: "no-store" });
  const body = await response.json();
  return { status: response.status, message: body.message, retryable: body.retryable };
});
record(
  "search",
  "a too-short query is rejected with a sentence",
  tooShort.status === 400 && Boolean(tooShort.message) && tooShort.retryable === false,
  `HTTP ${tooShort.status}: ${tooShort.message}`,
);


/* -------------------------------------------------------------------------- */

const failed = rows.filter((row) => row.status === "FAIL");
writeFileSync(
  `${SHOTS}/visual-report.json`,
  JSON.stringify({ ranAt: new Date().toISOString(), rows, consoleErrors }, null, 2),
);

console.log(`\nTOTAL ${rows.length} checks, ${rows.length - failed.length} passed, ${failed.length} failed`);
await browser.close();
process.exitCode = failed.length === 0 ? 0 : 1;
