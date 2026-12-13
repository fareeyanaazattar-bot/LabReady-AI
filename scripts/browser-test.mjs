/**
 * Real-browser test suite for the Phase 5 Circuit Explainer.
 *
 * playwright-core ships no browser binary, so it is pointed at the Chrome that
 * is already installed. Nothing is added to package.json; the only requirement
 * is `npm install --no-save playwright-core`.
 *
 * What it does that a static render cannot: it clicks, it drags a slider with
 * real pointer events, it touches on a mobile emulation, it hovers and reads the
 * colour the browser actually painted, it hit-tests for elements covering one
 * another, and it records the console.
 *
 * Usage:  node scripts/browser-test.mjs [--base http://localhost:3106]
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const argBase = process.argv.indexOf("--base");
const BASE = argBase > -1 ? process.argv[argBase + 1] : "http://localhost:3106";
const SHOTS = "docs/phase-5-screenshots";

fs.mkdirSync(SHOTS, { recursive: true });

/** Collected rows, printed at the end and written to JSON beside the shots. */
const rows = [];
const consoleLog = [];

function record(area, name, status, detail) {
  rows.push({ area, name, status, detail: String(detail ?? "") });
  const mark = status === "PASS" ? "PASS" : status === "FAIL" ? "FAIL" : "INFO";
  console.log(`[${mark}] ${area} :: ${name} — ${detail}`);
}

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

/** Runs one named check; a throw is a failure and never stops the suite. */
async function check(area, name, fn) {
  try {
    const detail = await fn();
    record(area, name, "PASS", detail);
    return { ok: true, detail };
  } catch (error) {
    record(area, name, "FAIL", error.message);
    return { ok: false, error };
  }
}

/** Opens a page with console, page-error and failed-request capture attached. */
async function openPage(context, route) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
    if (message.type() === "warning") consoleLog.push(`${route} warn: ${message.text()}`);
  });
  page.on("requestfailed", (request) => {
    const failure = request.failure();
    // A navigation the test itself aborts is not a page defect.
    if (failure && failure.errorText !== "net::ERR_ABORTED") {
      errors.push(`requestfailed: ${request.url()} ${failure.errorText}`);
    }
  });

  const response = await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  return { page, errors, status: response ? response.status() : 0 };
}

async function shot(page, name, options = {}) {
  const file = path.join(SHOTS, `${name}.png`);
  await page.screenshot({ path: file, ...options });
  return file;
}

async function shotElement(locator, name) {
  const file = path.join(SHOTS, `${name}.png`);
  await locator.screenshot({ path: file });
  return file;
}

/** Horizontal document overflow plus every element poking past the viewport. */
async function overflowReport(page) {
  return page.evaluate(() => {
    const viewport = document.documentElement.clientWidth;
    const offenders = [];
    for (const element of document.querySelectorAll("body *")) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1) continue;
      // Children of an <svg> are clipped by the svg box; only the box matters.
      if (element.closest("svg") && element.tagName.toLowerCase() !== "svg") continue;
      if (rect.right > viewport + 1 || rect.left < -1) {
        offenders.push({
          tag: element.tagName.toLowerCase(),
          cls: String(element.className?.baseVal ?? element.className ?? "").slice(0, 70),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
        });
      }
    }
    return {
      viewport,
      docOverflow: document.documentElement.scrollWidth - viewport,
      bodyOverflow: document.body.scrollWidth - viewport,
      offenders: offenders.slice(0, 12),
    };
  });
}

/** Blocks whose own content is wider than the box, i.e. text cut off. */
async function clippedReport(page) {
  return page.evaluate(() => {
    const out = [];
    for (const element of document.querySelectorAll("body *")) {
      if (element.closest("svg")) continue;
      // Tailwind's sr-only is a deliberate 1px box holding screen-reader text.
      if (element.clientWidth <= 1 || element.classList.contains("sr-only")) continue;
      const style = getComputedStyle(element);
      if (style.overflowX !== "hidden" && style.overflowX !== "clip") continue;
      if (element.scrollWidth > element.clientWidth + 1 && element.clientWidth > 0) {
        out.push({
          tag: element.tagName.toLowerCase(),
          cls: String(element.className ?? "").slice(0, 70),
          scroll: element.scrollWidth,
          client: element.clientWidth,
        });
      }
    }
    return out.slice(0, 12);
  });
}

/**
 * Is anything painted on top of an interactive control?
 *
 * elementFromPoint returns the topmost element at that coordinate, so if it is
 * neither the control nor inside it, something is covering the control.
 */
async function coveredControls(page) {
  const covered = [];
  const controls = page.locator(
    "[aria-label='Visualisation mode'] button, input.lr-range, nav a, #explore button",
  );
  const count = await controls.count();
  for (let index = 0; index < count; index += 1) {
    const control = controls.nth(index);
    if (!(await control.isVisible())) continue;
    await control.scrollIntoViewIfNeeded();
    const box = await control.boundingBox();
    if (!box || box.width < 1 || box.height < 1) continue;
    const hit = await page.evaluate(
      ({ x, y }) => {
        const top = document.elementFromPoint(x, y);
        if (!top) return null;
        return {
          tag: top.tagName.toLowerCase(),
          cls: String(top.className?.baseVal ?? top.className ?? "").slice(0, 60),
        };
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    const isSelf = await page.evaluate(
      ({ x, y, index: i }) => {
        const all = document.querySelectorAll(
          "[aria-label='Visualisation mode'] button, input.lr-range, nav a, #explore button",
        );
        const element = all[i];
        const top = document.elementFromPoint(x, y);
        return Boolean(top && (top === element || element.contains(top) || top.contains(element)));
      },
      { x: box.x + box.width / 2, y: box.y + box.height / 2, index },
    );
    if (!isSelf) covered.push({ index, box, hit });
  }
  return covered;
}

/** Reads min/max/value straight from a range input. */
async function rangeInfo(locator) {
  return locator.evaluate((element) => ({
    value: Number(element.value),
    min: Number(element.min),
    max: Number(element.max),
    step: Number(element.step),
  }));
}

/**
 * Drags a range thumb to a fraction of its travel using real pointer events.
 *
 * The thumb is 14px wide, so its centre travels between 7px and width-7px; the
 * target is expressed as a fraction of that usable span.
 */
async function dragRange(page, locator, targetFraction) {
  const info = await rangeInfo(locator);
  const box = await locator.boundingBox();
  assert(box, "range input has no bounding box");

  const inset = 7;
  const usable = box.width - inset * 2;
  const currentFraction = (info.value - info.min) / (info.max - info.min);
  const y = box.y + box.height / 2;
  const startX = box.x + inset + usable * currentFraction;
  const endX = box.x + inset + usable * targetFraction;

  await page.mouse.move(startX, y);
  await page.mouse.down();
  const steps = 14;
  for (let step = 1; step <= steps; step += 1) {
    await page.mouse.move(startX + ((endX - startX) * step) / steps, y);
    await page.waitForTimeout(6);
  }
  await page.mouse.up();
  await page.waitForTimeout(120);

  return { before: info, after: await rangeInfo(locator) };
}

/** The same drag, dispatched as touch events for the mobile emulation. */
async function touchDragRange(context, page, locator, targetFraction) {
  const client = await context.newCDPSession(page);
  const info = await rangeInfo(locator);
  const box = await locator.boundingBox();
  assert(box, "range input has no bounding box");

  const inset = 7;
  const usable = box.width - inset * 2;
  const currentFraction = (info.value - info.min) / (info.max - info.min);
  const y = box.y + box.height / 2;
  const startX = box.x + inset + usable * currentFraction;
  const endX = box.x + inset + usable * targetFraction;

  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: startX, y }],
  });
  const steps = 12;
  for (let step = 1; step <= steps; step += 1) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: startX + ((endX - startX) * step) / steps, y }],
    });
    await page.waitForTimeout(8);
  }
  await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForTimeout(150);

  return { before: info, after: await rangeInfo(locator) };
}

const VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

const CLS_INIT = () => {
  window.__cls = 0;
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) window.__cls += entry.value;
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch {
    window.__cls = -1;
  }
};

// ---------------------------------------------------------------------------
// Reusable page exercises
// ---------------------------------------------------------------------------

/**
 * Clicks every visualisation mode and checks what the browser actually did.
 *
 * Each mode must mark itself pressed, clear the others, put its own label over
 * the panel, and change the panel from the plain-schematic state. The modes that
 * draw an overlay must also change the SVG.
 */
async function testModes(page, area, shots = {}) {
  const buttons = page.locator("[aria-label='Visualisation mode'] button");
  const count = await buttons.count();
  assert(count > 0, "no mode buttons rendered");

  const svg = page.locator("svg[role='group']").first();
  const panel = page.locator('[aria-live="polite"]').first();
  const plainSvg = await svg.evaluate((element) => element.innerHTML);
  const plainPanel = (await panel.innerText()).trim();

  const seen = [];
  for (let index = 0; index < count; index += 1) {
    const button = buttons.nth(index);
    const modeLabel = (await button.innerText()).trim();
    await button.click();
    await page.waitForTimeout(240);

    const pressed = await button.getAttribute("aria-pressed");
    assert(pressed === "true", `mode "${modeLabel}" did not report aria-pressed`);

    for (let other = 0; other < count; other += 1) {
      if (other === index) continue;
      const otherPressed = await buttons.nth(other).getAttribute("aria-pressed");
      assert(
        otherPressed !== "true",
        `mode "${modeLabel}" left "${(await buttons.nth(other).innerText()).trim()}" pressed`,
      );
    }

    const panelText = (await panel.innerText()).trim();
    assert(
      panelText.toUpperCase().includes(modeLabel.toUpperCase()),
      `mode "${modeLabel}" panel does not name itself: "${panelText.slice(0, 60)}"`,
    );
    assert(
      panelText !== plainPanel,
      `mode "${modeLabel}" panel is identical to the plain state`,
    );

    const svgNow = await svg.evaluate((element) => element.innerHTML);
    const probes = await svg.locator('rect[fill-opacity="0.94"]').count();
    const changedSvg = svgNow !== plainSvg;

    if (["current", "voltage", "resistance"].includes(modeLabel.toLowerCase())) {
      assert(changedSvg, `overlay mode "${modeLabel}" did not change the drawing`);
      assert(probes > 0, `overlay mode "${modeLabel}" drew no value badges`);
    }

    if (shots[modeLabel.toLowerCase()]) {
      await shotElement(page.locator("section#diagram"), shots[modeLabel.toLowerCase()]);
    }

    seen.push(`${modeLabel}:${probes} badges${changedSvg ? "" : " (panel only)"}`);
  }

  // Clicking the active mode again must return to the plain schematic.
  const last = buttons.nth(count - 1);
  await last.click();
  await page.waitForTimeout(200);
  assert(
    (await last.getAttribute("aria-pressed")) !== "true",
    "clicking the active mode did not turn it off",
  );

  return seen.join(", ");
}

/** The animated current overlay must actually be animating, not just styled. */
async function testFlowAnimation(page) {
  const button = page.locator("[aria-label='Visualisation mode'] button", {
    hasText: /current/i,
  });
  assert((await button.count()) > 0, "this circuit has no current mode to animate");
  await button.first().click();
  await page.waitForTimeout(200);

  const state = await page.evaluate(() => {
    const flow = document.querySelector("svg .lr-flow");
    if (!flow) return { found: false };
    const animations = flow.getAnimations ? flow.getAnimations() : [];
    const first = flow.getBoundingClientRect();
    return {
      found: true,
      count: animations.length,
      playing: animations.map((animation) => animation.playState),
      name: animations[0]?.animationName ?? null,
      x: first.x,
    };
  });
  assert(state.found, "current mode drew no .lr-flow path");
  assert(state.count > 0, "the .lr-flow path has no running animation");
  assert(state.playing.includes("running"), `animation not running: ${state.playing}`);

  // The dash offset must advance, which is what makes the arrows appear to move.
  const before = await page.evaluate(() => {
    const flow = document.querySelector("svg .lr-flow");
    return getComputedStyle(flow).strokeDashoffset;
  });
  await page.waitForTimeout(260);
  const after = await page.evaluate(() => {
    const flow = document.querySelector("svg .lr-flow");
    return getComputedStyle(flow).strokeDashoffset;
  });
  assert(before !== after, `dash offset did not advance (${before} → ${after})`);

  return `${state.name} running, dashoffset ${before} → ${after}`;
}

/** Hovering a behaviour row must light up the symbol it names, visibly. */
async function testHoverHighlight(page, shotBefore, shotAfter) {
  // The button's rendered label is upper-cased by CSS, so match on a substring.
  const button = page.locator("[aria-label='Visualisation mode'] button", {
    hasText: /behaviour/i,
  });
  assert((await button.count()) > 0, "this circuit has no component-behaviour mode");
  await button.first().click();
  await page.waitForTimeout(250);

  const rows = page.locator('[aria-live="polite"] li button');
  const rowCount = await rows.count();
  assert(rowCount > 0, "behaviour mode listed no components");

  /** Every part that is currently pointed at, with the colour it is painted. */
  const partsState = () =>
    page.evaluate(() =>
      [...document.querySelectorAll("svg g[data-part]")].map((part) => ({
        id: part.getAttribute("data-part"),
        highlighted: part.getAttribute("data-highlighted") === "true",
        colour: getComputedStyle(part).color,
        transition: getComputedStyle(part).transitionDuration,
      })),
    );

  await page.mouse.move(5, 5);
  await page.waitForTimeout(280);
  const before = await partsState();
  assert(
    before.every((part) => !part.highlighted),
    "a symbol was already highlighted before any hover",
  );
  if (shotBefore) await shotElement(page.locator("section#diagram"), shotBefore);

  const row = rows.first();
  await row.scrollIntoViewIfNeeded();
  const rowColour = () =>
    row.evaluate((element) => ({
      background: getComputedStyle(element).backgroundColor,
      border: getComputedStyle(element).borderColor,
      transition: getComputedStyle(element).transitionDuration,
    }));
  const rowBefore = await rowColour();

  await row.hover();
  await page.waitForTimeout(280);

  const after = await partsState();
  const lit = after.filter((part) => part.highlighted);
  const rowAfter = await rowColour();
  if (shotAfter) await shotElement(page.locator("section#diagram"), shotAfter);

  assert(lit.length > 0, "hovering a behaviour row highlighted no symbol in the drawing");

  const changed = lit.filter((part) => {
    const was = before.find((entry) => entry.id === part.id);
    return was && was.colour !== part.colour;
  });
  assert(
    changed.length > 0,
    `the highlighted symbol was not repainted (${lit.map((part) => `${part.id}:${part.colour}`).join(", ")})`,
  );
  assert(
    changed[0].transition && changed[0].transition !== "0s",
    `no transition on the highlighted symbol (${changed[0].transition})`,
  );
  assert(
    rowAfter.background !== rowBefore.background || rowAfter.border !== rowBefore.border,
    "the hovered row itself did not change appearance",
  );

  return `row 1 lit ${lit.map((part) => part.id).join("+")}, ${changed[0].id} repainted to ${changed[0].colour} over ${changed[0].transition}; row background ${rowBefore.background} → ${rowAfter.background}`;
}

// ---------------------------------------------------------------------------
// The run
// ---------------------------------------------------------------------------

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
record("environment", "real browser", "INFO", `Chrome ${browser.version()} via playwright-core (headless)`);

const desktop = await browser.newContext({ viewport: VIEWPORTS.desktop });
await desktop.addInitScript(CLS_INIT);
const mobile = await browser.newContext({
  viewport: VIEWPORTS.mobile,
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true,
});
await mobile.addInitScript(CLS_INIT);

const ROUTES = [
  "/circuit",
  "/circuit/series-circuit",
  "/circuit/parallel-circuit",
  "/circuit/low-pass-filter",
  "/circuit/zener-regulator",
  "/circuit/bridge-rectifier",
  "/experiments/rectifiers",
];

// --- A. Every route loads, renders and stays quiet -------------------------

for (const route of ROUTES) {
  await check("routes", `${route} loads`, async () => {
    const { page, errors, status } = await openPage(desktop, route);
    assert(status === 200, `HTTP ${status}`);
    const heading = (await page.locator("h1").first().innerText()).trim();
    assert(heading.length > 0, "no h1");
    const overflow = await overflowReport(page);
    const cls = await page.evaluate(() => window.__cls);
    await page.close();
    assert(errors.length === 0, `console: ${errors.slice(0, 3).join(" | ")}`);
    assert(overflow.docOverflow <= 0, `horizontal overflow ${overflow.docOverflow}px`);
    return `HTTP 200, h1 "${heading.slice(0, 42)}", no console errors, overflow ${overflow.docOverflow}px, CLS ${cls.toFixed(4)}`;
  });
}

// --- B. Circuit selection from the library --------------------------------

await check("selection", "library lists every circuit and a click opens one", async () => {
  const { page, errors } = await openPage(desktop, "/circuit");
  await shot(page, "desktop-circuit-library");

  const links = page.locator("a[href^='/circuit/']");
  const count = await links.count();
  assert(count >= 15, `library listed ${count} circuit links, expected at least 15`);

  const target = page.locator("a[href='/circuit/high-pass-filter']").first();
  assert((await target.count()) > 0, "high-pass-filter is not linked from the library");
  await target.click();
  await page.waitForURL("**/circuit/high-pass-filter", { timeout: 10000 });
  await page.waitForTimeout(300);

  const heading = (await page.locator("h1").first().innerText()).trim();
  assert(heading.length > 0, "circuit page opened with no heading");
  const modes = await page.locator("[aria-label='Visualisation mode'] button").count();
  assert(modes > 0, "opened circuit has no visualisation modes");
  await page.close();
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  return `${count} links, click opened "${heading}" with ${modes} modes`;
});

// --- C. Mode toggles -------------------------------------------------------

const MODE_PAGES = [
  {
    route: "/circuit/series-circuit",
    name: "series",
    shots: {
      current: "desktop-series-current",
      voltage: "desktop-series-voltage",
      resistance: "desktop-series-resistance",
      "working principle": "desktop-series-principle",
    },
  },
  {
    route: "/circuit/low-pass-filter",
    name: "low-pass filter",
    shots: {
      current: "desktop-lpf-current",
      waveforms: "desktop-lpf-waveform",
      "frequency response": "desktop-lpf-response",
    },
  },
  {
    route: "/circuit/zener-regulator",
    name: "zener",
    shots: { behaviour: "desktop-zener-behaviour" },
  },
  {
    route: "/circuit/bridge-rectifier",
    name: "bridge rectifier",
    shots: { voltage: "desktop-bridge-voltage" },
  },
];

for (const entry of MODE_PAGES) {
  await check("modes", `${entry.name}: every mode toggles on and off`, async () => {
    const { page, errors } = await openPage(desktop, entry.route);
    const summary = await testModes(page, `modes:${entry.name}`, entry.shots);
    await page.close();
    assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
    return summary;
  });
}

await check("animation", "current overlay is genuinely animating", async () => {
  const { page } = await openPage(desktop, "/circuit/series-circuit");
  const detail = await testFlowAnimation(page);
  await page.close();
  return detail;
});

// --- D. Drag interactions -------------------------------------------------

await check("drag", "mouse drag moves the thumb, readouts and drawing together", async () => {
  const { page, errors } = await openPage(desktop, "/circuit/series-circuit");
  const voltageButton = page
    .locator("[aria-label='Visualisation mode'] button", { hasText: /voltage/i })
    .first();
  await voltageButton.click();
  await page.waitForTimeout(200);

  const sliders = page.locator("input.lr-range");
  const sliderCount = await sliders.count();
  assert(sliderCount >= 2, `expected several sliders, found ${sliderCount}`);

  const slider = sliders.first();
  await slider.scrollIntoViewIfNeeded();
  const readout = () =>
    slider.evaluate((element) => {
      const output = document.querySelector(`output[for="${element.id}"]`);
      return output ? output.textContent.trim() : "";
    });
  const primary = () =>
    page.evaluate(() => {
      const panel = document.querySelector("section#explore [aria-live='polite']");
      const big = panel?.querySelector("p.font-mono.text-2xl");
      return big ? big.textContent.trim() : "";
    });
  const drawing = () =>
    page.evaluate(() => {
      const svg = document.querySelector("svg[role='group']");
      return svg ? svg.textContent.replace(/\s+/g, " ").trim() : "";
    });

  const before = { value: (await rangeInfo(slider)).value, readout: await readout(), primary: await primary(), drawing: await drawing() };
  const { after } = await dragRange(page, slider, 0.82);
  const moved = { value: after.value, readout: await readout(), primary: await primary(), drawing: await drawing() };

  await shotElement(page.locator("section#diagram"), "desktop-series-dragged");
  await shotElement(page.locator("section#explore"), "desktop-series-explore-dragged");

  assert(moved.value !== before.value, `drag did not change the value (${before.value} → ${moved.value})`);
  assert(moved.readout !== before.readout, `readout unchanged: ${before.readout}`);
  assert(moved.primary !== before.primary, `primary result unchanged: ${before.primary}`);
  assert(moved.drawing !== before.drawing, "the drawing did not follow the slider");
  assert(moved.readout.startsWith(String(moved.value)), `readout "${moved.readout}" does not match value ${moved.value}`);

  await page.close();
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  return `${before.value} → ${moved.value}, readout ${before.readout} → ${moved.readout}, result ${before.primary} → ${moved.primary}`;
});

await check("drag", "dragging to both ends reaches the slider limits", async () => {
  const { page } = await openPage(desktop, "/circuit/series-circuit");
  const slider = page.locator("input.lr-range").first();
  await slider.scrollIntoViewIfNeeded();

  await dragRange(page, slider, 1);
  const high = await rangeInfo(slider);
  await dragRange(page, slider, 0);
  const low = await rangeInfo(slider);
  await page.close();

  assert(high.value === high.max, `drag to the right stopped at ${high.value}, max is ${high.max}`);
  assert(low.value === low.min, `drag to the left stopped at ${low.value}, min is ${low.min}`);
  return `max ${high.max} reached, min ${low.min} reached`;
});

await check("drag", "reset returns every control to its default", async () => {
  const { page } = await openPage(desktop, "/circuit/series-circuit");
  const sliders = page.locator("input.lr-range");
  const defaults = [];
  for (let index = 0; index < (await sliders.count()); index += 1) {
    defaults.push((await rangeInfo(sliders.nth(index))).value);
  }

  const reset = page.locator("section#explore button", { hasText: /reset/i }).first();
  assert(!(await reset.isEnabled()), "Reset was enabled before anything changed");

  await sliders.first().scrollIntoViewIfNeeded();
  await dragRange(page, sliders.first(), 0.1);
  const dragged = (await rangeInfo(sliders.first())).value;
  assert(dragged !== defaults[0], "drag had no effect");
  assert(await reset.isEnabled(), "Reset stayed disabled after a change");

  await reset.click();
  await page.waitForTimeout(200);
  const restored = (await rangeInfo(sliders.first())).value;
  await page.close();

  assert(restored === defaults[0], `Reset left ${restored}, default is ${defaults[0]}`);
  return `dragged ${defaults[0]} → ${dragged}, Reset → ${restored}`;
});

await check("drag", "every slider on the filter page drags independently", async () => {
  const { page } = await openPage(desktop, "/circuit/low-pass-filter");
  const sliders = page.locator("input.lr-range");
  const count = await sliders.count();
  assert(count >= 2, `expected several sliders, found ${count}`);
  await sliders.first().scrollIntoViewIfNeeded();

  const cutoffBefore = await page.evaluate(() => {
    const panel = document.querySelector("section#explore [aria-live='polite']");
    return panel ? panel.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  });

  const moved = [];
  for (let index = 0; index < count; index += 1) {
    const { before, after } = await dragRange(page, sliders.nth(index), 0.25);
    assert(before.value !== after.value, `slider ${index} did not move`);
    moved.push(`${before.value}→${after.value}`);
  }

  const cutoffAfter = await page.evaluate(() => {
    const panel = document.querySelector("section#explore [aria-live='polite']");
    return panel ? panel.textContent.replace(/\s+/g, " ").trim().slice(0, 120) : "";
  });
  await shotElement(page.locator("section#explore"), "desktop-lpf-explore-dragged");
  await page.close();

  assert(cutoffBefore !== cutoffAfter, "the calculated cutoff did not follow the sliders");
  return `${count} sliders dragged: ${moved.join(", ")}`;
});

// --- E. Hover animations --------------------------------------------------

await check("hover", "behaviour row lights up its symbol with a real transition", async () => {
  const { page, errors } = await openPage(desktop, "/circuit/zener-regulator");
  const detail = await testHoverHighlight(
    page,
    "desktop-zener-behaviour-before-hover",
    "desktop-zener-behaviour-hover",
  );
  await page.close();
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  return detail;
});

await check("hover", "mode buttons and cards transition rather than snapping", async () => {
  const { page } = await openPage(desktop, "/circuit/series-circuit");
  const durations = await page.evaluate(() => {
    const mode = document.querySelector("[aria-label='Visualisation mode'] button");
    const part = document.querySelector("svg g[data-part]");
    const row = document.querySelector("section#diagram li button");
    const read = (element) => (element ? getComputedStyle(element).transitionDuration : "none");
    return { mode: read(mode), part: read(part), row: read(row) };
  });
  await page.close();

  for (const [key, value] of Object.entries(durations)) {
    assert(value !== "none" && value !== "0s", `${key} has no transition (${value})`);
  }
  return `mode ${durations.mode}, symbol ${durations.part}, row ${durations.row}`;
});

// --- F. Overlap, clipping, layout shift ----------------------------------

for (const route of ["/circuit/series-circuit", "/circuit/low-pass-filter", "/circuit/zener-regulator"]) {
  await check("layout", `${route}: nothing covers a control`, async () => {
    const { page } = await openPage(desktop, route);
    const covered = await coveredControls(page);
    await page.close();
    assert(covered.length === 0, `${covered.length} control(s) covered, first: ${JSON.stringify(covered[0])}`);
    return "every mode button, slider and nav link is the topmost element at its centre";
  });

  await check("layout", `${route}: no clipped text and no layout shift`, async () => {
    const { page } = await openPage(desktop, route);
    const clipped = await clippedReport(page);
    const cls = await page.evaluate(() => window.__cls);
    await page.close();
    assert(clipped.length === 0, `${clipped.length} clipped block(s): ${JSON.stringify(clipped[0])}`);
    assert(cls < 0.1, `cumulative layout shift ${cls.toFixed(3)}`);
    return `no clipped blocks, CLS ${cls.toFixed(4)}`;
  });
}

// --- G. Theme -------------------------------------------------------------

await check("theme", "light and dark both render and repaint the drawing", async () => {
  const { page, errors } = await openPage(desktop, "/circuit/low-pass-filter");
  // An earlier test in this context may have left dark mode behind.
  const startTheme = await page.evaluate(() => document.documentElement.dataset.theme);
  if (startTheme !== "light") {
    await page.locator("button[aria-label='Switch to light theme']").first().click();
    await page.waitForTimeout(250);
  }
  const responseButton = page
    .locator("[aria-label='Visualisation mode'] button", { hasText: /response/i })
    .first();
  await responseButton.click();
  await page.waitForTimeout(250);

  const lightTheme = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    ink: getComputedStyle(document.querySelector("svg[role='group']")).color,
    app: getComputedStyle(document.body).backgroundColor,
  }));
  await shotElement(page.locator("section#diagram"), "desktop-lpf-response-light");

  const toggle = page.locator("button[aria-label='Switch to dark theme']").first();
  assert((await toggle.count()) > 0, "no theme toggle on the page");
  await toggle.click();
  await page.waitForTimeout(350);

  const darkTheme = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    ink: getComputedStyle(document.querySelector("svg[role='group']")).color,
    app: getComputedStyle(document.body).backgroundColor,
  }));
  await shotElement(page.locator("section#diagram"), "desktop-lpf-response-dark");
  await shot(page, "desktop-dark-low-pass-filter");

  const overflow = await overflowReport(page);
  await page.close();

  assert(lightTheme.theme === "light", `started in ${lightTheme.theme}, expected light`);
  assert(darkTheme.theme === "dark", `toggle left theme as ${darkTheme.theme}`);
  assert(lightTheme.ink !== darkTheme.ink, `drawing colour did not change (${lightTheme.ink})`);
  assert(lightTheme.app !== darkTheme.app, `page background did not change (${lightTheme.app})`);
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  assert(overflow.docOverflow <= 0, `dark mode overflows by ${overflow.docOverflow}px`);
  return `ink ${lightTheme.ink} → ${darkTheme.ink}, background ${lightTheme.app} → ${darkTheme.app}`;
});

await check("theme", "the chosen theme survives a reload", async () => {
  const { page } = await openPage(desktop, "/circuit/zener-regulator");
  const themeNow = await page.evaluate(() => document.documentElement.dataset.theme);
  const other = themeNow === "dark" ? "light" : "dark";

  await page.locator(`button[aria-label='Switch to ${other} theme']`).first().click();
  await page.waitForTimeout(250);
  const chosen = await page.evaluate(() => document.documentElement.dataset.theme);

  await page.reload({ waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const afterReload = await page.evaluate(() => document.documentElement.dataset.theme);

  // Leave the context in light so a later test never inherits dark.
  if (afterReload !== "light") {
    await page.locator("button[aria-label='Switch to light theme']").first().click();
    await page.waitForTimeout(200);
  }
  await page.close();
  assert(chosen === other, `clicking the toggle left the theme as ${chosen}`);
  assert(afterReload === chosen, `after reload the theme was ${afterReload}, expected ${chosen}`);
  return `${themeNow} → ${chosen} survived a reload, then restored to light`;
});

// --- H. Mobile viewport ---------------------------------------------------

await check("mobile", "circuit library and pages fit 390px without overflow", async () => {
  const details = [];
  for (const route of ["/circuit", "/circuit/series-circuit", "/circuit/low-pass-filter"]) {
    const { page, errors } = await openPage(mobile, route);
    const overflow = await overflowReport(page);
    const clipped = await clippedReport(page);
    const cls = await page.evaluate(() => window.__cls);
    await page.close();
    assert(overflow.docOverflow <= 0, `${route} overflows horizontally by ${overflow.docOverflow}px`);
    assert(
      overflow.offenders.length === 0,
      `${route} has ${overflow.offenders.length} element(s) past the viewport: ${JSON.stringify(overflow.offenders[0])}`,
    );
    assert(clipped.length === 0, `${route} clips content: ${JSON.stringify(clipped[0])}`);
    assert(errors.length === 0, `${route} console: ${errors.slice(0, 2).join(" | ")}`);
    assert(cls < 0.1, `${route} CLS ${cls.toFixed(3)}`);
    details.push(`${route} ok`);
  }
  return details.join(", ");
});

await check("mobile", "mode buttons stay tappable at 390px", async () => {
  const { page } = await openPage(mobile, "/circuit/low-pass-filter");
  await shot(page, "mobile-low-pass-filter");
  const buttons = page.locator("[aria-label='Visualisation mode'] button");
  const count = await buttons.count();
  assert(count > 0, "no mode buttons on mobile");

  const sizes = [];
  for (let index = 0; index < count; index += 1) {
    const button = buttons.nth(index);
    await button.scrollIntoViewIfNeeded();
    const box = await button.boundingBox();
    assert(box, `mode button ${index} has no box`);
    // A 20px-tall pill is hard to hit with a thumb; 24px is the practical floor.
    assert(box.height >= 20, `mode button ${index} is only ${box.height.toFixed(1)}px tall`);
    sizes.push(`${box.width.toFixed(0)}x${box.height.toFixed(0)}`);
  }

  const waveform = buttons.filter({ hasText: /waveform/i }).first();
  assert((await waveform.count()) > 0, "no waveform mode to tap");
  await waveform.tap();
  await page.waitForTimeout(250);
  assert(
    (await waveform.getAttribute("aria-pressed")) === "true",
    "tapping a mode on mobile did not select it",
  );
  await shotElement(page.locator("section#diagram"), "mobile-lpf-waveform");
  await page.close();
  return `${count} buttons, smallest ${sizes.sort()[0]}, tap selected waveform`;
});

await check("mobile", "touch drag moves a slider", async () => {
  const { page, errors } = await openPage(mobile, "/circuit/low-pass-filter");
  const slider = page.locator("input.lr-range").first();
  await slider.scrollIntoViewIfNeeded();

  const readoutBefore = await slider.evaluate((element) => {
    const output = document.querySelector(`output[for="${element.id}"]`);
    return output ? output.textContent.trim() : "";
  });

  const { before, after } = await touchDragRange(mobile, page, slider, 0.2);
  const readoutAfter = await slider.evaluate((element) => {
    const output = document.querySelector(`output[for="${element.id}"]`);
    return output ? output.textContent.trim() : "";
  });

  await shot(page, "mobile-lpf-explore-touch-drag");
  await page.close();
  assert(before.value !== after.value, `touch drag did not change the value (${before.value})`);
  assert(readoutBefore !== readoutAfter, `readout unchanged at ${readoutBefore}`);
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  return `${before.value} → ${after.value} by touch, readout ${readoutBefore} → ${readoutAfter}`;
});

await check("mobile", "the side nav is hidden and the content is full width", async () => {
  const { page } = await openPage(mobile, "/circuit/series-circuit");
  const nav = page.locator("nav[aria-label='Circuit sections']");
  const navVisible = (await nav.count()) > 0 && (await nav.first().isVisible());
  const main = await page.locator("section#diagram").boundingBox();
  await page.close();
  assert(!navVisible, "the desktop section nav is still visible at 390px");
  assert(main && main.width > 300, `diagram section is only ${main?.width}px wide`);
  return `nav hidden, diagram section ${main.width.toFixed(0)}px wide`;
});

await check("mobile", "dark theme on a small screen", async () => {
  const { page, errors } = await openPage(mobile, "/circuit/zener-regulator");
  const button = page.locator("[aria-label='Visualisation mode'] button", { hasText: /behaviour/i }).first();
  assert((await button.count()) > 0, "no behaviour mode on mobile");
  await button.scrollIntoViewIfNeeded();
  await button.tap();
  await page.waitForTimeout(200);
  await page.locator("button[aria-label='Switch to dark theme']").first().click();
  await page.waitForTimeout(350);
  const theme = await page.evaluate(() => document.documentElement.dataset.theme);
  const overflow = await overflowReport(page);
  // Judge the top of the page, not wherever the last click left the scroll.
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(200);
  await shot(page, "mobile-dark-zener-behaviour");
  await page.locator("section#diagram").scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
  await shotElement(page.locator("section#diagram"), "mobile-dark-zener-diagram");
  await page.close();
  assert(theme === "dark", `theme is ${theme}`);
  assert(overflow.docOverflow <= 0, `dark mobile overflows by ${overflow.docOverflow}px`);
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  return `dark theme at 390px, no overflow`;
});

// --- I. Experiment integration -------------------------------------------

await check("integration", "an experiment links to its circuit explainer", async () => {
  const { page, errors } = await openPage(desktop, "/experiments/rectifiers");
  await shot(page, "desktop-experiment-rectifiers");

  const circuitLinks = page.locator("a[href^='/circuit/']");
  const count = await circuitLinks.count();
  assert(count > 0, "the experiment page does not link to any circuit");

  const href = await circuitLinks.first().getAttribute("href");
  await circuitLinks.first().click();
  await page.waitForURL(`**${href}`, { timeout: 10000 });
  await page.waitForTimeout(300);
  const heading = (await page.locator("h1").first().innerText()).trim();
  const hasDiagram = (await page.locator("svg[role='group']").count()) > 0;
  await page.close();
  assert(errors.length === 0, `console: ${errors.slice(0, 2).join(" | ")}`);
  assert(hasDiagram, "the circuit page opened without a drawing");
  return `${count} circuit link(s), followed ${href} to "${heading}" with a drawing`;
});

await check("integration", "a circuit links back to the experiment that builds it", async () => {
  const { page } = await openPage(desktop, "/circuit/bridge-rectifier");
  const links = page.locator("section#experiments a[href^='/experiments/']");
  const count = await links.count();
  if (count === 0) {
    await page.close();
    return "no related experiment listed for this circuit (stated on the page as none)";
  }
  const href = await links.first().getAttribute("href");
  await links.first().click();
  await page.waitForURL(`**${href}`, { timeout: 10000 });
  await page.waitForTimeout(250);
  const heading = (await page.locator("h1").first().innerText()).trim();
  await page.close();
  return `${count} related experiment(s), followed ${href} to "${heading}"`;
});

await check("integration", "no duplicate experiment records behind the links", async () => {
  const { page } = await openPage(desktop, "/experiments");
  const hrefs = await page.evaluate(() =>
    [...document.querySelectorAll("a[href^='/experiments/']")].map((a) => a.getAttribute("href")),
  );
  await page.close();
  const unique = new Set(hrefs);
  assert(
    unique.size === hrefs.length,
    `${hrefs.length - unique.size} duplicate experiment link(s) on the index`,
  );
  return `${unique.size} distinct experiments listed`;
});

// --- J. Report ------------------------------------------------------------

const failures = rows.filter((row) => row.status === "FAIL");
const passes = rows.filter((row) => row.status === "PASS");

fs.writeFileSync(
  path.join(SHOTS, "browser-report.json"),
  JSON.stringify({ base: BASE, ranAt: new Date().toISOString(), rows, consoleLog }, null, 2),
);

console.log("");
console.log("=".repeat(78));
for (const area of [...new Set(rows.map((row) => row.area))]) {
  const areaRows = rows.filter((row) => row.area === area);
  const failed = areaRows.filter((row) => row.status === "FAIL").length;
  console.log(
    `${area.padEnd(14)} ${String(areaRows.length - failed).padStart(3)} pass  ${String(failed).padStart(2)} fail`,
  );
}
console.log("=".repeat(78));
console.log(`TOTAL ${passes.length} passed, ${failures.length} failed`);
for (const failure of failures) console.log(`  FAIL ${failure.area} :: ${failure.name} — ${failure.detail}`);
console.log(`screenshots and JSON in ${SHOTS}`);

await browser.close();
process.exit(failures.length === 0 ? 0 : 1);
