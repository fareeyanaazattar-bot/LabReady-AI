import { describe, expect, it } from "../support/harness";

import {
  answerToText,
  askLiveAssistant,
  failedAnswer,
  liveAnswer,
  normaliseLiveSources,
  readAiStatus,
  textToBlocks,
} from "@/lib/assistant/remote";
import type { AssistantAnswer } from "@/lib/assistant/types";

/**
 * The live provider's client half.
 *
 * These tests exist because the chat interface and `/api/ai/chat` were built in
 * the same phase and never met. Everything that decides *what a student sees*
 * is a pure function over plain data, so it is pinned here without a browser,
 * a network or a key.
 *
 * `fetch` is replaced for the duration of one test, so the request shape, the
 * error mapping and the malformed-response handling are all exercised for real
 * — the only thing missing is a provider at the other end.
 */

/* -------------------------------------------------------------------------- */
/* Stubbing                                                                    */
/* -------------------------------------------------------------------------- */

type FakeResponse = { ok: boolean; status: number; json: () => Promise<unknown> };

function stubFetch(handler: (url: string) => FakeResponse | Promise<FakeResponse>) {
  const original = globalThis.fetch;
  const calls: string[] = [];

  globalThis.fetch = (async (input: unknown) => {
    const url = typeof input === "string" ? input : String(input);
    calls.push(url);
    return (await handler(url)) as unknown as Response;
  }) as typeof fetch;

  return {
    calls,
    restore: () => {
      globalThis.fetch = original;
    },
  };
}

function json(status: number, body: unknown): FakeResponse {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}

/* -------------------------------------------------------------------------- */
/* Turning model text into blocks                                              */
/* -------------------------------------------------------------------------- */

describe("textToBlocks", () => {
  it("returns nothing for empty text", () => {
    expect(textToBlocks("")).toEqual([]);
    expect(textToBlocks("   \n\n  ")).toEqual([]);
  });

  it("keeps a single paragraph as one block", () => {
    const blocks = textToBlocks("Ohm's law relates voltage, current and resistance.");
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe("paragraph");
  });

  it("splits on a blank line", () => {
    const blocks = textToBlocks("First paragraph.\n\nSecond paragraph.");
    expect(blocks).toHaveLength(2);
    expect(blocks[0]).toEqual({ kind: "paragraph", text: "First paragraph." });
    expect(blocks[1]).toEqual({ kind: "paragraph", text: "Second paragraph." });
  });

  it("turns a run of dashes into an unordered list", () => {
    const blocks = textToBlocks("- Check the polarity\n- Check the supply\n- Check the resistor");
    expect(blocks).toHaveLength(1);
    expect(blocks[0].kind).toBe("list");
    if (blocks[0].kind !== "list") throw new Error("unreachable");
    expect(blocks[0].items).toHaveLength(3);
    expect(blocks[0].items[0]).toBe("Check the polarity");
    expect(blocks[0].ordered).toBeUndefined();
  });

  it("turns a run of numbers into an ordered list", () => {
    const blocks = textToBlocks("1. Switch off\n2. Disconnect the supply");
    expect(blocks).toHaveLength(1);
    if (blocks[0].kind !== "list") throw new Error("unexpected block kind");
    expect(blocks[0].ordered).toBe(true);
    expect(blocks[0].items[1]).toBe("Disconnect the supply");
  });

  it("keeps mixed text as a paragraph rather than guessing a list", () => {
    const blocks = textToBlocks("Take these steps:\n- one\n- two");
    expect(blocks[0].kind).toBe("paragraph");
  });

  it("keeps prose and a list as separate blocks", () => {
    const blocks = textToBlocks("Two things matter.\n\n- polarity\n- supply");
    expect(blocks).toHaveLength(2);
    expect(blocks[0].kind).toBe("paragraph");
    expect(blocks[1].kind).toBe("list");
  });

  it("keeps useful headings but removes horizontal separators", () => {
    const blocks = textToBlocks("## Working principle\n\nThe diode conducts forward.\n\n---");
    expect(blocks[0]).toEqual({ kind: "heading", level: 3, text: "Working principle" });
    expect(blocks[1]).toEqual({ kind: "paragraph", text: "The diode conducts forward." });
    expect(blocks).toHaveLength(2);
  });

  it("preserves fenced code as a readable code block", () => {
    const blocks = textToBlocks("Use this check:\n\n```text\nV = I * R\n```");
    expect(blocks[0].kind).toBe("paragraph");
    expect(blocks[1]).toEqual({ kind: "code", language: "text", text: "V = I * R" });
  });
});

/* -------------------------------------------------------------------------- */
/* Citations                                                                   */
/* -------------------------------------------------------------------------- */

describe("normaliseLiveSources", () => {
  it("returns nothing for a non-array", () => {
    expect(normaliseLiveSources(null)).toEqual([]);
    expect(normaliseLiveSources("https://example.com")).toEqual([]);
  });

  it("refuses a script URL", () => {
    const sources = normaliseLiveSources([{ url: "javascript:alert(1)", title: "Bad" }]);
    expect(sources).toEqual([]);
  });

  it("refuses a local host", () => {
    expect(normaliseLiveSources([{ url: "http://localhost:3000/x" }])).toEqual([]);
  });

  it("keeps a real page and strips www from the host", () => {
    const sources = normaliseLiveSources([
      { url: "https://www.electronics-tutorials.ws/diode/diode_1.html", title: "Diode" },
    ]);

    expect(sources).toHaveLength(1);
    expect(sources[0].host).toBe("electronics-tutorials.ws");
    expect(sources[0].title).toBe("Diode");
  });

  it("falls back to the host when no title was returned, rather than inventing one", () => {
    const sources = normaliseLiveSources([{ url: "https://example.org/a" }]);
    expect(sources[0].title).toBe("example.org");
  });

  it("drops duplicates", () => {
    const sources = normaliseLiveSources([
      { url: "https://example.org/a", title: "One" },
      { url: "https://example.org/a", title: "Again" },
    ]);

    expect(sources).toHaveLength(1);
  });
});

/* -------------------------------------------------------------------------- */
/* Shaping an answer                                                           */
/* -------------------------------------------------------------------------- */

describe("liveAnswer", () => {
  it("marks the answer as written by the model", () => {
    const answer = liveAnswer({
      ok: true,
      text: "A zener diode regulates by operating in reverse breakdown.",
      sources: [],
      note: "",
      usage: { inputTokens: 10, outputTokens: 5, cost: 0.001 },
    });

    expect(answer.intent).toBe("live");
    expect(answer.headline).toContain("configured model");
  });

  it("shows a source block when pages were cited", () => {
    const answer = liveAnswer({
      ok: true,
      text: "Explanation.",
      sources: [{ url: "https://example.org/a", title: "A page", host: "example.org" }],
      note: "",
      usage: { inputTokens: 1, outputTokens: 1, cost: null },
    });

    const sourcesBlock = answer.blocks.find((block) => block.kind === "sources");
    expect(sourcesBlock).toBeDefined();
  });

  it("says so plainly when nothing was cited", () => {
    const answer = liveAnswer({
      ok: true,
      text: "Explanation.",
      sources: [],
      note: "",
      usage: { inputTokens: 1, outputTokens: 1, cost: null },
    });

    const notice = answer.blocks.find((block) => block.kind === "notice");
    expect(notice).toBeDefined();
    if (notice?.kind !== "notice") throw new Error("unreachable");
    expect(notice.text).toContain("No sources");
  });

  it("shows a dataset citation without pretending it is a link", () => {
    const answer = liveAnswer({
      ok: true,
      text: "Explanation [S1].",
      sources: [],
      citations: [
        {
          label: "S1",
          dataset: "ee_expert_qa_pairs",
          rowId: "bdd669fc-3bf6-41ce-a6b4-78d7f101b996",
          score: 0.65,
        },
      ],
      note: "",
      usage: { inputTokens: 1, outputTokens: 1, cost: null },
    });

    const citations = answer.blocks.find((block) => block.kind === "citations");
    expect(citations).toBeDefined();
    if (citations?.kind !== "citations") throw new Error("unreachable");
    expect(citations.items[0].label).toBe("S1");

    // A dataset row was cited, so the "nothing was cited" notice must not appear.
    expect(answer.blocks.find((block) => block.kind === "notice")).toBeUndefined();
  });
});

describe("failedAnswer", () => {
  it("keeps the transcript in order and shows the reason", () => {
    const answer = failedAnswer("The provider is rate limiting requests (429).");

    expect(answer.unresolved).toBe(true);
    expect(answer.blocks).toHaveLength(1);
    if (answer.blocks[0].kind !== "notice") throw new Error("unreachable");
    expect(answer.blocks[0].tone).toBe("warn");
    expect(answer.blocks[0].text).toContain("429");
  });
});

describe("answerToText", () => {
  it("flattens paragraphs and lists for the next turn", () => {
    const answer: AssistantAnswer = {
      intent: "live",
      headline: "Test",
      blocks: [
        { kind: "paragraph", text: "Resistance opposes current." },
        { kind: "list", items: ["Voltage", "Current"] },
      ],
      sources: [],
      followUps: [],
    };

    const text = answerToText(answer);
    expect(text).toContain("Resistance opposes current.");
    expect(text).toContain("Voltage");
  });

  it("is empty for an answer with no text-bearing blocks", () => {
    const answer: AssistantAnswer = {
      intent: "live",
      headline: "Test",
      blocks: [],
      sources: [],
      followUps: [],
    };

    expect(answerToText(answer)).toBe("");
  });
});

/* -------------------------------------------------------------------------- */
/* The requests                                                                */
/* -------------------------------------------------------------------------- */

describe("askLiveAssistant", () => {
  it("posts the conversation to the chat route", async () => {
    const stub = stubFetch(() => json(200, { text: "Answer.", sources: [], usage: {} }));

    try {
      const result = await askLiveAssistant([
        { role: "user", content: "What is a zener diode?" },
      ]);

      expect(stub.calls).toHaveLength(1);
      expect(stub.calls[0]).toBe("/api/ai/chat");
      expect(result.ok).toBe(true);
    } finally {
      stub.restore();
    }
  });

  it("returns the answer text and its citations", async () => {
    const stub = stubFetch(() =>
      json(200, {
        text: "It regulates in reverse breakdown.",
        sources: [{ url: "https://example.org/zener", title: "Zener", host: "example.org" }],
        usage: { inputTokens: 12, outputTokens: 34, cost: 0.002 },
      }),
    );

    try {
      const result = await askLiveAssistant([{ role: "user", content: "Explain" }]);
      if (!result.ok) throw new Error("expected an answer");

      expect(result.text).toContain("reverse breakdown");
      expect(result.sources).toHaveLength(1);
      expect(result.usage.cost).toBe(0.002);
    } finally {
      stub.restore();
    }
  });

  it("passes the server's reason through on 503 instead of inventing one", async () => {
    const stub = stubFetch(() =>
      json(503, {
        error: "not_configured",
        message: "ADAPTION_API_KEY is not set.",
        live: false,
      }),
    );

    try {
      const result = await askLiveAssistant([{ role: "user", content: "Explain" }]);
      if (result.ok) throw new Error("expected a failure");

      expect(result.code).toBe("not_configured");
      expect(result.message).toBe("ADAPTION_API_KEY is not set.");
      expect(result.retryable).toBe(false);
    } finally {
      stub.restore();
    }
  });

  it("marks a rate limit as retryable", async () => {
    const stub = stubFetch(() =>
      json(429, { error: "rate_limited", message: "Slow down." }),
    );

    try {
      const result = await askLiveAssistant([{ role: "user", content: "Explain" }]);
      if (result.ok) throw new Error("expected a failure");

      expect(result.code).toBe("rate_limited");
      expect(result.retryable).toBe(true);
    } finally {
      stub.restore();
    }
  });

  it("refuses an empty answer rather than displaying a blank turn", async () => {
    const stub = stubFetch(() => json(200, { text: "   ", sources: [] }));

    try {
      const result = await askLiveAssistant([{ role: "user", content: "Explain" }]);
      if (result.ok) throw new Error("expected a failure");

      expect(result.code).toBe("malformed");
      expect(result.message).toContain("Nothing was displayed");
    } finally {
      stub.restore();
    }
  });

  it("reports an unreachable server as a network error", async () => {
    const stub = stubFetch(() => {
      throw new Error("offline");
    });

    try {
      const result = await askLiveAssistant([{ role: "user", content: "Explain" }]);
      if (result.ok) throw new Error("expected a failure");

      expect(result.code).toBe("network");
      expect(result.retryable).toBe(true);
    } finally {
      stub.restore();
    }
  });
});

describe("readAiStatus", () => {
  it("reads the public configuration", async () => {
    const stub = stubFetch(() =>
      json(200, { configured: true, model: "qwen3.5-397b", webSearch: true }),
    );

    try {
      const status = await readAiStatus();
      expect(status?.configured).toBe(true);
      expect(status?.model).toBe("qwen3.5-397b");
    } finally {
      stub.restore();
    }
  });

  it("returns null when the route is unhappy, so the chat stays local", async () => {
    const stub = stubFetch(() => json(500, {}));

    try {
      expect(await readAiStatus()).toBeNull();
    } finally {
      stub.restore();
    }
  });

  it("returns null when the request cannot be made at all", async () => {
    const stub = stubFetch(() => {
      throw new Error("offline");
    });

    try {
      expect(await readAiStatus()).toBeNull();
    } finally {
      stub.restore();
    }
  });
});
