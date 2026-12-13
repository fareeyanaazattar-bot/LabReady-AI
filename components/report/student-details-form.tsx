"use client";

import { useId } from "react";

import type { StudentDetails, ValidationIssue } from "@/lib/report/types";

/**
 * Student details.
 *
 * Every field is optional and says so. Nothing here is required to export, and
 * the form asks only for what the report actually prints — no email, no phone,
 * no account.
 */

type FieldKey = keyof StudentDetails;

const FIELDS: readonly {
  key: FieldKey;
  label: string;
  placeholder?: string;
  type?: "text" | "date";
  inputMode?: "text" | "numeric";
  hint?: string;
}[] = [
  { key: "studentName", label: "Student name", placeholder: "A. Student" },
  {
    key: "registrationNumber",
    label: "USN / registration number",
    placeholder: "1AB21EC000",
  },
  { key: "branch", label: "Branch or department", placeholder: "Electronics and Communication" },
  { key: "semester", label: "Semester", placeholder: "4", inputMode: "numeric" },
  { key: "subject", label: "Subject or laboratory", placeholder: "Analog Electronics Lab" },
  { key: "experimentDate", label: "Date of experiment", type: "date" },
  { key: "experimentNumber", label: "Experiment number", placeholder: "3" },
];

export function StudentDetailsForm({
  details,
  issues,
  onChange,
}: {
  details: StudentDetails;
  issues: readonly ValidationIssue[];
  onChange: (key: FieldKey, value: string) => void;
}) {
  const prefix = useId();

  return (
    <div className="grid gap-3.5 sm:grid-cols-2">
      {FIELDS.map((field) => {
        const id = `${prefix}-${field.key}`;
        const issue = issues.find((entry) => entry.field === `student.${field.key}`);
        const messageId = `${id}-message`;

        return (
          <div key={field.key} className="flex flex-col gap-1.5">
            <label htmlFor={id} className="lr-label flex items-baseline gap-1.5">
              {field.label}
              <span className="font-mono text-[9px] uppercase tracking-[0.08em] text-ink-muted">
                optional
              </span>
            </label>

            <input
              id={id}
              type={field.type ?? "text"}
              inputMode={field.inputMode}
              value={details[field.key]}
              placeholder={field.placeholder}
              autoComplete="off"
              aria-invalid={issue ? true : undefined}
              aria-describedby={issue ? messageId : undefined}
              onChange={(event) => onChange(field.key, event.target.value)}
              className="h-10 w-full rounded-xl border border-field-line bg-panel px-3 text-sm text-ink outline-none transition-[border-color,box-shadow] placeholder:text-ink-muted/70 focus:border-accent focus:ring-[3px] focus:ring-accent/20"
            />

            {issue && (
              <p id={messageId} className="text-[11px] leading-5 text-danger-ink">
                {issue.message}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}
