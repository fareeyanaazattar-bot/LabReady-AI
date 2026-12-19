import type { CalcStep, CalcValue } from "@/lib/calc/types";
import type { DatasetCitation } from "@/lib/ai/sources";

/**
 * AI Lab Assistant content model.
 *
 * Same rule as every other module here: the assistant owns no engineering
 * knowledge of its own. It retrieves from the catalogues that already exist —
 * `lib/calc`, `lib/experiments`, `lib/circuits`, `lib/viva` and
 * `lib/troubleshoot` — and composes an answer out of what it found. Nothing is
 * generated, and no model is called.
 *
 * That constraint is what makes the module honest and testable: every sentence
 * a student reads can be traced to a record in one of those catalogues, and the
 * numbers come from the calculator engine that has its own suite.
 */

/**
 * What the student is asking for.
 *
 * The order in `detectIntent` matters and is deliberate: a question carrying
 * two measured quantities is a calculation even if it also says "explain", and
 * a fault description is a troubleshooting question even if it says "why".
 */
export type AssistantIntentKind =
  | "calculation"
  | "experiment"
  | "circuit"
  | "viva"
  | "troubleshoot"
  | "concept"
  /** Written by the configured model, because the knowledge base had nothing. */
  | "live"
  | "unsupported";

/** A physical quantity recognised in a typed question. */
export type QuantityKind =
  | "voltage"
  | "current"
  | "resistance"
  | "power"
  | "capacitance"
  | "inductance"
  | "frequency"
  | "time";

/**
 * One block of a rendered answer.
 *
 * A discriminated union rather than markup: the component decides how a
 * formula or a working step looks, so the content cannot smuggle in a heading
 * hierarchy or a colour that the design system does not have.
 */
export type AnswerBlock =
  | { kind: "paragraph"; text: string }
  | { kind: "heading"; text: string; level: 2 | 3 | 4 }
  | { kind: "code"; language?: string; text: string }
  | {
      kind: "list";
      title?: string;
      ordered?: boolean;
      items: readonly string[];
    }
  | {
      kind: "formula";
      expression: string;
      caption?: string;
      variables?: readonly { symbol: string; meaning: string; unit: string }[];
      note?: string;
    }
  | { kind: "working"; title: string; steps: readonly CalcStep[] }
  | {
      kind: "values";
      title: string;
      /** Symbol of the value that answers the question, when one does. */
      primary?: string;
      items: readonly CalcValue[];
    }
  | {
      kind: "viva";
      items: readonly {
        id: string;
        question: string;
        answer: string;
        topic: string;
        difficulty: string;
        formula?: string;
      }[];
    }
  | {
      kind: "notice";
      tone: "info" | "warn" | "safety";
      text: string;
    }
  | {
      /**
       * Pages a live research call cited.
       *
       * Only ever populated from annotations the search tool returned, so an
       * empty list means "nothing was cited", not "the model forgot".
       */
      kind: "sources";
      title?: string;
      items: readonly { url: string; title: string; host: string }[];
    }
  | {
      /**
       * Rows of the adapted dataset a live answer drew on.
       *
       * Not links: the provider returns a dataset name and a row id, not a URL,
       * so there is nothing to open. Showing the row is the honest way to cite
       * it, and an empty list means nothing was cited.
       */
      kind: "citations";
      title?: string;
      items: readonly DatasetCitation[];
    };

/** The module an answer drew on, and where the student can go next. */
export type AnswerSource = {
  module: "calculator" | "experiments" | "circuits" | "viva" | "troubleshoot";
  label: string;
  href: string;
  detail: string;
};

/**
 * The subject an answer settled on, kept so a bare follow-up ("another one",
 * "more") can continue it instead of being treated as a new question.
 */
export type AssistantTopic =
  | {
      kind: "viva";
      topic: string;
      /** How many questions of this search have already been shown. */
      shown: number;
      /** The search that produced them, so "another one" continues the same one. */
      terms: readonly string[];
    }
  | { kind: "experiment"; slug: string }
  | { kind: "circuit"; slug: string }
  | { kind: "problem"; id: string }
  | { kind: "concept"; term: string };

export type AssistantAnswer = {
  intent: AssistantIntentKind;
  /** One line stating what the answer rests on. */
  headline: string;
  blocks: readonly AnswerBlock[];
  sources: readonly AnswerSource[];
  /** Questions this module can actually answer next — never decoration. */
  followUps: readonly string[];
  /** The subject, so a follow-up can continue it. */
  topic?: AssistantTopic;
  /**
   * Set when the knowledge base had nothing defensible to say. The UI shows the
   * honest refusal; it never fills the gap with a guess.
   */
  unresolved?: boolean;
};

/** What the assistant is told about the conversation before answering. */
export type AssistantContext = {
  previous?: AssistantAnswer;
};

export type AssistantRole = "user" | "assistant";

/** One turn in the visible conversation. */
export type AssistantMessage = {
  id: string;
  role: AssistantRole;
  /** What the student typed. Empty for an assistant turn. */
  text: string;
  /** The composed answer, for an assistant turn. */
  answer?: AssistantAnswer;
  /**
   * ISO 8601, stamped when the turn is created.
   *
   * Optional because a turn can be constructed without a clock (the tests do
   * exactly that); saved conversations fall back to the save time when a turn
   * has none.
   */
  at?: string;
};
