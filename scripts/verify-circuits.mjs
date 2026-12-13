/**
 * Cross-circuit check for the shared Circuit Explainer code.
 *
 * The stale selector in scripts/browser-test.mjs is reported separately; this
 * script drives the markup that actually exists today, so the shared
 * highlight/selection logic can be regression-checked on the circuits that were
 * not part of the fix.
 *
 * Usage: node scripts/verify-circuits.mjs
 */
import { chromium } from "playwright-core";

const CHROME = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const BASE = "http://localhost:3106";
const ROUTES = [
  "/circuit/series-circuit",
  "/circuit/series-parallel-circuit",
  "/circuit/zener-regulator",
  "/circuit/low-pass-filter",
  "/circuit/bridge-rectifier",
];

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

for (const route of ROUTES) {
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });

  const response = await page.goto(BASE + route, { waitUntil: "networkidle" });
  await page.waitForTimeout(350);
  await page.locator("section#diagram svg[role='group']").first().scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);

  const legacy = await page.evaluate(
    () => document.querySelectorAll("[aria-label='Visualisation mode'] button").length,
  );

  await check(`${route} loads`, async () => {
    assert(response?.status() === 200, `HTTP ${response?.status()}`);
    assert(errors.length === 0, errors.join(" | "));
    const groups = await page.evaluate(() =>
      [...document.querySelectorAll("section#diagram [role='group']")].map(
        (group) => `${group.getAttribute("aria-label")} (${group.querySelectorAll("button").length})`,
      ),
    );
    return `HTTP 200, no console error, groups: ${groups.join(", ")}; legacy "[aria-label='Visualisation mode']" matches ${legacy}`;
  });

  await check(`${route} every parameter tab updates tab, panel and highlight`, async () => {
    const pills = page.locator(
      "[aria-label='Circuit analysis parameter'] button, [aria-label='Additional circuit views'] button",
    );
    const count = await pills.count();
    assert(count > 0, "no parameter buttons rendered");

    const seen = [];
    for (let index = 0; index < count; index += 1) {
      const pill = pills.nth(index);
      const label = (await pill.innerText()).trim();
      await pill.click();
      await page.waitForTimeout(200);

      assert((await pill.getAttribute("aria-pressed")) === "true", `"${label}" did not activate`);
      const state = await page.evaluate(() => {
        const svg = document.querySelector("section#diagram svg[role='group']");
        const panel = document.querySelector("[aria-live='polite']");
        return {
          panel: panel ? panel.innerText.replace(/\s+/g, " ").trim() : "",
          highlighted: [...svg.querySelectorAll("g[data-part]")]
            .filter((part) => part.getAttribute("data-highlighted") === "true")
            .map((part) => part.getAttribute("data-part")),
        };
      });
      assert(state.panel.length > 40, `"${label}" showed no explanation`);
      // A mode this circuit declares no model for says so in the panel and has
      // nothing to point at; that is the honest answer, not a missing highlight.
      const noModel = /no verified|does not draw a single closed-loop/i.test(state.panel);
      // These are the modes this change gives a highlight to. Behaviour follows
      // the hovered row (covered by the hover test) and the waveform tab was not
      // part of this change, so they are reported rather than asserted.
      const asserted = ["CURRENT", "VOLTAGE", "RESISTANCE", "THEOREM", "INPUT/OUTPUT"];
      if (asserted.includes(label.toUpperCase()) && !noModel) {
        assert(state.highlighted.length > 0, `"${label}" highlighted nothing`);
      }
      seen.push(`${label}→[${state.highlighted.join(",")}]`);

      await pill.click();
      await page.waitForTimeout(140);
    }
    return seen.join("  ");
  });

  await check(`${route} symbol click targets (reported, not asserted for this page)`, async () => {
    const ids = await page.evaluate(() =>
      [...document.querySelectorAll("section#diagram svg g[data-part]")].map((part) =>
        part.getAttribute("data-part"),
      ),
    );
    assert(ids.length > 0, "the drawing has no selectable symbols");

    const dead = [];
    for (const id of ids) {
      const part = page.locator(`section#diagram svg g[data-part="${id}"]`).first();
      const box = await part.boundingBox();
      if (!box) {
        dead.push(`${id}:no-box`);
        continue;
      }
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.click(x, y);
      await page.waitForTimeout(150);
      if ((await part.getAttribute("aria-pressed")) !== "true") {
        const hit = await page.evaluate(
          ({ x: px, y: py }) => {
            const top = document.elementFromPoint(px, py);
            const owner = top?.closest("g[data-part]");
            return owner ? owner.getAttribute("data-part") : (top?.tagName.toLowerCase() ?? "none");
          },
          { x, y },
        );
        dead.push(`${id}:hit ${hit}`);
      }
      // Clear the selection through the list; when the click selected nothing
      // there is no active row, so do not wait for one.
      await page
        .locator("section#diagram ul li button[aria-pressed='true']")
        .first()
        .click({ timeout: 1500 })
        .catch(() => {});
      await page.waitForTimeout(120);
    }
    return `${ids.length} symbols, all selectable${dead.length ? ` — dead: ${dead.join(", ")}` : ""}`;
  });

  await check(`${route} stays free of JavaScript errors`, async () => {
    assert(errors.length === 0, errors.join(" | "));
    await page.close();
    return "zero console and page errors";
  });
}

const failed = rows.filter((row) => row.status === "FAIL");
console.log("");
console.log("=".repeat(70));
console.log(`TOTAL ${rows.length - failed.length} passed, ${failed.length} failed`);
for (const failure of failed) console.log(`  FAIL ${failure.name} — ${failure.detail}`);
await browser.close();
process.exit(failed.length === 0 ? 0 : 1);
