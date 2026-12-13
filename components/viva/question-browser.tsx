"use client";

import { useId, useMemo, useState } from "react";
import { ArrowLeft, ArrowRight, Bookmark, Search, Shuffle, X } from "lucide-react";

import { QuestionCard } from "@/components/viva/question-card";
import { useBookmarks } from "@/lib/viva/bookmarks";
import {
  DIFFICULTIES,
  SUBJECTS,
  filterQuestions,
  nextRandomIndex,
  subjectCounts,
  subjectLabel,
  topicsForSubject,
  type DifficultyFilter,
  type SubjectFilter,
  type VivaQuestion,
} from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * The question bank: search, subject / topic / difficulty filters, bookmarks,
 * and one question in focus with previous, next and random navigation.
 *
 * Filtering and random selection run in `lib/viva` — pure functions covered by
 * the suite — so what is tested is what the UI actually does. The focus index is
 * clamped during render rather than corrected in an effect, so narrowing a
 * filter can never leave the panel pointing at a question that is no longer in
 * the list.
 */

const CHIP =
  "rounded-full border px-3 py-1.5 text-[13px] font-medium transition-[background-color,border-color,color] duration-200";
const CHIP_ON = "border-accent-solid bg-accent-solid text-white";
const CHIP_OFF = "border-line bg-panel text-ink-soft hover:border-accent/40 hover:text-ink";

export function QuestionBrowser({
  questions,
}: {
  questions: readonly VivaQuestion[];
}) {
  const [query, setQuery] = useState("");
  const [subject, setSubject] = useState<SubjectFilter>("all");
  const [topic, setTopic] = useState("all");
  const [difficulty, setDifficulty] = useState<DifficultyFilter>("all");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [index, setIndex] = useState(0);
  const [revealedId, setRevealedId] = useState<string | null>(null);

  const searchId = useId();
  const topicId = useId();
  const bookmarks = useBookmarks();

  const matched = useMemo(
    () => filterQuestions({ query, subject, topic, difficulty }, questions),
    [query, subject, topic, difficulty, questions],
  );

  const results = useMemo(
    () => (bookmarkedOnly ? matched.filter((entry) => bookmarks.ids.includes(entry.id)) : matched),
    [matched, bookmarkedOnly, bookmarks.ids],
  );

  const counts = useMemo(() => subjectCounts(questions), [questions]);
  const topics = useMemo(() => topicsForSubject(subject), [subject]);

  const total = results.length;
  const safeIndex = total === 0 ? 0 : Math.min(index, total - 1);
  const current = results[safeIndex];

  function focus(nextIndex: number) {
    setIndex(nextIndex);
    setRevealedId(null);
  }

  function resetFilters() {
    setQuery("");
    setSubject("all");
    setTopic("all");
    setDifficulty("all");
    setBookmarkedOnly(false);
    focus(0);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 rounded-2xl border border-line bg-panel p-4 shadow-card sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={searchId} className="lr-label">
              Search questions
            </label>
            <div className="flex items-center gap-2.5 rounded-xl border border-field-line bg-panel px-3 transition-[border-color,box-shadow] duration-200 focus-within:border-accent focus-within:ring-[3px] focus-within:ring-accent/20">
              <Search aria-hidden="true" className="size-4 shrink-0 text-ink-muted" />
              <input
                id={searchId}
                type="search"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  focus(0);
                }}
                placeholder="Zener, slew rate, two's complement…"
                autoComplete="off"
                className="min-w-0 flex-1 bg-transparent py-2.5 text-sm text-ink outline-none placeholder:text-ink-muted"
              />
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setQuery("");
                    focus(0);
                  }}
                  className="grid size-6 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-surface-2 hover:text-ink"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  <span className="sr-only">Clear search</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor={topicId} className="lr-label">
              Topic
            </label>
            <select
              id={topicId}
              value={topic}
              onChange={(event) => {
                setTopic(event.target.value);
                focus(0);
              }}
              className="h-[42px] w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-colors focus:border-accent lg:w-64"
            >
              <option value="all">All topics</option>
              {topics.map((entry) => (
                <option key={entry} value={entry}>
                  {entry}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-line pt-4">
          <div role="group" aria-label="Filter by subject" className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-pressed={subject === "all"}
              onClick={() => {
                setSubject("all");
                setTopic("all");
                focus(0);
              }}
              className={cn(CHIP, subject === "all" ? CHIP_ON : CHIP_OFF)}
            >
              All subjects
              <span className="ml-1.5 font-mono text-[11px] opacity-75">{counts.all}</span>
            </button>

            {SUBJECTS.map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={subject === entry.id}
                onClick={() => {
                  setSubject(entry.id);
                  setTopic("all");
                  focus(0);
                }}
                className={cn(CHIP, subject === entry.id ? CHIP_ON : CHIP_OFF)}
              >
                {entry.label}
                <span className="ml-1.5 font-mono text-[11px] opacity-75">{counts[entry.id]}</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div role="group" aria-label="Filter by difficulty" className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-pressed={difficulty === "all"}
                onClick={() => {
                  setDifficulty("all");
                  focus(0);
                }}
                className={cn(CHIP, difficulty === "all" ? CHIP_ON : CHIP_OFF)}
              >
                Any level
              </button>
              {DIFFICULTIES.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  aria-pressed={difficulty === entry}
                  onClick={() => {
                    setDifficulty(entry);
                    focus(0);
                  }}
                  className={cn(CHIP, difficulty === entry ? CHIP_ON : CHIP_OFF)}
                >
                  {entry}
                </button>
              ))}
            </div>

            <button
              type="button"
              aria-pressed={bookmarkedOnly}
              onClick={() => {
                setBookmarkedOnly((value) => !value);
                focus(0);
              }}
              className={cn(
                CHIP,
                "inline-flex items-center gap-1.5",
                bookmarkedOnly ? CHIP_ON : CHIP_OFF,
              )}
            >
              <Bookmark
                aria-hidden="true"
                className={cn("size-3.5", bookmarkedOnly && "fill-current")}
              />
              Saved
              <span className="font-mono text-[11px] opacity-75">{bookmarks.count}</span>
            </button>
          </div>
        </div>

        <p aria-live="polite" className="text-xs leading-5 text-ink-muted">
          {total === questions.length
            ? `${questions.length} questions across four subjects.`
            : `Showing ${total} of ${questions.length} questions.`}
        </p>
      </div>

      {total === 0 || !current ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-panel/70 px-6 py-14 text-center">
          <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-muted">
            <Search aria-hidden="true" className="size-5" />
          </span>
          <h3 className="text-[15px] font-semibold tracking-tight text-ink">
            {bookmarkedOnly && matched.length > 0
              ? "Nothing saved yet in this filter"
              : "No question matches that search"}
          </h3>
          <p className="max-w-sm text-sm leading-6 text-ink-soft">
            {bookmarkedOnly && matched.length > 0
              ? "Save a question with the Save button and it will appear here. Bookmarks are kept in this browser only."
              : "Try a shorter term such as “zener”, “theorem” or “counter”, or clear the filters to see the whole bank."}
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-1 rounded-full border border-line-strong bg-panel px-4 py-2 text-sm font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)] lg:items-start">
          <div className="rounded-2xl border border-line bg-panel p-2 shadow-card lg:max-h-[34rem] lg:overflow-y-auto">
            <ul aria-label="Question list" className="flex flex-col gap-1">
              {results.map((entry, entryIndex) => {
                const selected = entryIndex === safeIndex;

                return (
                  <li key={entry.id}>
                    <button
                      type="button"
                      onClick={() => focus(entryIndex)}
                      aria-pressed={selected}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-xl border px-3 py-2.5 text-left transition-[background-color,border-color] duration-150",
                        selected
                          ? "border-accent/40 bg-accent-soft"
                          : "border-transparent hover:bg-surface-2",
                      )}
                    >
                      <span className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-ink-muted">
                        <span className="text-ink-soft">
                          {String(entryIndex + 1).padStart(2, "0")}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{entry.topic}</span>
                      </span>
                      <span
                        className={cn(
                          "line-clamp-2 text-[13px] leading-5",
                          selected ? "font-medium text-ink" : "text-ink-soft",
                        )}
                      >
                        {entry.question}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-col gap-3">
            <QuestionCard
              question={current}
              revealed={revealedId === current.id}
              onToggle={() =>
                setRevealedId((held) => (held === current.id ? null : current.id))
              }
              bookmarked={bookmarks.has(current.id)}
              onBookmark={() => bookmarks.toggle(current.id)}
            />

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-line bg-panel px-3 py-2.5 shadow-card">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => focus(Math.max(0, safeIndex - 1))}
                  disabled={safeIndex === 0}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong disabled:pointer-events-none disabled:opacity-45"
                >
                  <ArrowLeft aria-hidden="true" className="size-3.5" />
                  Previous
                </button>
                <button
                  type="button"
                  onClick={() => focus(Math.min(total - 1, safeIndex + 1))}
                  disabled={safeIndex >= total - 1}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-panel px-3 py-1.5 text-[13px] font-medium text-ink transition-colors hover:border-accent/45 hover:text-accent-strong disabled:pointer-events-none disabled:opacity-45"
                >
                  Next
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </button>
              </div>

              <div className="flex items-center gap-3">
                <span aria-live="polite" className="font-mono text-[11px] text-ink-muted">
                  {safeIndex + 1} / {total}
                </span>
                <button
                  type="button"
                  onClick={() => focus(nextRandomIndex(total, safeIndex))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-teal/35 bg-teal-soft px-3 py-1.5 text-[13px] font-medium text-teal-strong transition-colors hover:border-teal/60"
                >
                  <Shuffle aria-hidden="true" className="size-3.5" />
                  Random
                </button>
              </div>
            </div>

            <p className="text-xs leading-5 text-ink-muted">
              {subjectLabel(current.subject)} · answers are written and reviewed content. No
              model is called, and nothing is saved to a server — bookmarks stay in this
              browser.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
