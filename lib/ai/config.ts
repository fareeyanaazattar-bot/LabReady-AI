/**
 * Provider configuration, resolved on the server and described to the client.
 *
 * This module is the one place that knows an API key exists. It is deliberately
 * split into two halves:
 *
 * - `resolveAiConfig(env)` is a pure function over an environment map, so the
 *   whole matrix — key present, key absent, demo forced, model unset — is
 *   covered by tests without a network or a real secret.
 * - `readAiConfig()` reads `process.env` and is only ever imported by route
 *   handlers. Nothing in `lib/assistant`, `lib/experiments` or any component
 *   imports it, so the key cannot reach the browser through this file.
 *
 * The returned object never carries the key, only `configured: boolean`. A
 * status endpoint can therefore describe the setup to the UI without leaking
 * anything: there is no field to leak it through.
 */

/**
 * The Adaption inference gateway.
 *
 * Verified against the published API reference rather than assumed: the base
 * URL, the `/models` list, the `/datasets/{id}/retrieval-index` status call and
 * the Responses API all appear in the official documentation. See
 * `docs/PHASE-4B-AI-INTERNET-INTEGRATION.md` §2 for the citations.
 */
export const ADAPTION_BASE_URL = "https://api.prod.adaptionlabs.ai/api/v1";

/** The model the project was configured for. Not a claim that the key can use it. */
export const DEFAULT_MODEL = "qwen3.5-397b";

/**
 * What the app can say about its AI setup.
 *
 * Every field is either a boolean, a public identifier, or a sentence written to
 * be shown to a student. None of them is derived from the secret.
 */
export type AiConfig = {
  /** True only when a key is present, demo is not forced, and a model is set. */
  configured: boolean;
  /**
   * Why the app is not configured, in words a student can act on. Empty when
   * `configured` is true.
   */
  reason: string;
  /** Public model id. Safe to display; it is not a credential. */
  model: string;
  baseUrl: string;
  /** Public dataset id, when pinned. Safe to display. */
  datasetId: string | null;
  /** The substring used to discover the dataset when no id is pinned. */
  datasetName: string | null;
  /** True when `LABREADY_FORCE_DEMO=true`, which blocks every call by choice. */
  forcedDemo: boolean;
  /**
   * Whether internet research is available.
   *
   * Adaption's Responses API documents `web_search` as a first-party tool, so
   * the capability follows the same gate as the model: no key, no research.
   */
  webSearch: boolean;
  /**
   * Whether a photograph can be analysed.
   *
   * The same gate as the model: the configured model is the multimodal one, so
   * an image call is possible exactly when a text call is. Kept as its own field
   * so the troubleshooting panel can state the truth from configuration instead
   * of carrying a hardcoded sentence about what is and is not connected.
   */
  vision: VisionStatus;
  /**
   * Dataset retrieval, reported as three separate facts.
   *
   * These used to be one boolean, which said `true` whenever a dataset *name*
   * was configured — even though nothing in the app turns a name into an id, so
   * no `file_search` tool was ever sent. A status field that reports a
   * capability the code does not exercise is worse than no field at all, so the
   * three states are now kept apart.
   */
  fileSearch: FileSearchStatus;
};

/**
 * Retrieval, described honestly.
 *
 * `configured` is about the environment, `available` is about whether a request
 * could be built, and `operational` is about whether retrieval is known to
 * work. Only the third one is a claim, and this app cannot make it: nothing
 * records a successful retrieval, and the status route makes no provider call,
 * so `operational` stays false until a real one has been observed.
 */
/**
 * Image analysis, described honestly.
 *
 * `available` is about whether a request could be built, not whether one has
 * succeeded. Nothing here records a past success, so the panel says "available"
 * rather than "working", and a failed call reports its own error.
 */
export type VisionStatus = {
  /** A key and model are present, so an image call could be made. */
  available: boolean;
  /** The public model id that would receive the images. Not a credential. */
  model: string;
  /** Why it is not available, in words that name the next step. Empty when it is. */
  reason: string;
};

export type FileSearchStatus = {
  /** A dataset **id** is pinned. A name alone does not count. */
  configured: boolean;
  /** The provider is configured and a dataset id is pinned, so a call could be made. */
  available: boolean;
  /** Proven by a real retrieval. False: this app has no way to prove it yet. */
  operational: boolean;
  /** Why it is not operational, in words that name the next step. */
  reason: string;
};

/** The subset of the environment this module reads. */
export type AiEnv = {
  ADAPTION_API_KEY?: string | undefined;
  ADAPTION_MODEL?: string | undefined;
  ADAPTION_DATASET_ID?: string | undefined;
  ADAPTION_DATASET_NAME?: string | undefined;
  LABREADY_FORCE_DEMO?: string | undefined;
};

function trimmed(value: string | undefined): string {
  return typeof value === "string" ? value.trim() : "";
}

/** `true`/`1`/`yes`, case-insensitive. Anything else is false. */
export function isTruthyFlag(value: string | undefined): boolean {
  const text = trimmed(value).toLowerCase();
  return text === "true" || text === "1" || text === "yes";
}

/**
 * Resolve the configuration without ever copying the key out.
 *
 * The three failure reasons are distinguished because they need different
 * fixes: a missing key is a setup step, a forced demo is a deliberate switch,
 * and a missing model is a configuration typo.
 */
export function resolveAiConfig(env: AiEnv): AiConfig {
  const hasKey = trimmed(env.ADAPTION_API_KEY).length > 0;
  const model = trimmed(env.ADAPTION_MODEL) || DEFAULT_MODEL;
  const forcedDemo = isTruthyFlag(env.LABREADY_FORCE_DEMO);
  const datasetId = trimmed(env.ADAPTION_DATASET_ID);
  const datasetName = trimmed(env.ADAPTION_DATASET_NAME);

  const configured = hasKey && !forcedDemo && model.length > 0;

  // Only an id can be sent. `ADAPTION_DATASET_NAME` is a human label kept for
  // the probe script; the chat route reads `config.datasetId` and nothing else.
  const datasetConfigured = datasetId.length > 0;

  let reason = "";
  if (forcedDemo) {
    reason =
      "LABREADY_FORCE_DEMO is set, so every model call is blocked on purpose. " +
      "Clear it in .env.local to allow calls.";
  } else if (!hasKey) {
    reason =
      "ADAPTION_API_KEY is not set. Add it to .env.local (it is gitignored) and " +
      "restart the dev server. Calls cannot be made without it.";
  }

  return {
    configured,
    reason,
    model,
    baseUrl: ADAPTION_BASE_URL,
    datasetId: datasetId.length > 0 ? datasetId : null,
    datasetName: datasetName.length > 0 ? datasetName : null,
    forcedDemo,
    webSearch: configured,
    vision: {
      available: configured,
      model,
      reason: configured
        ? ""
        : forcedDemo
          ? "LABREADY_FORCE_DEMO is set, so no image is sent to the provider."
          : "ADAPTION_API_KEY is not set, so no photograph can be analysed. Add it to .env.local and restart the server.",
    },
    fileSearch: {
      configured: datasetConfigured,
      available: configured && datasetConfigured,
      operational: false,
      reason: fileSearchReason({
        forcedDemo,
        hasKey,
        datasetConfigured,
        datasetName,
      }),
    },
  };
}

/**
 * Why retrieval is or is not in play.
 *
 * Each branch names the fix rather than restating the symptom, because the
 * three situations need three different actions: clear a switch, add a key, or
 * find the dataset id.
 */
function fileSearchReason(input: {
  forcedDemo: boolean;
  hasKey: boolean;
  datasetConfigured: boolean;
  datasetName: string;
}): string {
  if (input.forcedDemo) {
    return "LABREADY_FORCE_DEMO is set, so no retrieval request is made.";
  }
  if (!input.hasKey) {
    return "ADAPTION_API_KEY is not set, so no retrieval request can be made.";
  }
  if (!input.datasetConfigured) {
    return input.datasetName.length > 0
      ? `ADAPTION_DATASET_NAME is set to “${input.datasetName}”, but a name is never resolved to an id, so no file_search tool is sent. Read the id with npm run probe:adaption, then pin it in ADAPTION_DATASET_ID.`
      : "No dataset is configured. Set ADAPTION_DATASET_ID to the id of a dataset whose retrieval index has finished.";
  }
  return "A dataset id is pinned, so each chat call requests file_search. Whether that dataset's retrieval index has finished is not checked here — confirm it reports succeeded with npm run probe:adaption.";
}

/**
 * The same configuration, read from the running process.
 *
 * Server-only by construction: `process.env` in a route handler. A component
 * that imported this would be in the browser bundle, where `process.env` has no
 * secrets — which is why no component imports it.
 */
export function readAiConfig(): AiConfig {
  return resolveAiConfig(process.env as AiEnv);
}

/**
 * The public description of the setup, safe to send to the client.
 *
 * Identical to `AiConfig` today, but kept as a separate name so that adding a
 * server-only field later cannot silently start shipping it.
 */
export function publicAiConfig(config: AiConfig): AiConfig {
  return config;
}
