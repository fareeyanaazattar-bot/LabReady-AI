import {
  ACTIVITY_LABELS,
  ACTIVITY_LIMIT,
  createEntry,
  formatActivityTime,
  newActivityId,
  parseEntry,
  pruneActivities,
  sortActivities,
  type ActivityEntry,
} from "@/lib/activity/model";
import { indexedDbAvailable, memoryCollection } from "@/lib/storage/idb";

import { describe, expect, it } from "../support/harness";

/**
 * The activity log and the storage layer underneath it.
 *
 * The log's model is pure, so it is tested directly. IndexedDB is not available
 * in Node, which is exactly why `lib/storage/idb.ts` has a memory collection
 * with the same contract: it is tested here, and it is also what the app falls
 * back to when a browser refuses storage.
 */

const AT = "2026-03-14T09:12:00.000Z";

describe("activity entries", () => {
  it("records the type, title, time and related experiment", () => {
    const entry = createEntry(
      { type: "experiment-created", title: "Zener diode characteristics", experimentId: "student:1" },
      AT,
      1,
    );

    expect(entry.type).toBe("experiment-created");
    expect(entry.title).toBe("Zener diode characteristics");
    expect(entry.experimentId).toBe("student:1");
    expect(entry.at).toBe(AT);
    expect(entry.id.startsWith("act-")).toBe(true);
  });

  it("falls back to the type's own label when no title is given", () => {
    const entry = createEntry({ type: "calculation", title: "   " }, AT);
    expect(entry.title).toBe(ACTIVITY_LABELS.calculation);
  });

  it("keeps the module's data payload", () => {
    const entry = createEntry(
      { type: "viva-attempt", title: "Rectifiers", data: { correct: 4, total: 6 } },
      AT,
    );
    expect(entry.data).toEqual({ correct: 4, total: 6 });
  });

  it("mints unique ids for entries in the same second", () => {
    const first = newActivityId(AT, 0);
    const second = newActivityId(AT, 1);
    expect(first).not.toBe(second);
  });

  it("keeps the newest entries up to the cap", () => {
    const entries: ActivityEntry[] = Array.from({ length: ACTIVITY_LIMIT + 5 }, (_, index) =>
      createEntry({ type: "calculation", title: `entry ${index}` }, AT, index),
    );

    const pruned = pruneActivities(entries);
    expect(pruned).toHaveLength(ACTIVITY_LIMIT);
    expect(pruned[0].title).toBe("entry 0");
  });

  it("leaves a short list untouched", () => {
    const entries = [createEntry({ type: "calculation", title: "one" }, AT)];
    expect(pruneActivities(entries)).toHaveLength(1);
  });

  it("sorts newest first", () => {
    const older = createEntry({ type: "calculation", title: "older" }, "2026-01-01T00:00:00.000Z");
    const newer = createEntry({ type: "calculation", title: "newer" }, "2026-02-01T00:00:00.000Z");

    expect(sortActivities([older, newer]).map((entry) => entry.title)).toEqual(["newer", "older"]);
  });
});

describe("reading activity back from storage", () => {
  it("round-trips an entry", () => {
    const entry = createEntry(
      { type: "report-created", title: "Report on rectifiers", data: { sections: 8 } },
      AT,
    );

    const restored = parseEntry(JSON.parse(JSON.stringify(entry)));
    expect(restored).toEqual(entry);
  });

  it("drops an entry with an unknown type rather than showing it", () => {
    expect(parseEntry({ id: "act-1", type: "teleport", title: "x", at: AT })).toBeNull();
  });

  it("drops an entry with no id or no time", () => {
    expect(parseEntry({ type: "calculation", title: "x", at: AT })).toBeNull();
    expect(parseEntry({ id: "act-1", type: "calculation", title: "x" })).toBeNull();
    expect(parseEntry("nope")).toBeNull();
  });

  it("keeps only scalar data values", () => {
    const restored = parseEntry({
      id: "act-1",
      type: "calculation",
      title: "Ohm's law",
      at: AT,
      data: { kept: 12, dropped: { nested: true }, flag: true },
    });

    expect(restored?.data).toEqual({ kept: 12, flag: true });
  });

  it("formats a stored time, and hands back an unparseable one unchanged", () => {
    expect(formatActivityTime("not a date")).toBe("not a date");
    expect(formatActivityTime(AT).length).toBeGreaterThan(4);
  });
});

describe("storage layer", () => {
  it("reports that IndexedDB is unavailable under Node", () => {
    // This is the honest state in the test environment, and the reason the
    // browser-only paths are documented as unverified rather than claimed.
    expect(indexedDbAvailable()).toBe(false);
  });

  it("satisfies the collection contract in memory", async () => {
    const store = memoryCollection<{ id: string; title: string }>();

    await store.put({ id: "a", title: "first" });
    await store.put({ id: "b", title: "second" });
    expect((await store.all()).length).toBe(2);

    // A put with an existing id replaces rather than duplicating.
    await store.put({ id: "a", title: "updated" });
    const rows = await store.all();
    expect(rows.length).toBe(2);
    expect(rows.find((row) => row.id === "a")?.title).toBe("updated");

    await store.remove("a");
    expect((await store.all()).map((row) => row.id)).toEqual(["b"]);

    await store.clear();
    expect(await store.all()).toEqual([]);
  });
});
