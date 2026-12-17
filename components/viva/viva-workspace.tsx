"use client";

import { useState } from "react";
import { BookOpen, GraduationCap } from "lucide-react";

import { PracticeSession } from "@/components/viva/practice-session";
import { PracticeSetup, type PracticeConfig } from "@/components/viva/practice-setup";
import { PracticeSummary } from "@/components/viva/practice-summary";
import { QuizSession } from "@/components/viva/quiz-session";
import { QuestionBrowser } from "@/components/viva/question-browser";
import {
  filterQuestions,
  selectQuestions,
  buildQuizQuestions,
  type SessionRecord,
  type VivaQuestion,
} from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * The module shell: two modes, both working from the same catalogue.
 *
 * "Question bank" is browse and search; "Practice session" is setup → session →
 * summary. The session draws its questions through `selectQuestions`, the same
 * pure function the suite covers, so a session cannot repeat a question or ask
 * for more than exist.
 */

type Mode = "bank" | "practice" | "quiz";
type Stage = "setup" | "session" | "summary";

const TABS: readonly { id: Mode; label: string; icon: typeof BookOpen }[] = [
  { id: "bank", label: "Question bank", icon: BookOpen },
  { id: "practice", label: "Practice session", icon: GraduationCap },
  { id: "quiz", label: "Quiz mode", icon: GraduationCap },
];

export function VivaWorkspace({ questions }: { questions: readonly VivaQuestion[] }) {
  const [mode, setMode] = useState<Mode>("bank");
  const [stage, setStage] = useState<Stage>("setup");
  const [session, setSession] = useState<readonly VivaQuestion[]>([]);
  const [records, setRecords] = useState<readonly SessionRecord[]>([]);
  const [quizQuestions, setQuizQuestions] = useState<ReturnType<typeof buildQuizQuestions>>([]);

  function start(config: PracticeConfig) {
    const pool = filterQuestions(config, questions);
    setSession(selectQuestions(pool, config.count));
    setRecords([]);
    setStage("session");
  }

  function startQuiz(config: PracticeConfig) {
    const pool = filterQuestions(config, questions);
    setQuizQuestions(buildQuizQuestions(selectQuestions(pool, config.count), questions));
  }

  return (
    <div className="flex flex-col gap-5">
      <div
        role="group"
        aria-label="Viva module view"
        className="flex w-full flex-wrap items-center gap-1.5 rounded-full border border-line bg-panel p-1.5 shadow-card sm:w-auto sm:self-start"
      >
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mode === tab.id;

          return (
            <button
              key={tab.id}
              type="button"
              aria-pressed={active}
              onClick={() => setMode(tab.id)}
              className={cn(
                "inline-flex flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-[13px] font-medium transition-[background-color,color,box-shadow] duration-200 sm:flex-none",
                active
                  ? "bg-accent-solid text-white shadow-[0_1px_2px_rgb(16_27_45/0.16)]"
                  : "text-ink-soft hover:bg-surface-2 hover:text-ink",
              )}
            >
              <Icon aria-hidden="true" className="size-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {mode === "bank" ? (
        <QuestionBrowser questions={questions} />
      ) : mode === "quiz" ? (
        quizQuestions.length > 0 ? (
          <QuizSession questions={quizQuestions} onExit={() => { setQuizQuestions([]); setMode("bank"); }} />
        ) : (
          <PracticeSetup questions={questions} mode="quiz" onStart={startQuiz} />
        )
      ) : stage === "setup" ? (
        <PracticeSetup questions={questions} onStart={start} />
      ) : stage === "session" ? (
        <PracticeSession
          questions={session}
          onFinish={(finished) => {
            setRecords(finished);
            setStage("summary");
          }}
        />
      ) : (
        <PracticeSummary
          questions={session}
          records={records}
          onRestart={() => setStage("setup")}
          onExit={() => setMode("bank")}
        />
      )}
    </div>
  );
}
