import { describe, expect, it } from "../support/harness";

import {
  ADAPTION_BASE_URL,
  DEFAULT_MODEL,
  isTruthyFlag,
  publicAiConfig,
  resolveAiConfig,
} from "@/lib/ai/config";

/**
 * The configuration matrix.
 *
 * This is the file that decides whether the app is allowed to spend money, so
 * every branch is pinned. The most important assertion is the last one: the
 * resolved object must not carry the key, so no route can leak what it never
 * receives.
 */

const KEY = "pt_live_example_value_never_real";

describe("resolveAiConfig", () => {
  it("is not configured when the key is missing", () => {
    const config = resolveAiConfig({ ADAPTION_MODEL: "some-model" });

    expect(config.configured).toBe(false);
    expect(config.reason).toContain("ADAPTION_API_KEY is not set");
  });

  it("is not configured when the key is present but blank", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: "   " });
    expect(config.configured).toBe(false);
  });

  it("is configured when a key is present and demo is not forced", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY });

    expect(config.configured).toBe(true);
    expect(config.reason).toBe("");
    expect(config.webSearch).toBe(true);
  });

  it("refuses to call anything when the demo switch is on, even with a key", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY, LABREADY_FORCE_DEMO: "true" });

    expect(config.configured).toBe(false);
    expect(config.forcedDemo).toBe(true);
    expect(config.reason).toContain("LABREADY_FORCE_DEMO");
  });

  it("treats a blank demo switch as off", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY, LABREADY_FORCE_DEMO: "" });
    expect(config.configured).toBe(true);
  });

  it("falls back to the default model when none is set", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY });
    expect(config.model).toBe(DEFAULT_MODEL);
  });

  it("keeps a configured model", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY, ADAPTION_MODEL: "glm-5.2" });
    expect(config.model).toBe("glm-5.2");
  });

  it("uses the documented Adaption base URL", () => {
    const config = resolveAiConfig({});
    expect(config.baseUrl).toBe(ADAPTION_BASE_URL);
    expect(ADAPTION_BASE_URL).toBe("https://api.prod.adaptionlabs.ai/api/v1");
  });

  it("reports a pinned dataset id as configured and available, never operational", () => {
    const config = resolveAiConfig({
      ADAPTION_API_KEY: KEY,
      ADAPTION_DATASET_ID: "ds_123",
    });

    expect(config.datasetId).toBe("ds_123");
    expect(config.datasetName).toBeNull();
    expect(config.fileSearch.configured).toBe(true);
    expect(config.fileSearch.available).toBe(true);
    // Not proven: nothing records a successful retrieval, so it cannot be claimed.
    expect(config.fileSearch.operational).toBe(false);
    expect(config.fileSearch.reason).toContain("retrieval index");
  });

  it("does not call a dataset name retrieval, because a name is never resolved to an id", () => {
    const config = resolveAiConfig({
      ADAPTION_API_KEY: KEY,
      ADAPTION_DATASET_NAME: "Electrical-engineering",
    });

    expect(config.datasetId).toBeNull();
    expect(config.datasetName).toBe("Electrical-engineering");
    // The regression: this used to be `true`, which overstated what was sent.
    expect(config.fileSearch.configured).toBe(false);
    expect(config.fileSearch.available).toBe(false);
    expect(config.fileSearch.operational).toBe(false);
    expect(config.fileSearch.reason).toContain("ADAPTION_DATASET_ID");
  });

  it("does not offer file search with no dataset configured", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY });

    expect(config.fileSearch.configured).toBe(false);
    expect(config.fileSearch.available).toBe(false);
    expect(config.fileSearch.operational).toBe(false);
  });

  it("keeps retrieval unavailable without a key, even with a dataset id", () => {
    const config = resolveAiConfig({ ADAPTION_DATASET_ID: "ds_123" });

    expect(config.fileSearch.configured).toBe(true);
    expect(config.fileSearch.available).toBe(false);
    expect(config.fileSearch.reason).toContain("ADAPTION_API_KEY");
  });

  it("keeps retrieval unavailable when the demo switch blocks every call", () => {
    const config = resolveAiConfig({
      ADAPTION_API_KEY: KEY,
      ADAPTION_DATASET_ID: "ds_123",
      LABREADY_FORCE_DEMO: "true",
    });

    expect(config.fileSearch.configured).toBe(true);
    expect(config.fileSearch.available).toBe(false);
    expect(config.fileSearch.reason).toContain("LABREADY_FORCE_DEMO");
  });

  it("does not offer web search when unconfigured", () => {
    const config = resolveAiConfig({});
    expect(config.webSearch).toBe(false);
  });

  it("never carries the key in the resolved object", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY });
    const serialised = JSON.stringify(config);

    expect(serialised).not.toContain(KEY);
    // And there is no field that could hold it.
    expect(Object.keys(config)).not.toContain("apiKey");
    expect(Object.keys(config)).not.toContain("key");
  });

  it("passes through the public projection unchanged", () => {
    const config = resolveAiConfig({ ADAPTION_API_KEY: KEY });
    expect(publicAiConfig(config)).toEqual(config);
  });
});

describe("isTruthyFlag", () => {
  const FLAGS: [string, boolean][] = [
    ["true", true],
    ["TRUE", true],
    ["1", true],
    ["yes", true],
    [" yes ", true],
    ["false", false],
    ["0", false],
    ["", false],
    ["off", false],
  ];

  it.each(FLAGS)("reads %s as %s", (value, expected) => {
    expect(isTruthyFlag(value)).toBe(expected);
  });

  it("treats an absent value as false", () => {
    expect(isTruthyFlag(undefined)).toBe(false);
  });
});
