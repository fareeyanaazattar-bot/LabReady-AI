"use client";

import { useSyncExternalStore } from "react";

import {
  LABREADY_DB,
  idbCollection,
  indexedDbAvailable,
  memoryCollection,
  type Collection,
} from "@/lib/storage/idb";

import type { ExperimentQuizAttempt } from "./types";

export type QuizHistorySnapshot = {
  attempts: readonly ExperimentQuizAttempt[];
  ready: boolean;
  error: string | null;
};

const EMPTY_SNAPSHOT: QuizHistorySnapshot = {
  attempts: [],
  ready: false,
  error: null,
};

const NO_STORAGE =
  "This browser has no durable local storage; quiz attempts are available only for this visit.";

let snapshot = EMPTY_SNAPSHOT;
let collection: Collection<ExperimentQuizAttempt> | null = null;
let loading = false;
const listeners = new Set<() => void>();

function notify() {
  for (const listener of listeners) listener();
}

function getCollection(): Collection<ExperimentQuizAttempt> {
  if (collection) return collection;
  collection = indexedDbAvailable()
    ? idbCollection<ExperimentQuizAttempt>(LABREADY_DB, "viva-quiz-attempts")
    : memoryCollection<ExperimentQuizAttempt>();
  return collection;
}

function sortNewestFirst(
  attempts: readonly ExperimentQuizAttempt[],
): readonly ExperimentQuizAttempt[] {
  return [...attempts].sort((a, b) => b.completedAt.localeCompare(a.completedAt));
}

function isAttempt(value: unknown): value is ExperimentQuizAttempt {
  if (typeof value !== "object" || value === null) return false;
  const attempt = value as Partial<ExperimentQuizAttempt>;
  return (
    typeof attempt.id === "string" &&
    typeof attempt.experimentSlug === "string" &&
    typeof attempt.experimentTitle === "string" &&
    typeof attempt.completedAt === "string" &&
    typeof attempt.questionCount === "number" &&
    typeof attempt.score === "number" &&
    typeof attempt.percentage === "number" &&
    typeof attempt.durationSeconds === "number" &&
    Array.isArray(attempt.answers) &&
    attempt.answers.every(
      (answer) =>
        typeof answer === "object" &&
        answer !== null &&
        typeof answer.questionId === "string" &&
        typeof answer.question === "string" &&
        typeof answer.topic === "string" &&
        typeof answer.selectedOptionText === "string" &&
        typeof answer.correctOptionText === "string" &&
        typeof answer.isCorrect === "boolean" &&
        typeof answer.explanation === "string",
    )
  );
}

function setSnapshot(next: QuizHistorySnapshot) {
  snapshot = next;
  notify();
}

function ensureLoaded() {
  if (snapshot.ready || loading) return;
  loading = true;

  getCollection()
    .all()
    .then((attempts) => {
      setSnapshot({
        attempts: sortNewestFirst(attempts.filter(isAttempt)),
        ready: true,
        error: null,
      });
    })
    .catch(() => {
      setSnapshot({
        attempts: [],
        ready: true,
        error: "Saved quiz attempts could not be read from this browser.",
      });
    })
    .finally(() => {
      loading = false;
    });
}

function read(): QuizHistorySnapshot {
  return snapshot;
}

function getServerSnapshot(): QuizHistorySnapshot {
  return EMPTY_SNAPSHOT;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  ensureLoaded();
  return () => {
    listeners.delete(listener);
  };
}

export type SaveAttemptResult = {
  stored: boolean;
  message: string;
};

export async function saveExperimentQuizAttempt(
  attempt: ExperimentQuizAttempt,
): Promise<SaveAttemptResult> {
  const durable = indexedDbAvailable();
  setSnapshot({
    attempts: sortNewestFirst([
      attempt,
      ...snapshot.attempts.filter((entry) => entry.id !== attempt.id),
    ]),
    ready: true,
    error: durable ? null : NO_STORAGE,
  });

  try {
    await getCollection().put(attempt);
  } catch {
    return {
      stored: false,
      message: "The result is shown for this visit, but this browser refused to save the attempt.",
    };
  }

  if (!durable) {
    return {
      stored: false,
      message: "The attempt is available for this visit only; this browser has no durable local storage.",
    };
  }

  return {
    stored: true,
    message: "Attempt saved in this browser's local quiz history.",
  };
}

export function useExperimentQuizHistory(): QuizHistorySnapshot {
  return useSyncExternalStore(subscribe, read, getServerSnapshot);
}
