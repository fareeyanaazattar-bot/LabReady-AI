/**
 * Text handling shared by intent detection and retrieval.
 *
 * Both sides of every comparison run through `normalise`, which is the point:
 * a student typing "ohms law" and a catalogue topic written "Ohm's Law" have to
 * meet in the middle, and the only reliable way is to strip the apostrophe from
 * both rather than to special-case it in twenty places.
 */

/**
 * Words that carry no retrieval signal.
 *
 * This list is deliberately longer than the one in `lib/troubleshoot`: that
 * module scores a *description of a fault*, where "why" and "my" are noise but
 * "not" is meaningful. Here the input is a whole question — "explain",
 * "what is", "give me" and "example" all appear in perfectly good questions and
 * would otherwise match every record in the catalogues.
 */
export const STOP_WORDS: ReadonlySet<string> = new Set([
  "a", "about", "am", "an", "and", "any", "are", "as", "at", "be", "been",
  "between", "but", "by", "can", "could", "define", "describe", "did", "do",
  "does", "doing", "explain", "for", "from", "get", "give", "has", "have",
  "help", "how", "i", "if", "im", "in", "into", "is", "it", "its", "just",
  "know", "let", "like", "me", "more", "most", "my", "need", "of", "on", "or",
  "our", "out", "please", "should", "show", "so", "some", "such", "tell",
  "than", "that", "the", "their", "them", "then", "there", "these", "they",
  "this", "to", "us", "use", "used", "using", "want", "was", "we", "were",
  "what", "when", "where", "which", "who", "why", "will", "with", "would",
  "you", "your",

  // The module nouns. "viva questions about rectifiers" is a request about
  // rectifiers; keeping "viva" would match nothing in any catalogue and halve
  // the score of every record that does.
  "experiment", "experiments", "perform", "question", "questions", "viva",
  "vivas",

  // Words that make a sentence a sentence. "Another one" must never reach
  // retrieval: "one" appears in half the catalogue and would match anything.
  "again", "another", "continue", "first", "next", "one", "second", "third",
]);

/**
 * Lowercase, drop apostrophes, collapse whitespace.
 *
 * The apostrophe goes rather than becoming a space so "ohm's" and "ohms" are
 * the same token — and so a possessive never splits into two tokens that then
 * fail to match a topic written as one phrase.
 */
export function normalise(text: string): string {
  return text
    .toLowerCase()
    .replace(/['’`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The meaningful words in a question.
 *
 * Digits are dropped: "12" alone identifies nothing, and a quantity is handled
 * by the calculator parser instead. Tokens are de-duplicated so a repeated word
 * cannot double a record's score.
 */
export function tokenise(text: string): string[] {
  const words = normalise(text)
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 1 && !STOP_WORDS.has(word) && !/^\d+$/.test(word));

  return [...new Set(words)];
}

/** Does `text` contain any of these literal phrases, case-insensitively? */
export function containsAny(text: string, phrases: readonly string[]): boolean {
  const haystack = normalise(text);
  return phrases.some((phrase) => haystack.includes(normalise(phrase)));
}

/** The same, returning the phrase that matched, for the caller to explain itself. */
export function firstMatch(
  text: string,
  phrases: readonly string[],
): string | undefined {
  const haystack = normalise(text);
  return phrases.find((phrase) => haystack.includes(normalise(phrase)));
}
