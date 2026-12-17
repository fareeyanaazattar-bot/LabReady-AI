"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, FlaskConical, Loader2, Pencil, ShieldCheck, Trash2 } from "lucide-react";

import { AddExperiment } from "@/components/experiments/add-experiment";
import { ExperimentDetail } from "@/components/experiments/experiment-detail";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { findRecordBySlugOrId } from "@/lib/experiments/access";
import type { ExperimentRecord } from "@/lib/experiments/model";
import { useStudentExperiments } from "@/lib/experiments/store";

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function StudentExperimentGuideView({
  slug,
  ready,
  error,
  record,
  notice = "",
  editing = false,
  confirmingDelete = false,
  confirmingVerification = false,
  verifying = false,
  onStartEdit,
  onCloseEdit,
  onSaved,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
  onAskVerify,
  onCancelVerify,
  onConfirmVerify,
}: {
  slug: string;
  ready: boolean;
  error: string | null;
  record: ExperimentRecord | undefined;
  notice?: string;
  editing?: boolean;
  confirmingDelete?: boolean;
  confirmingVerification?: boolean;
  verifying?: boolean;
  onStartEdit?: () => void;
  onCloseEdit?: () => void;
  onSaved?: (message: string) => void;
  onAskDelete?: () => void;
  onCancelDelete?: () => void;
  onConfirmDelete?: () => Promise<void> | void;
  onAskVerify?: () => void;
  onCancelVerify?: () => void;
  onConfirmVerify?: () => Promise<void> | void;
}) {
  if (!ready) {
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5">
          <Link
            href="/experiments"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-accent-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All experiments
          </Link>

          <div
            role="status"
            className="flex items-center gap-3 rounded-2xl border border-line bg-panel px-5 py-6 text-sm text-ink-soft shadow-card"
          >
            <Loader2 aria-hidden="true" className="size-4 shrink-0 animate-spin text-accent-strong" />
            <span>Loading saved experiment from this browser…</span>
          </div>
        </div>
      </div>
    );
  }

  if (!record) {
    const label = safeDecode(slug);
    return (
      <div className="mx-auto w-full max-w-6xl px-4 pb-16 pt-2 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-5">
          <Link
            href="/experiments"
            className="inline-flex w-fit items-center gap-1.5 text-sm font-medium text-ink-soft transition-colors hover:text-accent-strong"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All experiments
          </Link>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-warn/40 bg-warn-soft px-4 py-3 text-xs leading-5 text-warn-ink"
            >
              {error}
            </p>
          )}

          <div className="flex flex-col items-start gap-3 rounded-2xl border border-dashed border-line-strong bg-panel px-6 py-10 shadow-card">
            <span className="grid size-11 place-items-center rounded-xl border border-line bg-surface-2 text-ink-muted">
              <FlaskConical aria-hidden="true" className="size-5" />
            </span>
            <h1 className="text-xl font-semibold tracking-tight text-ink">
              Saved experiment not found
            </h1>
            <p className="max-w-xl text-sm leading-6 text-ink-soft">
              No saved experiment matches <span className="font-mono text-xs text-ink">{label}</span>{" "}
              in this browser. It may have been deleted, saved in another browser or device, or
              removed when site data was cleared.
            </p>
            <ButtonLink href="/experiments" className="mt-1">
              <ArrowLeft aria-hidden="true" className="size-4" />
              Return to experiment catalogue
            </ButtonLink>
          </div>
        </div>
      </div>
    );
  }

  const actions = (
    <div data-print="hide" className="flex flex-wrap items-center gap-2">
      {confirmingDelete ? (
        <>
          <span className="text-xs leading-5 text-ink-soft">Delete this experiment?</span>
          <Button variant="secondary" size="sm" onClick={onCancelDelete}>
            Keep
          </Button>
          <Button size="sm" onClick={onConfirmDelete}>
            <Trash2 aria-hidden="true" className="size-3.5" />
            Delete
          </Button>
        </>
      ) : (
        <>
          {record.review !== "verified" && record.origin !== "curated" && onAskVerify && (
            <Button size="sm" onClick={onAskVerify}>
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              Verify Experiment
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={onStartEdit}>
            <Pencil aria-hidden="true" className="size-3.5" />
            Edit
          </Button>
          <Button variant="ghost" size="sm" onClick={onAskDelete}>
            <Trash2 aria-hidden="true" className="size-3.5" />
            Delete
          </Button>
        </>
      )}
    </div>
  );

  return (
    <>
      {notice.length > 0 && (
        <div className="mx-auto w-full max-w-6xl px-4 pt-2 sm:px-6 lg:px-8">
          <p
            role="status"
            className="rounded-xl border border-success/30 bg-success-soft px-4 py-2.5 text-xs leading-5 text-success-ink"
          >
            {notice}
          </p>
        </div>
      )}

      <ExperimentDetail experiment={record} actions={actions} />

      {confirmingVerification && onCancelVerify && onConfirmVerify && (
        <Dialog
          open
          onClose={onCancelVerify}
          title="Review before verifying"
          description="Verification is separate from editing and changes only this experiment's review status."
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm leading-6 text-ink-soft">
              Confirm that you have checked this experiment against your lab materials before
              marking it verified. In particular, review the theory, components, circuit diagram,
              procedure, and source references.
            </p>
            <ul className="flex flex-col gap-2 rounded-xl border border-line bg-surface-2 px-4 py-3 text-sm leading-6 text-ink-soft">
              <li>The theory and formulas are accurate.</li>
              <li>The components and circuit diagram match the intended setup.</li>
              <li>The procedure and safety limits are suitable for the bench.</li>
              <li>The source references are relevant and trustworthy.</li>
            </ul>
            <p className="text-xs leading-5 text-ink-muted">
              This does not change the experiment content or its source metadata. You can still
              edit it later; editing will preserve this verification status.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="secondary" onClick={onCancelVerify} disabled={verifying}>
                Cancel
              </Button>
              <Button onClick={onConfirmVerify} disabled={verifying}>
                <ShieldCheck aria-hidden="true" className="size-4" />
                {verifying ? "Verifying…" : "Confirm verification"}
              </Button>
            </div>
          </div>
        </Dialog>
      )}

      {editing && onCloseEdit && onSaved && (
        <AddExperiment record={record} onClose={onCloseEdit} onSaved={onSaved} />
      )}
    </>
  );
}

export function StudentExperimentGuide({ slug }: { slug: string }) {
  const router = useRouter();
  const student = useStudentExperiments();
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingVerification, setConfirmingVerification] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState("");

  const record = findRecordBySlugOrId(slug, student.records);

  useEffect(() => {
    if (record) {
      document.title = `${record.title} — LabReady AI`;
    }
  }, [record]);

  return (
    <StudentExperimentGuideView
      slug={slug}
      ready={student.ready}
      error={student.error}
      record={record}
      notice={notice}
      editing={editing}
      confirmingDelete={confirmingDelete}
      confirmingVerification={confirmingVerification}
      verifying={verifying}
      onStartEdit={() => setEditing(true)}
      onCloseEdit={() => setEditing(false)}
      onSaved={(message) => {
        setNotice(message);
        setEditing(false);
      }}
      onAskDelete={() => setConfirmingDelete(true)}
      onCancelDelete={() => setConfirmingDelete(false)}
      onConfirmDelete={async () => {
        if (!record) return;
        const removed = await student.remove(record.id);
        setConfirmingDelete(false);
        if (removed) {
          router.push("/experiments");
          return;
        }
        setNotice(
          `“${record.title}” was removed for this visit, but this browser refused the delete.`,
        );
      }}
      onAskVerify={() => setConfirmingVerification(true)}
      onCancelVerify={() => setConfirmingVerification(false)}
      onConfirmVerify={async () => {
        if (!record || record.origin === "curated") return;
        setVerifying(true);
        try {
          const result = await student.verify(record.id);
          setConfirmingVerification(false);
          setNotice(result.message);
        } finally {
          setVerifying(false);
        }
      }}
    />
  );
}
