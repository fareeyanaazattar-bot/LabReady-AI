/**
 * Activity history: what the student actually did in this workspace.
 *
 * The foundation only — records are written by the modules that genuinely
 * perform an action, and read back through `useActivityHistory`. There is no
 * dashboard for it yet, and nothing is ever invented: an entry exists because a
 * module called `recordActivity` at the moment the action happened.
 *
 * Pure functions live here so the model is covered by the suite without a
 * browser; storage and the React hook are in `store.ts`.
 */

export type ActivityType =
  | "assistant-conversation"
  | "experiment-created"
  | "experiment-edited"
  | "circuit-explored"
  | "calculation"
  | "troubleshoot-session"
  | "viva-attempt"
  | "report-created";

/** How each type is named in the interface. */
export const ACTIVITY_LABELS: Record<ActivityType, string> = {
  "assistant-conversation": "Lab assistant conversation",
  "experiment-created": "Experiment added",
  "experiment-edited": "Experiment edited",
  "circuit-explored": "Circuit explored",
  calculation: "Calculation",
  "troubleshoot-session": "Troubleshooting session",
  "viva-attempt": "Viva attempt",
  "report-created": "Report created",
};

/**
 * How many entries are kept.
 *
 * A cap rather than unbounded growth: this is a convenience log on the
 * student's own machine, and a year of use should not fill the quota that the
 * experiments themselves need. Older entries fall off the end.
 */
export const ACTIVITY_LIMIT = 200;

export type ActivityData = Readonly<Record<string, string | number | boolean>>;

export type ActivityEntry = {
  id: string;
  type: ActivityType;
  /** One line the student would recognise, e.g. the experiment's title. */
  title: string;
  /** Set when the activity concerns an experiment record. */
  experimentId?: string;
  /** ISO 8601. */
  at: string;
  /** Whatever the module wants to keep — a calculator name, a score, a count. */
  data?: ActivityData;
};

export type ActivityInput = {
  type: ActivityType;
  title: string;
  experimentId?: string;
  data?: ActivityData;
};

/** A timestamped id. Only ever called from an event handler, never a render. */
export function newActivityId(at: string, sequence = 0): string {
  const stamp = at.replace(/[^0-9]/g, "").slice(0, 14);
  return `act-${stamp}-${sequence.toString(36)}`;
}

/**
 * Build an entry.
 *
 * `at` is injected rather than read from the clock so this stays pure and the
 * tests can pin a time. The caller passes `new Date().toISOString()`.
 */
export function createEntry(input: ActivityInput, at: string, sequence = 0): ActivityEntry {
  const entry: ActivityEntry = {
    id: newActivityId(at, sequence),
    type: input.type,
    title: input.title.trim() || ACTIVITY_LABELS[input.type],
    at,
  };

  if (input.experimentId) entry.experimentId = input.experimentId;
  if (input.data) entry.data = input.data;

  return entry;
}

/** Keep the newest `limit` entries. */
export function pruneActivities(
  entries: readonly ActivityEntry[],
  limit: number = ACTIVITY_LIMIT,
): readonly ActivityEntry[] {
  if (entries.length <= limit) return entries;
  return entries.slice(0, limit);
}

/** Newest first, which is the order the store always holds. */
export function sortActivities(entries: readonly ActivityEntry[]): readonly ActivityEntry[] {
  return [...entries].sort((a, b) => b.at.localeCompare(a.at));
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const KNOWN_TYPES = new Set<string>(Object.keys(ACTIVITY_LABELS));

/**
 * Read an entry back from storage.
 *
 * An unknown type is dropped rather than rendered: a log line for something the
 * app no longer does is noise, not history.
 */
export function parseEntry(raw: unknown): ActivityEntry | null {
  if (!isObject(raw)) return null;

  const id = typeof raw.id === "string" ? raw.id : "";
  const type = typeof raw.type === "string" ? raw.type : "";
  const at = typeof raw.at === "string" ? raw.at : "";

  if (id.length === 0 || at.length === 0 || !KNOWN_TYPES.has(type)) return null;

  const entry: ActivityEntry = {
    id,
    type: type as ActivityType,
    title: typeof raw.title === "string" && raw.title.length > 0 ? raw.title : ACTIVITY_LABELS[type as ActivityType],
    at,
  };

  if (typeof raw.experimentId === "string" && raw.experimentId.length > 0) {
    entry.experimentId = raw.experimentId;
  }

  if (isObject(raw.data)) {
    const data: Record<string, string | number | boolean> = {};
    for (const [key, value] of Object.entries(raw.data)) {
      if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
        data[key] = value;
      }
    }
    if (Object.keys(data).length > 0) entry.data = data;
  }

  return entry;
}

/** "14 Mar 2026, 09:12" — the local reading of a stored ISO stamp. */
export function formatActivityTime(at: string): string {
  const parsed = new Date(at);
  if (Number.isNaN(parsed.getTime())) return at;

  return parsed.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}
