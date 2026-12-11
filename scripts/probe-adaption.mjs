/**
 * Adaption API read-only probe for LabReady AI.
 *
 * SAFETY CONTRACT
 *  - Only GET requests. No inference, no dataset writes, no credit spend.
 *  - The API key is never printed, logged, or included in output.
 *  - Nothing is invented: every line printed comes from a real HTTP response.
 *
 * USAGE
 *   node scripts/probe-adaption.mjs
 *
 * Reads ADAPTION_API_KEY from the environment, or from .env.local if present.
 */

import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const BASE_URL = "https://api.prod.adaptionlabs.ai/api/v1";

/** Minimal .env.local reader so we do not need a dependency. */
function loadEnvLocal() {
  const path = resolve(process.cwd(), ".env.local");
  if (!existsSync(path)) return;
  const text = readFileSync(path, "utf8");
  for (const rawLine of text.split(/\r?\n/)) {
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

const REDACTED = "[REDACTED]";

function fail(message) {
  console.log(`\nFAILED  ${message}`);
  process.exitCode = 1;
}

async function request(path, apiKey) {
  const started = Date.now();
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        Accept: "application/json",
      },
      signal: AbortSignal.timeout(30_000),
    });
    const ms = Date.now() - started;
    const text = await res.text();

    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }

    return { ok: res.ok, status: res.status, ms, body, raw: text };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      ms: Date.now() - started,
      body: null,
      raw: "",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

function describeError(result) {
  if (result.error) return result.error;
  const body = result.body;
  if (body && typeof body === "object") {
    const message =
      body.message ?? body.error?.message ?? body.error ?? body.detail;
    if (typeof message === "string") return message;
  }
  return (result.raw || "").slice(0, 300) || "(empty response body)";
}

async function main() {
  console.log("=".repeat(70));
  console.log("LabReady AI - Adaption read-only probe");
  console.log(`Base URL : ${BASE_URL}`);
  console.log(`Mode     : GET only (no inference, no credit spend)`);
  console.log("=".repeat(70));

  loadEnvLocal();

  const apiKey = process.env.ADAPTION_API_KEY?.trim();

  if (!apiKey) {
    fail(
      "ADAPTION_API_KEY is not set.\n" +
        "  Add it to .env.local (gitignored) as:\n" +
        "      ADAPTION_API_KEY=pt_live_...\n" +
        "  Create the key at https://adaptionlabs.ai/app/settings?tab=api_keys\n" +
        "  It is shown only once. Never commit it or paste it into chat.",
    );
    return;
  }

  console.log(`Key      : ${REDACTED} (length ${apiKey.length}, prefix ${apiKey.slice(0, 7)}...)`);

  // ---- 1. Models -------------------------------------------------------
  console.log("\n[1/4] GET /models");
  const models = await request("/models", apiKey);

  if (!models.ok) {
    console.log(`  status : ${models.status} (${models.ms} ms)`);
    console.log(`  detail : ${describeError(models)}`);
    if (models.status === 401) {
      fail("Key rejected (401). Check the key is valid, not expired, and not revoked.");
    } else if (models.status === 403) {
      fail("Key lacks permission (403). The key may be scoped without inference access.");
    }
  } else {
    console.log(`  status : ${models.status} (${models.ms} ms)`);
    const list = Array.isArray(models.body?.data)
      ? models.body.data
      : Array.isArray(models.body?.models)
        ? models.body.models
        : Array.isArray(models.body)
          ? models.body
          : [];

    console.log(`  models : ${list.length} available to this key`);
    for (const model of list) {
      const id = model?.id ?? model?.model_id ?? model?.name ?? "(unknown id)";
      const ctx =
        model?.context_window ??
        model?.context_length ??
        model?.max_context_tokens ??
        null;
      console.log(`    - ${id}${ctx ? `  (context: ${ctx})` : ""}`);
    }
    if (list.length === 0) {
      console.log("    (response parsed but contained no model entries)");
      console.log(`    raw: ${(models.raw || "").slice(0, 400)}`);
    }
  }

  // ---- 2. Datasets -----------------------------------------------------
  console.log("\n[2/4] GET /datasets");
  const datasets = await request("/datasets?limit=100", apiKey);
  let datasetList = [];

  if (!datasets.ok) {
    console.log(`  status : ${datasets.status} (${datasets.ms} ms)`);
    console.log(`  detail : ${describeError(datasets)}`);
  } else {
    datasetList = Array.isArray(datasets.body?.datasets)
      ? datasets.body.datasets
      : Array.isArray(datasets.body?.data)
        ? datasets.body.data
        : Array.isArray(datasets.body)
          ? datasets.body
          : [];

    console.log(`  status : ${datasets.status} (${datasets.ms} ms)`);
    console.log(`  count  : ${datasetList.length}`);

    if (datasetList.length === 0) {
      console.log("  NOTE   : the account reports no datasets.");
    }

    for (const ds of datasetList) {
      const id = ds?.dataset_id ?? ds?.id ?? "(unknown id)";
      console.log(
        `\n  name   : ${ds?.name ?? "(unnamed)"}\n` +
          `  id     : ${id}\n` +
          `  status : ${ds?.status ?? "(unknown)"}\n` +
          `  rows   : ${ds?.row_count ?? "(unknown)"}\n` +
          `  created: ${ds?.created_at ?? "(unknown)"}`,
      );
    }
  }

  // ---- 3. Target dataset detail ---------------------------------------
  // Prefer an explicit ADAPTION_DATASET_ID, otherwise match on the known name.
  const configuredId = process.env.ADAPTION_DATASET_ID?.trim();
  const targetName = process.env.ADAPTION_DATASET_NAME?.trim();
  const matched =
    datasetList.find((ds) => configuredId && (ds.dataset_id ?? ds.id) === configuredId) ??
    datasetList.find(
      (ds) =>
        targetName &&
        typeof ds?.name === "string" &&
        ds.name.toLowerCase().includes(targetName.toLowerCase()),
    ) ??
    datasetList[0];

  const datasetId = matched?.dataset_id ?? matched?.id;

  console.log("\n[3/4] GET /datasets/{dataset_id}");
  if (!datasetId) {
    console.log("  skipped: no dataset id available from the listing.");
  } else {
    console.log(`  id     : ${datasetId}`);
    const detail = await request(`/datasets/${datasetId}`, apiKey);
    if (!detail.ok) {
      console.log(`  status : ${detail.status} (${detail.ms} ms)`);
      console.log(`  detail : ${describeError(detail)}`);
    } else {
      console.log(`  status : ${detail.status} (${detail.ms} ms)`);
      console.log(`  body   : ${JSON.stringify(detail.body).slice(0, 1200)}`);
    }
  }

  // ---- 4. Retrieval index status --------------------------------------
  console.log("\n[4/4] GET /datasets/{dataset_id}/retrieval-index");
  if (!datasetId) {
    console.log("  skipped: no dataset id available.");
  } else {
    const index = await request(`/datasets/${datasetId}/retrieval-index`, apiKey);
    if (!index.ok) {
      console.log(`  status : ${index.status} (${index.ms} ms)`);
      console.log(`  detail : ${describeError(index)}`);
      console.log(
        "  meaning: the dataset is NOT confirmed searchable via file_search yet.",
      );
    } else {
      console.log(`  status : ${index.status} (${index.ms} ms)`);
      console.log(`  body   : ${JSON.stringify(index.body).slice(0, 800)}`);
    }
  }

  console.log("\n" + "=".repeat(70));
  console.log("Probe complete. No inference calls were made and no credits spent.");
  console.log("=".repeat(70));
}

main().catch((error) => {
  console.error("Probe crashed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
