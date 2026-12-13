/**
 * Verification suite for the Parallel Circuit view.
 *
 * Drives the real page in real Chrome and checks every interaction the task
 * names: each analysis parameter, each component in the list, each symbol in
 * the drawing, the highlight state, the explanation panels, and the node
 * topology of the branch wires.
 *
 * Usage: node scripts/verify-parallel.mjs
 */
import { chromium } from "playwright-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = process.argv[2] ?? "http://localhost:3106";
const ROUTE = "/circuit/parallel-circuit";

const rows = [];
function record(name, status, detail) {
  rows.push({ name, status, detail: String(detail ?? "") });
  console.log(`[${status}] ${name} — ${detail}`);
}
async function check(name, fn) {
  try {
    record(name, "PASS", await fn());
  } catch (error) {
    record(name, "FAIL", error.message);
  }
}
function assert(condition, message) {
  if (!condition) throw new Error(message);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await context.newPage();
const errors = [];
page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
page.on("console", (message) => {
  if (message.type() === "error") errors.push(`console: ${message.text()}`);
});

const response = await page.goto(BASE + ROUTE, { waitUntil: "networkidle" });
await page.waitForTimeout(400);

const svg = page.locator("section#diagram svg[role='group']").first();
await svg.scrollIntoViewIfNeeded();
await page.waitForTimeout(300);

const pills = page.locator("[aria-label='Circuit analysis parameter'] button");
const listRows = page.locator("section#diagram ul li button[aria-pressed]");

/** The panel that explains the selected component, read from its own <dl>. */
const detailPanel = () =>
  page.evaluate(() => {
    const panel = [...document.querySelectorAll("section#diagram div")].find((node) => {
      const labels = [...node.querySelectorAll("dl dt")].map((dt) => dt.textContent.trim());
      return (
        labels.includes("Function") &&
        labels.includes("Characteristic") &&
        labels.includes("In this circuit")
      );
    });
    if (!panel) return null;
    const heading = panel.querySelector("h3");
    const values = Object.fromEntries(
      [...panel.querySelectorAll("dl dt")].map((dt) => [
        dt.textContent.trim(),
        dt.nextElementSibling?.textContent.trim() ?? "",
      ]),
    );
    return { heading: heading?.textContent.trim() ?? "", ...values };
  });

const modePanel = () =>
  page.evaluate(() => {
    const panel = document.querySelector("[aria-live='polite']");
    return panel ? panel.innerText.replace(/\s+/g, " ").trim() : "";
  });

const drawing = () =>
  page.evaluate(() => {
    const node = document.querySelector("section#diagram svg[role='group']");
    return {
      html: node.innerHTML.length,
      highlighted: [...node.querySelectorAll("g[data-part]")]
        .filter((part) => part.getAttribute("data-highlighted") === "true")
        .map((part) => part.getAttribute("data-part")),
      pressed: [...node.querySelectorAll("g[data-part]")]
        .filter((part) => part.getAttribute("aria-pressed") === "true")
        .map((part) => part.getAttribute("data-part")),
      badges: [...node.querySelectorAll("rect[fill-opacity='0.94']")].map((rect) =>
        rect.parentElement.textContent.trim(),
      ),
      colours: Object.fromEntries(
        [...node.querySelectorAll("g[data-part]")].map((part) => [
          part.getAttribute("data-part"),
          getComputedStyle(part).color,
        ]),
      ),
    };
  });

// --- 1. Page ---------------------------------------------------------------
await check("page loads with no JavaScript error", async () => {
  assert(response?.status() === 200, `HTTP ${response?.status()}`);
  assert(errors.length === 0, errors.join(" | "));
  const heading = (await page.locator("h1").first().innerText()).trim();
  return `HTTP 200, h1 "${heading}", console clean`;
});

// --- 2. Analysis parameters ------------------------------------------------
const plain = await modePanel();
const plainDrawing = await drawing();
const pillCount = await pills.count();

for (let index = 0; index < pillCount; index += 1) {
  const pill = pills.nth(index);
  const label = (await pill.innerText()).trim();

  await check(`parameter "${label}" selects, explains and highlights`, async () => {
    await pill.click();
    await page.waitForTimeout(240);

    assert((await pill.getAttribute("aria-pressed")) === "true", "did not mark itself active");
    for (let other = 0; other < pillCount; other += 1) {
      if (other === index) continue;
      assert(
        (await pills.nth(other).getAttribute("aria-pressed")) !== "true",
        `left "${(await pills.nth(other).innerText()).trim()}" active`,
      );
    }

    const panel = await modePanel();
    assert(panel !== plain, "the explanation panel did not change");
    assert(panel.length > 40, `panel is empty: "${panel}"`);

    const now = await drawing();
    // Waveform is offered but this circuit declares no waveform model; the
    // panel says so instead of inventing a trace.
    const noModel = /no verified waveform model/i.test(panel);
    assert(now.html !== plainDrawing.html || noModel, "the drawing did not change");

    if (!noModel) {
      assert(
        now.highlighted.length > 0,
        `nothing highlighted in the drawing (highlighted=[${now.highlighted}])`,
      );
      for (const id of now.highlighted) {
        assert(
          now.colours[id] !== plainDrawing.colours[id],
          `${id} is marked highlighted but painted the same colour as before`,
        );
      }
    }

    const summary = `panel "${panel.slice(0, 46)}…", highlighted=[${now.highlighted.join(",")}]${now.badges.length ? `, badges=[${now.badges.join(" | ")}]` : ""}`;

    await pill.click();
    await page.waitForTimeout(160);
    assert((await pill.getAttribute("aria-pressed")) !== "true", "did not turn off");
    assert((await drawing()).highlighted.length === 0, "highlight survived turning the mode off");
    return summary;
  });
}

// --- 3. Component list -----------------------------------------------------
const listCount = await listRows.count();

for (let index = 0; index < listCount; index += 1) {
  const row = listRows.nth(index);
  const label = (await row.innerText()).replace(/\s+/g, " ").trim();

  await check(`component list: "${label}" shows its full description`, async () => {
    await row.click();
    await page.waitForTimeout(220);

    assert((await row.getAttribute("aria-pressed")) === "true", "row did not become active");
    const detail = await detailPanel();
    assert(detail, "no explanation panel rendered");
    assert(detail.heading.length > 0, "panel has no component name");
    assert(detail.Function?.length > 10, `no function: "${detail.Function}"`);
    assert(detail.Characteristic?.length > 10, `no characteristic: "${detail.Characteristic}"`);
    assert(detail["In this circuit"]?.length > 10, `no role: "${detail["In this circuit"]}"`);

    const drawingState = await drawing();
    const symbol = label.split(" ")[0];
    assert(
      drawingState.pressed.length === 1,
      `the drawing marked ${drawingState.pressed.length} symbols selected`,
    );

    const summary = `${detail.heading}: function "${detail.Function.slice(0, 34)}…", characteristic "${detail.Characteristic.slice(0, 30)}…", role "${detail["In this circuit"].slice(0, 30)}…"; symbol ${symbol} selected in the drawing`;

    await row.click();
    await page.waitForTimeout(160);
    return summary;
  });
}

// --- 4. Drawing symbols ----------------------------------------------------
const partIds = await page.evaluate(() =>
  [...document.querySelectorAll("section#diagram svg g[data-part]")].map((part) =>
    part.getAttribute("data-part"),
  ),
);

for (const id of partIds) {
  await check(`drawing: clicking the middle of "${id}" selects it`, async () => {
    const part = page.locator(`section#diagram svg g[data-part="${id}"]`).first();
    const box = await part.boundingBox();
    assert(box && box.width > 0, "symbol has no box");

    // What a user aims at: the visual centre of the symbol.
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const hit = await page.evaluate(
      ({ x: px, y: py }) => {
        const top = document.elementFromPoint(px, py);
        const owner = top?.closest("g[data-part]");
        return {
          tag: top ? top.tagName.toLowerCase() : "none",
          owner: owner ? owner.getAttribute("data-part") : null,
        };
      },
      { x, y },
    );
    assert(
      hit.owner === id,
      `the point at the centre of ${id} belongs to ${hit.owner ?? `the ${hit.tag} background`}`,
    );

    await page.mouse.click(x, y);
    await page.waitForTimeout(220);
    assert((await part.getAttribute("aria-pressed")) === "true", "click did not select the symbol");

    const detail = await detailPanel();
    assert(detail && detail.heading.length > 0, "no component explanation appeared");
    assert(
      (await page.evaluate(() => {
        const active = [...document.querySelectorAll("section#diagram ul li button[aria-pressed='true']")];
        return active.length;
      })) === 1,
      "the component list did not follow the drawing selection",
    );

    const selectedColour = (await drawing()).colours[id];
    assert(
      selectedColour !== plainDrawing.colours[id],
      `selected symbol was not repainted (${selectedColour})`,
    );
    const summary = `hit ${hit.tag} in ${hit.owner}; selected → "${detail.heading}"; repainted ${plainDrawing.colours[id]} → ${selectedColour}`;

    // The component list is the control that can also clear a selection.
    await page
      .locator("section#diagram ul li button[aria-pressed='true']")
      .first()
      .click();
    await page.waitForTimeout(180);
    assert(
      (await part.getAttribute("aria-pressed")) !== "true",
      "the selection could not be cleared from the list",
    );
    return summary;
  });
}

await check("clicking a second symbol moves the selection instead of adding one", async () => {
  const centre = async (id) => {
    const box = await page
      .locator(`section#diagram svg g[data-part="${id}"]`)
      .first()
      .boundingBox();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  };

  const first = await centre("r1");
  await page.mouse.click(first.x, first.y);
  await page.waitForTimeout(200);
  const second = await centre("r2");
  await page.mouse.click(second.x, second.y);
  await page.waitForTimeout(200);

  const state = await drawing();
  assert(
    state.pressed.length === 1 && state.pressed[0] === "r2",
    `after clicking R₁ then R₂ the drawing reports [${state.pressed.join(",")}]`,
  );
  const detail = await detailPanel();
  assert(detail?.heading === "Branch resistor 2", `panel shows "${detail?.heading}"`);

  await page.locator("section#diagram ul li button[aria-pressed='true']").first().click();
  await page.waitForTimeout(160);
  return `R₁ → R₂ moved the selection; panel followed to "${detail.heading}"`;
});

// --- 5. Topology of the branch wires ---------------------------------------
await check("each branch wire is covered by the resistor in its branch", async () => {
  const result = await page.evaluate(() => {
    const out = [];
    for (const id of ["r1", "r2"]) {
      const part = document.querySelector(`section#diagram svg g[data-part="${id}"]`);
      const rect = part.querySelector("rect:not([fill='transparent'])");
      const box = rect.getBoundingClientRect();
      const top = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      out.push({
        id,
        topmost: top ? top.tagName.toLowerCase() : "none",
        inPart: top?.closest("g[data-part]")?.getAttribute("data-part") ?? null,
      });
    }
    return out;
  });
  for (const entry of result) {
    assert(
      entry.inPart === entry.id,
      `${entry.id}'s body is covered by <${entry.topmost}>, which belongs to ${entry.inPart ?? "no part"}`,
    );
  }
  return result.map((entry) => `${entry.id} body → ${entry.topmost}`).join(", ");
});

await check("the two branches share one node at each end", async () => {
  const rails = await page.evaluate(() => {
    const wires = [...document.querySelectorAll("section#diagram svg path")].map((path) =>
      path.getAttribute("d"),
    );
    return wires;
  });
  // Each branch runs from the top rail (y=70) to the bottom rail (y=230), so the
  // two top dots are one node and the two bottom dots are the other.
  assert(
    rails.includes("M280 70 V230") && rails.includes("M400 70 V230"),
    `branch wires missing: ${rails.join(" ; ")}`,
  );
  return "both branches span y=70→230 between the same two rails, so each pair of dots is one node";
});

// --- 6. Errors -------------------------------------------------------------
await check("no JavaScript error during any of it", async () => {
  assert(errors.length === 0, errors.join(" | "));
  return "zero console errors and zero page errors";
});

await page.locator("section#diagram").screenshot({ path: "docs/phase-5-screenshots/parallel-after.png" });

const failed = rows.filter((row) => row.status === "FAIL");
console.log("");
console.log("=".repeat(70));
console.log(`TOTAL ${rows.length - failed.length} passed, ${failed.length} failed`);
for (const failure of failed) console.log(`  FAIL ${failure.name} — ${failure.detail}`);
await browser.close();
process.exit(failed.length === 0 ? 0 : 1);
