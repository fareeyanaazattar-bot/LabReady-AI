import { renderToStaticMarkup } from "react-dom/server";

import { AnswerBlocks } from "@/components/assistant/answer-blocks";
import { AssistantChat } from "@/components/assistant/assistant-chat";
import { Composer, EMPTY_INPUT_MESSAGE } from "@/components/assistant/composer";
import {
  AssistantMessageView,
  UserMessage,
} from "@/components/assistant/message-bubble";
import { SuggestedPrompts } from "@/components/assistant/suggested-prompts";
import {
  ACTIVE_PROVIDER,
  SUGGESTIONS,
  answerQuestion,
  type AssistantMessage,
} from "@/lib/assistant";

import { describe, expect, it } from "../support/harness";

/**
 * React-layer tests for the AI Lab Assistant.
 *
 * `renderToStaticMarkup` runs the real components through the same prop → JSX
 * path Next uses on the server, so the mapping from an answer to what a student
 * sees is covered. It is not a DOM: nothing is typed, clicked or scrolled, and
 * the conversation state machine is covered by reading the component plus the
 * pure suites in `tests/assistant/`. No DOM implementation is installed in this
 * project — see `docs/PHASE-1-AUDIT.md` §10.3.
 */

function decode(html: string): string {
  return html
    .replace(/&#x27;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function render(node: Parameters<typeof renderToStaticMarkup>[0]): string {
  return decode(renderToStaticMarkup(node));
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

const noop = () => {};

function assistantMessage(question: string): AssistantMessage {
  return {
    id: "a-0",
    role: "assistant",
    text: "",
    answer: answerQuestion(question),
  };
}

describe("the chat shell", () => {
  const html = render(
    <AssistantChat provider={ACTIVE_PROVIDER} suggestions={SUGGESTIONS} />,
  );

  it("opens with a welcome that says what the module answers from", () => {
    expect(html).toContain("What would you like to learn today?");
    expect(html).toContain("curated content and calculator engine");
  });

  it("provides the conversation workspace controls", () => {
    expect(html).toContain("New Chat");
    expect(html).toContain("Search Conversations");
    expect(html).toContain("Collapse sidebar");
    expect(html).toContain('aria-label="Conversation history"');
  });

  it("labels the provider honestly", () => {
    expect(html).toContain("Knowledge base");
    expect(html).not.toContain("Live model");
    expect(html).toContain(ACTIVE_PROVIDER.provenance);
  });

  it("offers every suggested question", () => {
    for (const suggestion of SUGGESTIONS) {
      expect(html).toContain(suggestion);
    }
  });

  it("starts empty with a disabled send button", () => {
    expect(count(html, 'disabled=""')).toBe(1);
    expect(html).toContain("Send");
  });

  it("has one labelled, described input", () => {
    expect(html).toContain('id="assistant-input"');
    expect(html).toContain('for="assistant-input"');
    expect(html).toContain('aria-describedby="assistant-input-hint"');
    expect(html).toContain("Enter sends");
    expect(html).toContain("Shift+Enter starts a new line");
  });

  it("keeps the conversation in a live region", () => {
    expect(html).toContain('aria-live="polite"');
    expect(html).toContain('aria-label="Conversation"');
  });

  it("states the safety limit of an offline companion", () => {
    expect(html).toContain("not a substitute for laboratory supervision");
    expect(html).toContain("cannot be judged safe from a description");
  });

  it("never shows a fake thinking or typing indicator", () => {
    expect(html).not.toContain("Thinking");
    expect(html).not.toContain("typing");
    expect(html).not.toContain("Loading");
  });
});

describe("the composer", () => {
  it("refuses an empty question with a message rather than a dead button", () => {
    const html = render(<Composer onSend={noop} />);

    expect(EMPTY_INPUT_MESSAGE).toBe("Type a question before sending.");
    expect(html).toContain('type="submit"');
    expect(count(html, 'disabled=""')).toBe(1);
  });

  it("carries a custom hint when one is given", () => {
    const html = render(<Composer onSend={noop} hint="Try 12 V and 1 kΩ" />);

    expect(html).toContain("Try 12 V and 1 kΩ");
  });
});

describe("suggested prompts", () => {
  it("renders one button per prompt", () => {
    const html = render(<SuggestedPrompts prompts={SUGGESTIONS} onPick={noop} />);

    expect(count(html, "<button")).toBe(SUGGESTIONS.length);
    expect(html).toContain("Try one of these");
  });
});

describe("a question in the transcript", () => {
  it("shows the student's own words", () => {
    const html = render(<UserMessage text="Why is my LED not glowing?" />);

    expect(html).toContain('data-role="user"');
    expect(html).toContain("Why is my LED not glowing?");
  });
});

describe("an answer in the transcript", () => {
  it("renders a calculation with its headline number and working", () => {
    const message = assistantMessage(
      "Calculate current when voltage is 12 V and resistance is 1 kΩ",
    );
    const html = render(<AssistantMessageView message={message} onFollowUp={noop} onRetry={noop} />);

    expect(html).toContain('data-role="assistant"');
    expect(html).toContain('data-intent="calculation"');
    expect(html).toContain("current is 12 mA");
    expect(html).toContain('data-primary="I"');
    expect(html).toContain("12 mA");
    expect(html).toContain("Working");
    expect(html).toContain('data-block="working"');
    expect(html).toContain('href="/calculator/ohms-law"');
  });

  it("renders a viva answer with the question and its answer", () => {
    const message = assistantMessage("Give me viva questions about rectifiers");
    const html = render(<AssistantMessageView message={message} onFollowUp={noop} onRetry={noop} />);

    expect(html).toContain('data-intent="viva"');
    expect(html).toContain('data-block="viva"');
    expect(html).toContain("Rectifiers");
  });

  it("marks an unsupported answer as unresolved", () => {
    const message = assistantMessage("What is the weather in Chennai?");
    const html = render(<AssistantMessageView message={message} onFollowUp={noop} />);

    expect(html).toContain('data-unresolved="true"');
    expect(html).toContain("does not cover that");
  });

  it("offers the follow-ups as buttons and the sources as links", () => {
    const message = assistantMessage("Explain Ohm's Law");
    const html = render(<AssistantMessageView message={message} onFollowUp={noop} onRetry={noop} />);

    expect(html).toContain("Ask next");
    expect(html).toContain("Go deeper");
    expect(html).toContain('href="/viva"');
    expect(count(html, "<button")).toBeGreaterThan(0);
    expect(html).toContain("Copy answer");
    expect(html).toContain("Retry response");
  });

  it("renders nothing at all without an answer", () => {
    const html = render(
      <AssistantMessageView message={{ id: "a", role: "assistant", text: "" }} />,
    );

    expect(html).toBe("");
  });
});

describe("answer blocks", () => {
  it("renders a formula with its variables and note", () => {
    const html = render(
      <AnswerBlocks
        blocks={[
          {
            kind: "formula",
            expression: "X_C = 1 / (2π f C)",
            caption: "Capacitive reactance",
            variables: [{ symbol: "f", meaning: "frequency", unit: "Hz" }],
            note: "Assumes an ideal capacitor.",
          },
        ]}
      />,
    );

    expect(html).toContain("X_C = 1 / (2π f C)");
    expect(html).toContain("frequency");
    expect(html).toContain("Assumes an ideal capacitor.");
  });

  it("renders an ordered list as an ordered list", () => {
    const html = render(
      <AnswerBlocks blocks={[{ kind: "list", title: "Procedure", ordered: true, items: ["One", "Two"] }]} />,
    );

    expect(html).toContain("<ol");
    expect(html).toContain("Procedure");
  });

  it("renders each notice tone with its own marker", () => {
    const html = render(
      <AnswerBlocks
        blocks={[
          { kind: "notice", tone: "info", text: "Info" },
          { kind: "notice", tone: "warn", text: "Warn" },
          { kind: "notice", tone: "safety", text: "Safety" },
        ]}
      />,
    );

    expect(html).toContain('data-notice="info"');
    expect(html).toContain('data-notice="warn"');
    expect(html).toContain('data-notice="safety"');
  });

  it("names a cited dataset row without dressing it up as a link", () => {
    const html = render(
      <AnswerBlocks
        blocks={[
          {
            kind: "citations",
            title: "Dataset rows cited",
            items: [
              {
                label: "S1",
                dataset: "ee_expert_qa_pairs",
                rowId: "bdd669fc-3bf6-41ce-a6b4-78d7f101b996",
                score: 0.65,
              },
            ],
          },
        ]}
      />,
    );

    expect(html).toContain("Dataset rows cited");
    expect(html).toContain("[S1]");
    expect(html).toContain("ee_expert_qa_pairs");
    expect(html).toContain("row bdd669fc");
    expect(html).toContain("relevance 0.65");
    // A dataset row has no URL, so nothing here may be an anchor.
    expect(html).not.toContain("<a ");
  });

  it("highlights only the primary value", () => {
    const html = render(
      <AnswerBlocks
        blocks={[
          {
            kind: "values",
            title: "Result",
            primary: "I",
            items: [
              { symbol: "V", label: "Voltage", value: 12, unit: "V", formatted: "12 V" },
              { symbol: "I", label: "Current", value: 0.012, unit: "A", formatted: "12 mA" },
            ],
          },
        ]}
      />,
    );

    expect(count(html, 'data-primary="I"')).toBe(1);
    expect(count(html, 'data-primary="V"')).toBe(0);
  });
});
