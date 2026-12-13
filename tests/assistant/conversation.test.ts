import {
  CONVERSATION_LIMIT,
  TITLE_LENGTH,
  conversationTitle,
  createConversation,
  newConversationId,
  parseConversation,
  pruneConversations,
  sortConversations,
  summariseConversation,
  toTurns,
  type StoredConversation,
} from "@/lib/assistant/conversation";
import type { AssistantMessage } from "@/lib/assistant";

import { describe, expect, it } from "../support/harness";

/**
 * Saved Lab Assistant conversations.
 *
 * The storage model is pure, so a conversation can be built, titled, saved,
 * re-read and reopened without a browser. What this cannot prove is that
 * IndexedDB kept the bytes across a refresh — that is a browser check, and the
 * phase document says so.
 */

const AT = "2026-03-14T09:12:00.000Z";
const LATER = "2026-03-14T09:30:00.000Z";

function messages(): AssistantMessage[] {
  return [
    { id: "u-0", role: "user", text: "Explain Ohm's Law with an example", at: AT },
    {
      id: "a-0",
      role: "assistant",
      text: "",
      at: AT,
      answer: {
        intent: "concept",
        headline: "From the viva bank",
        blocks: [{ kind: "paragraph", text: "V = I R" }],
        sources: [],
        followUps: [],
      },
    },
  ];
}

describe("conversation turns", () => {
  it("keeps the answer that was shown, not a reference to it", () => {
    const turns = toTurns(messages(), AT);

    expect(turns).toHaveLength(2);
    expect(turns[0].role).toBe("user");
    expect(turns[1].answer?.headline).toBe("From the viva bank");
  });

  it("stamps a turn that has no time of its own", () => {
    const turns = toTurns([{ id: "u-0", role: "user", text: "hello" }], LATER);
    expect(turns[0].at).toBe(LATER);
  });

  it("preserves the order the turns were written in", () => {
    const turns = toTurns(messages(), AT);
    expect(turns.map((turn) => turn.role)).toEqual(["user", "assistant"]);
  });
});

describe("conversation titles", () => {
  it("takes the student's first question", () => {
    expect(conversationTitle(toTurns(messages(), AT))).toBe("Explain Ohm's Law with an example");
  });

  it("truncates a long question and marks the cut", () => {
    const long = `Why does ${"a very long question ".repeat(8)}end?`;
    const title = conversationTitle([{ id: "u-0", role: "user", text: long, at: AT }]);

    expect(title.length).toBeLessThanOrEqual(TITLE_LENGTH + 1);
    expect(title.endsWith("…")).toBe(true);
  });

  it("falls back when there is no question to take", () => {
    expect(conversationTitle([])).toBe("Untitled conversation");
  });
});

describe("building and reading a conversation", () => {
  const turns = toTurns(messages(), AT);

  it("mints an id and keeps the creation time on a re-save", () => {
    const first = createConversation(turns, { at: AT });
    expect(first.id.startsWith("conv-")).toBe(true);
    expect(first.createdAt).toBe(AT);

    const second = createConversation(turns, { at: LATER, existing: first });
    expect(second.id).toBe(first.id);
    expect(second.createdAt).toBe(AT);
    expect(second.updatedAt).toBe(LATER);
  });

  it("gives two conversations in the same second different ids", () => {
    expect(newConversationId(AT, 0)).not.toBe(newConversationId(AT, 1));
  });

  it("round-trips through JSON with its answers intact", () => {
    const conversation = createConversation(turns, { at: AT });
    const restored = parseConversation(JSON.parse(JSON.stringify(conversation)));

    expect(restored).toBeDefined();
    expect(restored?.id).toBe(conversation.id);
    expect(restored?.title).toBe(conversation.title);
    expect(restored?.turns).toHaveLength(2);
    expect(restored?.turns[1].answer?.headline).toBe("From the viva bank");
    expect(restored?.turns[0].at).toBe(AT);
  });

  it("drops a conversation with nothing to reopen", () => {
    expect(parseConversation(null)).toBeNull();
    expect(parseConversation({ id: "conv-1", createdAt: AT, turns: [] })).toBeNull();
    expect(parseConversation({ createdAt: AT, turns: [{ role: "user", text: "x" }] })).toBeNull();
  });

  it("summarises a conversation for a list", () => {
    const summary = summariseConversation(createConversation(turns, { at: AT }));
    expect(summary.turns).toBe(2);
    expect(summary.title.length).toBeGreaterThan(0);
  });

  it("sorts newest activity first and enforces the cap", () => {
    const older = createConversation(toTurns(messages(), AT), { at: "2026-01-01T00:00:00.000Z" });
    const newer = createConversation(toTurns(messages(), AT), { at: "2026-02-01T00:00:00.000Z" });

    expect(sortConversations([older, newer]).map((entry) => entry.updatedAt)).toEqual([
      "2026-02-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);

    const many: StoredConversation[] = Array.from({ length: CONVERSATION_LIMIT + 3 }, (_, index) =>
      createConversation(toTurns(messages(), AT), { at: AT, id: `conv-${index}` }),
    );

    expect(pruneConversations(many)).toHaveLength(CONVERSATION_LIMIT);
  });
});
