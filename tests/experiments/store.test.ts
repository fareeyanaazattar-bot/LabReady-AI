import { describe, expect, it } from "../support/harness";

import { indexedDbAvailable } from "@/lib/storage/idb";
import { buildRecord, emptyDraft } from "@/lib/experiments/model";
import { removeRecord, saveRecord } from "@/lib/experiments/store";

/**
 * The save path has to be honest about durability.
 *
 * This suite runs in Node, where `indexedDB` does not exist — the same
 * condition as a browser that refuses local storage. The store falls back to an
 * in-memory collection, and `put` on that fallback succeeds. A save therefore
 * has to be reported as *not stored*, because it will not survive a refresh.
 *
 * Found by driving the real page in Chrome with `indexedDB` removed: it
 * answered "Saved … in this browser" and the record was gone after reload.
 */
function draftRecord(title: string) {
  const draft = emptyDraft();
  return buildRecord(
    {
      ...draft,
      title,
      summary: "A record built in the test suite to check the save contract.",
      aim: "Check that the store never overstates durability.",
      objectives: "Save a record",
      procedure: "Press save",
    },
    { now: "2026-12-12T10:00:00.000Z" },
  );
}

describe("saveRecord without IndexedDB", () => {
  it("knows this environment has no IndexedDB", () => {
    expect(indexedDbAvailable()).toBe(false);
  });

  it("reports the record as not stored", async () => {
    const result = await saveRecord(draftRecord("Honesty Check One"));

    expect(result.stored).toBe(false);
  });

  it("never claims the record was saved in this browser", async () => {
    const result = await saveRecord(draftRecord("Honesty Check Two"));

    expect(result.message.toLowerCase().includes("saved")).toBe(false);
  });

  it("says the record will not be there after a refresh", async () => {
    const result = await saveRecord(draftRecord("Honesty Check Three"));

    expect(result.message.includes("refresh")).toBe(true);
  });

  it("still names the record so the student knows which one it was", async () => {
    const result = await saveRecord(draftRecord("Honesty Check Four"));

    expect(result.message.includes("Honesty Check Four")).toBe(true);
  });

  it("does not throw when the same record is saved twice", async () => {
    const record = draftRecord("Honesty Check Five");

    const first = await saveRecord(record);
    const second = await saveRecord(record);

    expect(first.stored).toBe(false);
    expect(second.stored).toBe(false);
  });

  it("removes without throwing when nothing was ever stored", async () => {
    const record = draftRecord("Honesty Check Six");
    await saveRecord(record);

    const removed = await removeRecord(record.id);

    expect(typeof removed).toBe("boolean");
  });
});
