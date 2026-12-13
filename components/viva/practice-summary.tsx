import { Check, Info, Minus, RotateCcw, X } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader, CardTitle } from "@/components/ui/card";
import { summariseSession, type SelfAssessment, type SessionRecord, type VivaQuestion } from "@/lib/viva";
import { cn } from "@/lib/utils";

/**
 * Session summary.
 *
 * Every number here is a count of the marks the student gave themselves — see
 * `summariseSession`, which is covered by the suite. There is no accuracy score,
 * no prediction and no stored history: the page says so rather than presenting a
 * percentage as though an examiner produced it.
 *
 * The component takes its data as props and holds no state, so both the empty
 * and the populated case can be rendered and asserted without a DOM.
 */

const MARK_META: Record<
  SelfAssessment,
  { label: string; tone: "success" | "warn" | "neutral"; icon: typeof Check }
> = {
  correct: { label: "Correct", tone: "success", icon: Check },
  partial: { label: "Partial", tone: "warn", icon: Minus },
  practice: { label: "Practice", tone: "neutral", icon: X },
};

export function PracticeSummary({
  questions,
  records,
  onRestart,
  onExit,
}: {
  questions: readonly VivaQuestion[];
  records: readonly SessionRecord[];
  onRestart: () => void;
  onExit: () => void;
}) {
  const summary = summariseSession(records);

  const stats = [
    { label: "Correct", value: summary.correct, className: "text-success-ink" },
    { label: "Partially correct", value: summary.partial, className: "text-warn-ink" },
    { label: "Need practice", value: summary.practice, className: "text-ink" },
  ];

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardHeader>
          <div className="flex min-w-0 flex-col gap-1">
            <CardTitle>
              {summary.attempted === 0 ? "Session ended before any question" : "Session summary"}
            </CardTitle>
            <p className="text-xs leading-5 text-ink-soft">
              {summary.attempted === 0
                ? "No questions were marked, so there is nothing to report."
                : `You marked ${summary.attempted} of ${questions.length} questions in this session.`}
            </p>
          </div>
          <Badge tone="teal">Self assessed</Badge>
        </CardHeader>

        <CardBody className="flex flex-col gap-5">
          {summary.attempted > 0 && (
            <>
              <div
                data-summary-percent={summary.percentCorrect}
                data-summary-attempted={summary.attempted}
                className="flex flex-wrap items-end gap-x-6 gap-y-3"
              >
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-4xl font-semibold leading-none tracking-tight text-ink">
                    {summary.percentCorrect}
                    <span className="text-lg text-ink-muted">%</span>
                  </span>
                  <span className="text-xs leading-5 text-ink-muted">
                    of attempted questions marked correct
                  </span>
                </div>

                <div className="grid flex-1 grid-cols-3 gap-2 sm:max-w-sm">
                  {stats.map((stat) => (
                    <div
                      key={stat.label}
                      className="rounded-xl border border-line bg-surface-2 px-3 py-2.5"
                    >
                      <span className="font-mono text-lg font-semibold leading-none text-ink">
                        {stat.value}
                      </span>
                      <span className="mt-1 block text-[11px] leading-4 text-ink-muted">
                        {stat.label}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <ol className="flex flex-col gap-1.5 border-t border-line pt-4">
                {records.map((record, position) => {
                  const question = questions.find((entry) => entry.id === record.questionId);
                  const meta = MARK_META[record.assessment];
                  const Icon = meta.icon;

                  return (
                    <li
                      key={`${record.questionId}-${position}`}
                      className="flex items-start gap-3 rounded-xl border border-line bg-panel px-3 py-2.5"
                    >
                      <span className="mt-0.5 font-mono text-[10px] text-ink-muted">
                        {String(position + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0 flex-1 text-[13px] leading-5 text-ink-soft">
                        {question?.question ?? record.questionId}
                      </span>
                      <span
                        className={cn(
                          "inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em]",
                          record.assessment === "correct"
                            ? "border-success/30 bg-success-soft text-success-ink"
                            : record.assessment === "partial"
                              ? "border-warn/35 bg-warn-soft text-warn-ink"
                              : "border-line-strong bg-surface-2 text-ink-soft",
                        )}
                      >
                        <Icon aria-hidden="true" className="size-3" />
                        {meta.label}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </>
          )}

          <p className="flex items-start gap-2 border-t border-line pt-4 text-xs leading-5 text-ink-muted">
            <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
            <span>
              These are your own marks. Nothing was recorded, uploaded or saved — closing the
              page discards this session, and no model or speech recogniser was involved.
            </span>
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={onRestart}>
              <RotateCcw aria-hidden="true" className="size-4" />
              Start another session
            </Button>
            <Button variant="secondary" onClick={onExit}>
              Back to the question bank
            </Button>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}
