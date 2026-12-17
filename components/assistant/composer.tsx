"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * The message box.
 *
 * Enter sends and Shift+Enter starts a new line, which is the convention every
 * other tool the student uses already follows. An empty submit is refused with
 * a message rather than silently doing nothing — the button is disabled too, so
 * the refusal only appears if the student presses Enter on a blank line.
 */

export const EMPTY_INPUT_MESSAGE = "Type a question before sending.";

export function Composer({
  onSend,
  hint,
  busy = false,
}: {
  onSend: (question: string) => void;
  hint?: string;
  /**
   * True while a live request is genuinely in flight.
   *
   * It exists so a second question cannot be fired into a conversation that is
   * still being answered. It is driven by the request itself — never by a timer
   * — so the disabled state can only appear when something is really running.
   */
  busy?: boolean;
}) {
  const [value, setValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    textarea.style.height = "auto";
    textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
  }, [value]);

  function submit() {
    if (busy) return;

    const text = value.trim();

    if (text.length === 0) {
      setError(EMPTY_INPUT_MESSAGE);
      return;
    }

    setError(null);
    setValue("");
    onSend(text);
  }

  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        submit();
      }}
    >
      <div className="flex items-end gap-2 rounded-2xl border border-line bg-panel p-2 shadow-card">
        <label htmlFor="assistant-input" className="sr-only">
          Ask a question
        </label>
        <textarea
          id="assistant-input"
          name="question"
          ref={textareaRef}
          rows={1}
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            if (error) setError(null);
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              submit();
            }
          }}
          placeholder="Ask about a concept, an experiment, a circuit, a fault, or a calculation…"
          aria-describedby="assistant-input-hint"
          aria-invalid={error ? true : undefined}
          className="max-h-40 min-h-[2.5rem] w-full resize-none overflow-y-auto bg-transparent px-2 py-1.5 text-[14px] leading-6 text-ink outline-none placeholder:text-ink-muted"
        />
        <Button type="submit" size="md" disabled={busy || value.trim().length === 0}>
          <Send aria-hidden="true" className="size-4" />
          {busy ? "Sending" : "Send"}
        </Button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 px-1">
        <p id="assistant-input-hint" className="text-[11px] leading-5 text-ink-muted">
          {hint ?? "Enter sends · Shift+Enter starts a new line"}
        </p>
        {error ? (
          <p role="alert" className="text-[11px] font-medium leading-5 text-warn-ink">
            {error}
          </p>
        ) : null}
      </div>
    </form>
  );
}
