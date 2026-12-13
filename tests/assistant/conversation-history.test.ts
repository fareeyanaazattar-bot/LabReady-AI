import { describe, expect, it } from "../support/harness";

import {
  PREVIEW_LENGTH,
  conversationPreview,
  conversationTitle,
  createConversation,
  formatWhen,
  newConversationId,
  parseConversation,
  sortConversations,
  type StoredConversation,
  type StoredTurn,
} from "@/lib/assistant/conversation";

/**
 * Conversation history: identity, ordering, previews and time.
 *
 * These are the pieces the saved-conversations list depends on. They are pure,
 * so the behaviour of the list is checked here rather than by clicking it.
 */

function turn(role: "user" | "assistant", text: string, at: string): StoredTurn {
  return { id: `${role}-${text.slice(0, 6)}`, role, text, at };
}

const TURNS: StoredTurn[] = [
  turn("user", "Explain a Zener diode", "2026-02-01T09:00:00.000Z"),
  turn("assistant", "It regulates in reverse breakdown.", "2026-02-01T09:00:01.000Z"),
  turn("user", "What about the series resistor?", "2026-02-01T09:05:00.000Z"),
];

describe("conversation identity", () => {
  it("gives each conversation a distinct id from its timestamp", () => {
    const at = "2026-02-01T09:00:00.000Z";

    expect(newConversationId(at, 0)).not.toBe(newConversationId(at, 1));
    expect(newConversationId(at, 0)).toContain("conv-");
  });

  it("keeps the original id and creation time when re-saving", () => {
    const first = createConversation(TURNS, { at: "2026-02-01T09:00:00.000Z" });
    const again = createConversation(TURNS, {
      at: "2026-02-01T10:00:00.000Z",
      existing: first,
    });

    expect(again.id).toBe(first.id);
    expect(again.createdAt).toBe(first.createdAt);
    expect(again.updatedAt).toBe("2026-02-01T10:00:00.000Z");
  });
});

describe("conversationTitle", () => {
  it("uses the student's first question", () => {
    expect(conversationTitle(TURNS)).toBe("Explain a Zener diode");
  });

  it("falls back when nothing was asked", () => {
    expect(conversationTitle([turn("assistant", "Hello", "2026-02-01T09:00:00.000Z")])).toBe(
      "Untitled conversation",
    );
  });

  it("trims a long question rather than storing a paragraph", () => {
    const long = `${"word ".repeat(40)}end`;
    const title = conversationTitle([turn("user", long, "2026-02-01T09:00:00.000Z")]);

    expect(title.length).toBeLessThanOrEqual(65);
    expect(title.endsWith("…")).toBe(true);
  });
});

describe("conversationPreview", () => {
  it("shows the latest question, not the first, so it does not repeat the title", () => {
    expect(conversationPreview(createConversation(TURNS, { at: "2026-02-01T09:05:00.000Z" }))).toBe(
      "What about the series resistor?",
    );
  });

  it("falls back to the last assistant text when no question follows", () => {
    const conversation = createConversation(
      [turn("assistant", "A Zener regulates in reverse.", "2026-02-01T09:00:00.000Z")],
      { at: "2026-02-01T09:00:00.000Z" },
    );

    expect(conversationPreview(conversation)).toBe("A Zener regulates in reverse.");
  });

  it("flattens newlines into one line", () => {
    const conversation = createConversation(
      [turn("user", "line one\nline two", "2026-02-01T09:00:00.000Z")],
      { at: "2026-02-01T09:00:00.000Z" },
    );

    expect(conversationPreview(conversation)).toBe("line one line two");
  });

  it("truncates a long preview", () => {
    const conversation = createConversation(
      [turn("user", "x".repeat(300), "2026-02-01T09:00:00.000Z")],
      { at: "2026-02-01T09:00:00.000Z" },
    );

    const preview = conversationPreview(conversation);
    expect(preview.length).toBe(PREVIEW_LENGTH + 1);
    expect(preview.endsWith("…")).toBe(true);
  });

  it("is empty for a conversation with no text", () => {
    const conversation = createConversation(
      [turn("user", "   ", "2026-02-01T09:00:00.000Z")],
      { at: "2026-02-01T09:00:00.000Z" },
    );

    expect(conversationPreview(conversation)).toBe("");
  });
});

describe("formatWhen", () => {
  it("renders a stored timestamp in a fixed format", () => {
    expect(formatWhen("2026-02-01T09:05:00.000Z")).toBe("1 Feb 2026, 09:05");
  });

  it("uses UTC rather than the machine's locale, so two laptops agree", () => {
    expect(formatWhen("2026-12-31T23:59:00.000Z")).toBe("31 Dec 2026, 23:59");
  });

  it("says so plainly when the timestamp is unusable", () => {
    expect(formatWhen("not a date")).toBe("Unknown date");
  });
});

describe("sorting and reading back", () => {
  it("lists the most recently touched conversation first", () => {
    const older = createConversation([turn("user", "old", "2026-01-01T00:00:00.000Z")], {
      at: "2026-01-01T00:00:00.000Z",
    });
    const newer = createConversation([turn("user", "new", "2026-03-01T00:00:00.000Z")], {
      at: "2026-03-01T00:00:00.000Z",
    });

    const sorted = sortConversations([older, newer]);
    expect(sorted[0].id).toBe(newer.id);
  });

  it("round-trips a conversation through storage and back", () => {
    const conversation = createConversation(TURNS, { at: "2026-02-01T09:05:00.000Z" });
    const restored = parseConversation(JSON.parse(JSON.stringify(conversation)));

    expect(restored).not.toBeNull();
    expect(restored?.id).toBe(conversation.id);
    expect(restored?.title).toBe(conversation.title);
    expect(restored?.turns).toHaveLength(3);
  });

  it("drops a conversation with no turns rather than showing an empty row", () => {
    expect(parseConversation({ id: "conv-1", createdAt: "2026-01-01T00:00:00.000Z", turns: [] })).toBeNull();
  });

  it("drops a record with no id", () => {
    expect(parseConversation({ createdAt: "2026-01-01T00:00:00.000Z", turns: TURNS })).toBeNull();
  });

  it("survives rubbish from storage", () => {
    expect(parseConversation(null)).toBeNull();
    expect(parseConversation("a string")).toBeNull();
    expect(parseConversation(42)).toBeNull();
  });

  it("keeps the saved answers so reopening reproduces them", () => {
    const conversation: StoredConversation = createConversation(
      [
        {
          id: "a-0",
          role: "assistant",
          text: "",
          at: "2026-02-01T09:00:00.000Z",
          answer: {
            intent: "concept",
            headline: "Zener diode",
            blocks: [],
            sources: [],
            followUps: [],
          },
        },
      ],
      { at: "2026-02-01T09:00:00.000Z" },
    );

    const restored = parseConversation(JSON.parse(JSON.stringify(conversation)));
    expect(restored?.turns[0].answer?.headline).toBe("Zener diode");
  });
});
