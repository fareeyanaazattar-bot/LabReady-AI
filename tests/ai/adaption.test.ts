import { describe, expect, it } from "../support/harness";

import {
  ASSISTANT_INSTRUCTIONS,
  buildChatRequest,
  callResponses,
  errorFromStatus,
  notConfiguredError,
  parseResponse,
  RESEARCH_TIMEOUT_MS,
} from "@/lib/ai/adaption";
import { resolveAiConfig } from "@/lib/ai/config";

/**
 * The provider adapter, without a provider.
 *
 * Every assertion here runs against plain data or a stubbed `fetch`. No request
 * leaves the machine, no key exists, and no credit can be spent — which is the
 * only way this file is allowed to exist in this phase.
 */

const CONFIGURED = resolveAiConfig({ ADAPTION_API_KEY: "pt_live_test_value_not_real" });
const UNCONFIGURED = resolveAiConfig({});

describe("buildChatRequest", () => {
  it("maps the conversation to input messages", () => {
    const body = buildChatRequest({
      messages: [
        { role: "user", content: "What is a diode?" },
        { role: "assistant", content: "A one-way valve for current." },
        { role: "user", content: "And a Zener?" },
      ],
    });

    expect(body.input).toEqual([
      { role: "user", content: "What is a diode?" },
      { role: "assistant", content: "A one-way valve for current." },
      { role: "user", content: "And a Zener?" },
    ]);
  });

  it("never asks the provider to retain the response", () => {
    const body = buildChatRequest({ messages: [{ role: "user", content: "hi" }] });
    expect(body.store).toBe(false);
  });

  it("omits tools when none are requested", () => {
    const body = buildChatRequest({ messages: [{ role: "user", content: "hi" }] });
    expect(body.tools).toBeUndefined();
    expect(body.max_tool_calls).toBeUndefined();
  });

  it("adds web_search as documented", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { webSearch: true },
    });

    expect(body.tools).toEqual([{ type: "web_search" }]);
  });

  it("adds file_search with the dataset ids", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { datasetIds: ["ds_abc"] },
    });

    expect(body.tools).toEqual([{ type: "file_search", dataset_ids: ["ds_abc"] }]);
  });

  it("adds both tools together", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { webSearch: true, datasetIds: ["ds_abc"] },
    });

    expect(body.tools).toHaveLength(2);
  });

  it("drops blank dataset ids so an empty search is not requested", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { datasetIds: ["  ", ""] },
    });

    expect(body.tools).toBeUndefined();
  });

  it("bounds tool calls when tools are present", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { webSearch: true },
      maxToolCalls: 2,
    });

    expect(body.max_tool_calls).toBe(2);
  });

  it("defaults the tool cap", () => {
    const body = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      tools: { webSearch: true },
    });

    expect(body.max_tool_calls).toBe(3);
  });

  it("includes instructions only when given", () => {
    const without = buildChatRequest({ messages: [{ role: "user", content: "hi" }] });
    const withInstructions = buildChatRequest({
      messages: [{ role: "user", content: "hi" }],
      instructions: "Be brief.",
    });

    expect(without.instructions).toBeUndefined();
    expect(withInstructions.instructions).toBe("Be brief.");
  });

  it("uses the configured model", () => {
    const body = buildChatRequest({
      model: "glm-5.2",
      messages: [{ role: "user", content: "hi" }],
    });

    expect(body.model).toBe("glm-5.2");
  });

  it("forbids presenting a computed value as measured", () => {
    expect(ASSISTANT_INSTRUCTIONS).toContain("calculated");
    expect(ASSISTANT_INSTRUCTIONS).toContain("measured");
  });

  it("forbids live-circuit instructions", () => {
    expect(ASSISTANT_INSTRUCTIONS.toLowerCase()).toContain("switch off");
  });

  it("asks the live model for conversational formatting", () => {
    expect(ASSISTANT_INSTRUCTIONS).toContain("one to three natural paragraphs");
    expect(ASSISTANT_INSTRUCTIONS).toContain("Do not use horizontal rules or Markdown tables");
    expect(ASSISTANT_INSTRUCTIONS).toContain("ask one concise clarification question");
  });
});

describe("parseResponse", () => {
  it("reads output_text", () => {
    const parsed = parseResponse({ output_text: "  A diode conducts one way.  " });
    expect(parsed.text).toBe("A diode conducts one way.");
  });

  it("reads nested Responses message content when output_text is omitted", () => {
    const parsed = parseResponse({
      output: [
        {
          type: "message",
          content: [
            { type: "output_text", text: "The researched experiment is ready." },
          ],
        },
      ],
    });

    expect(parsed.text).toBe("The researched experiment is ready.");
  });

  it("reads compatible plain and chat-completions response text", () => {
    expect(parseResponse({ text: "plain response" }).text).toBe("plain response");
    expect(parseResponse({ choices: [{ message: { content: "chat response" } }] }).text).toBe(
      "chat response",
    );
  });

  it("reads usage including the reported cost", () => {
    const parsed = parseResponse({
      output_text: "ok",
      usage: { input_tokens: 36, output_tokens: 87, cost: 0.0012 },
    });

    expect(parsed.usage.inputTokens).toBe(36);
    expect(parsed.usage.outputTokens).toBe(87);
    expect(parsed.usage.cost).toBe(0.0012);
  });

  it("leaves cost null when the provider did not report one, rather than guessing", () => {
    const parsed = parseResponse({ output_text: "ok" });
    expect(parsed.usage.cost).toBeNull();
  });

  it("reads the response id for continuation", () => {
    const parsed = parseResponse({ id: "resp_123", output_text: "ok" });
    expect(parsed.responseId).toBe("resp_123");
  });

  it("reads an incomplete reason", () => {
    const parsed = parseResponse({
      output_text: "half",
      incomplete_details: { reason: "max_output_tokens" },
    });

    expect(parsed.incompleteReason).toBe("max_output_tokens");
  });

  it("extracts a citation from an annotation", () => {
    const parsed = parseResponse({
      output_text: "According to the datasheet…",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              text: "According to the datasheet…",
              annotations: [
                { type: "url_citation", url: "https://www.ti.com/lit/ds", title: "TI datasheet" },
              ],
            },
          ],
        },
      ],
    });

    expect(parsed.sources).toHaveLength(1);
    expect(parsed.sources[0].title).toBe("TI datasheet");
    expect(parsed.sources[0].host).toBe("ti.com");
  });

  it("reads a citation nested under url_citation", () => {
    const parsed = parseResponse({
      output_text: "x",
      output: [
        {
          content: [
            { annotations: [{ url_citation: { url: "https://example.edu/a", title: "A" } }] },
          ],
        },
      ],
    });

    expect(parsed.sources).toHaveLength(1);
  });

  it("refuses an unsafe citation from the provider", () => {
    const parsed = parseResponse({
      output_text: "x",
      output: [{ content: [{ annotations: [{ url: "javascript:alert(1)" }] }] }],
    });

    expect(parsed.sources).toHaveLength(0);
  });

  it("does not harvest a bare URL from the prose", () => {
    const parsed = parseResponse({
      output_text: "See https://invented.example.com/page for details.",
    });

    // A URL in a sentence was not verified by the search tool, so it is not a
    // source. This is the rule that stops an invented link being shown as cited.
    expect(parsed.sources).toHaveLength(0);
  });

  it("survives a completely unexpected shape", () => {
    expect(parseResponse(null).text).toBe("");
    expect(parseResponse("nonsense").text).toBe("");
    expect(parseResponse({ output: "not-an-array" }).sources).toHaveLength(0);
  });

  it("keeps a file_citation as a dataset citation, not as a web source", () => {
    // The shape below is a real annotation captured from the provider: it names
    // a dataset row and carries no URL at all, which is why it used to vanish.
    const parsed = parseResponse({
      output_text: "x [S1]",
      output: [
        {
          type: "message",
          content: [
            {
              type: "output_text",
              annotations: [
                {
                  type: "file_citation",
                  citation_id: "S1",
                  filename: "ee_expert_qa_pairs",
                  dataset_name: "ee_expert_qa_pairs",
                  dataset_id: "f96a5fe5-5245-4a05-a96e-ab8ad7c949ae",
                  row_id: "bdd669fc-3bf6-41ce-a6b4-78d7f101b996",
                  score: 0.6484,
                },
              ],
            },
          ],
        },
      ],
    });

    expect(parsed.sources).toHaveLength(0);
    expect(parsed.citations).toHaveLength(1);
    expect(parsed.citations[0].label).toBe("S1");
    expect(parsed.citations[0].dataset).toBe("ee_expert_qa_pairs");
    expect(parsed.citations[0].rowId).toBe("bdd669fc-3bf6-41ce-a6b4-78d7f101b996");
    expect(parsed.citations[0].score).toBeCloseTo(0.6484, 4);
  });

  it("drops a citation with no dataset row behind it rather than inventing one", () => {
    const parsed = parseResponse({
      output_text: "x",
      output: [{ content: [{ annotations: [{ type: "file_citation" }] }] }],
    });

    expect(parsed.citations).toHaveLength(0);
  });
});

describe("errorFromStatus", () => {
  const CASES: [number, string][] = [
    [401, "unauthorized"],
    [403, "forbidden"],
    [429, "rate_limited"],
    [500, "provider_error"],
    [502, "provider_error"],
    [400, "provider_error"],
  ];

  it.each(CASES)("maps %s to %s", (status, code) => {
    expect(errorFromStatus(status).code).toBe(code);
  });

  it("marks a rate limit as retryable", () => {
    expect(errorFromStatus(429).retryable).toBe(true);
  });

  it("does not mark an auth failure as retryable", () => {
    expect(errorFromStatus(401).retryable).toBe(false);
  });

  it("does not expose raw provider details to students", () => {
    const error = errorFromStatus(500, "x".repeat(1000));
    expect(error.message.length).toBeLessThan(200);
    expect(error.message).not.toContain("x".repeat(20));
  });

  it("returns 503 for a missing configuration", () => {
    const error = notConfiguredError("");
    expect(error.status).toBe(503);
    expect(error.code).toBe("not_configured");
  });
});

describe("callResponses without a provider", () => {
  it("refuses before touching the network when unconfigured", async () => {
    const original = globalThis.fetch;
    let called = false;

    globalThis.fetch = (() => {
      called = true;
      throw new Error("fetch must not be reached");
    }) as typeof fetch;

    try {
      const outcome = await callResponses({ model: "x" }, UNCONFIGURED, undefined);

      expect(outcome.ok).toBe(false);
      if (!outcome.ok) expect(outcome.error.code).toBe("not_configured");
      expect(called).toBe(false);
    } finally {
      globalThis.fetch = original;
    }
  });

  it("refuses when configured but no key reached the call", async () => {
    const outcome = await callResponses({ model: "x" }, CONFIGURED, "   ");

    expect(outcome.ok).toBe(false);
    if (!outcome.ok) expect(outcome.error.code).toBe("not_configured");
  });
});

describe("callResponses with a stubbed provider", () => {
  it("keeps research timeout below the Vercel route maximum", () => {
    expect(RESEARCH_TIMEOUT_MS).toBeLessThan(180_000);
  });

  /** Run `body` with `fetch` replaced, then always restore it. */
  async function withFetch(
    response: () => Response | Promise<Response>,
    body: () => Promise<void>,
  ): Promise<void> {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => response()) as typeof fetch;
    try {
      await body();
    } finally {
      globalThis.fetch = original;
    }
  }

  it("returns the parsed answer on success", async () => {
    await withFetch(
      () =>
        new Response(JSON.stringify({ output_text: "A Zener regulates by reverse breakdown." }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      async () => {
        const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

        expect(outcome.ok).toBe(true);
        if (outcome.ok) expect(outcome.response.text).toContain("Zener");
      },
    );
  });

  it("maps a 401 to unauthorized", async () => {
    await withFetch(
      () =>
        new Response(JSON.stringify({ error: { message: "bad key" } }), {
          status: 401,
          headers: { "Content-Type": "application/json" },
        }),
      async () => {
        const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.error.code).toBe("unauthorized");
        if (!outcome.ok) expect(outcome.error.message).not.toContain("bad key");
      },
    );
  });

  it("maps a 429 to rate_limited", async () => {
    await withFetch(
      () => new Response("slow down", { status: 429 }),
      async () => {
        const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.error.code).toBe("rate_limited");
      },
    );
  });

  it("treats an empty answer as malformed rather than showing a blank reply", async () => {
    await withFetch(
      () => new Response(JSON.stringify({ output_text: "   " }), { status: 200 }),
      async () => {
        const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.error.code).toBe("malformed");
      },
    );
  });

  it("treats unparseable JSON with a 200 as malformed", async () => {
    await withFetch(
      () => new Response("<html>gateway</html>", { status: 200 }),
      async () => {
        const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

        expect(outcome.ok).toBe(false);
        if (!outcome.ok) expect(outcome.error.code).toBe("malformed");
      },
    );
  });

  it("reports a network failure without throwing", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;

    try {
      const outcome = await callResponses({ model: "m" }, CONFIGURED, "key");

      expect(outcome.ok).toBe(false);
      if (!outcome.ok) expect(outcome.error.code).toBe("network");
    } finally {
      globalThis.fetch = original;
    }
  });

  it("returns a useful timeout error when the provider is too slow", async () => {
    const original = globalThis.fetch;
    globalThis.fetch = (async (_input, init) => {
      const signal = init?.signal;
      return await new Promise<Response>((_resolve, reject) => {
        const timeout = () => {
          const error = new Error("provider timeout");
          error.name = "TimeoutError";
          reject(error);
        };
        if (signal?.aborted) timeout();
        else signal?.addEventListener("abort", timeout, { once: true });
      });
    }) as typeof fetch;

    try {
      const outcome = await callResponses({ model: "m" }, CONFIGURED, "key", {
        timeoutMs: 5,
      });

      expect(outcome.ok).toBe(false);
      if (!outcome.ok) {
        expect(outcome.error.code).toBe("timeout");
        expect(outcome.error.status).toBe(504);
        expect(outcome.error.message).toContain("did not answer in time");
      }
    } finally {
      globalThis.fetch = original;
    }
  });
});
