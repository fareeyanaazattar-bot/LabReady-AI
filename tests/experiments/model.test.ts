import {
  CURATED_RECORDS,
  MAX_MEDIA_BYTES,
  buildRecord,
  emptyDraft,
  newRecordId,
  parseApparatus,
  parseConnections,
  parseKeywords,
  parseLines,
  parseRecord,
  parseViva,
  recordSummary,
  recordToDraft,
  studentSlug,
  validateDraft,
  type ExperimentDraft,
} from "@/lib/experiments/model";
import {
  allRecords,
  allSummaries,
  findRecordById,
  findRecordBySlug,
  findRecordBySlugOrId,
  savedRecords,
  searchRecords,
} from "@/lib/experiments/access";
import { EXPERIMENTS } from "@/lib/experiments";

import { describe, expect, it } from "../support/harness";

/**
 * The canonical experiment record and the form that produces it.
 *
 * Everything here is a pure function, which is the point of the architecture:
 * creating an experiment, validating it, editing it, searching it and reading it
 * back out of storage are all covered without a browser. What is *not* covered
 * is IndexedDB itself — see the phase document for that limitation.
 */

const NOW = "2026-03-14T09:12:00.000Z";

function validDraft(patch: Partial<ExperimentDraft> = {}): ExperimentDraft {
  return {
    ...emptyDraft(),
    title: "Zener diode characteristics",
    summary: "Measure the reverse breakdown knee and the regulation of a 5.1 V zener.",
    aim: "To plot the reverse characteristic of a zener diode and find its knee voltage.",
    objectives: "Record the reverse current at each applied voltage\nIdentify the breakdown knee",
    procedure: "Set the supply to zero\nIncrease in 0.5 V steps and record the current",
    ...patch,
  };
}

describe("canonical record", () => {
  it("promotes every curated experiment to a record with a stable id", () => {
    expect(CURATED_RECORDS).toHaveLength(EXPERIMENTS.length);

    for (const record of CURATED_RECORDS) {
      expect(record.id).toBe(`curated:${record.slug}`);
      expect(record.origin).toBe("curated");
      expect(record.review).toBe("verified");
      expect(record.createdAt).toBe(record.updatedAt);
    }
  });

  it("gives every curated record a unique id and slug", () => {
    const ids = CURATED_RECORDS.map((record) => record.id);
    const slugs = CURATED_RECORDS.map((record) => record.slug);
    expect(new Set(ids).size).toBe(ids.length);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("projects a record to the summary the catalogue renders", () => {
    const record = CURATED_RECORDS[0];
    const summary = recordSummary(record);

    expect(summary.slug).toBe(record.slug);
    expect(summary.title).toBe(record.title);
    expect(summary.category).toBe(record.category);
    expect(summary.keywords).toHaveLength(record.keywords.length);
  });
});

describe("draft parsing", () => {
  it("keeps non-empty trimmed lines only", () => {
    expect(parseLines("  one \n\n two \n   \n")).toEqual(["one", "two"]);
    expect(parseLines("")).toEqual([]);
  });

  it("splits keywords on commas and drops blanks", () => {
    expect(parseKeywords("zener, breakdown ,, regulation")).toEqual([
      "zener",
      "breakdown",
      "regulation",
    ]);
  });

  it("reads apparatus with and without a specification", () => {
    const apparatus = parseApparatus("Zener diode — 1N4733A, 5.1 V\nBreadboard");
    expect(apparatus[0]).toEqual({ name: "Zener diode", specification: "1N4733A, 5.1 V" });
    expect(apparatus[1]).toEqual({ name: "Breadboard" });
  });

  it("reads connections written with an arrow, and keeps a line without one", () => {
    const connections = parseConnections("Supply +12 V -> R1 terminal 1\nCathode to ground");
    expect(connections[0]).toEqual({ from: "Supply +12 V", to: "R1 terminal 1" });
    // No arrow: the line is kept as-is rather than silently dropped, so the
    // student can see their typo in the saved record.
    expect(connections[1]).toEqual({ from: "Cathode to ground", to: "" });
  });

  it("reads viva pairs, with a missing answer left empty rather than invented", () => {
    const viva = parseViva("What is breakdown? | Reverse current rises sharply.\nWhy a series resistor?");
    expect(viva[0].answer).toBe("Reverse current rises sharply.");
    expect(viva[1]).toEqual({ question: "Why a series resistor?", answer: "" });
  });
});

describe("draft validation", () => {
  it("asks for the identity of the experiment when the form is empty", () => {
    const issues = validateDraft(emptyDraft());
    const fields = issues.map((issue) => issue.field);

    expect(fields).toContain("title");
    expect(fields).toContain("summary");
    expect(fields).toContain("aim");
    expect(fields).toContain("objectives");
    expect(fields).toContain("procedure");
  });

  it("accepts a draft with only the required sections filled", () => {
    expect(validateDraft(validDraft())).toHaveLength(0);
  });

  it("does not require any optional section", () => {
    const bare = validDraft({
      theory: "",
      apparatus: "",
      connections: "",
      components: "",
      formulas: "",
      calculations: "",
      observationColumns: "",
      result: "",
      precautions: "",
      viva: "",
      sources: "",
    });

    expect(validateDraft(bare)).toHaveLength(0);
  });

  it("rejects an observation row count outside 1–50", () => {
    const zero = validDraft({ observationRows: "0" });
    const huge = validDraft({ observationRows: "500" });

    expect(validateDraft(zero).map((issue) => issue.field)).toContain("observationRows");
    expect(validateDraft(huge).map((issue) => issue.field)).toContain("observationRows");
  });

  it("rejects an attached image over the size limit", () => {
    // A data URL is base64, so the bytes are about three quarters of its length.
    // Double the limit in characters is comfortably over it in bytes.
    const oversized = validDraft({
      mediaSrc: `data:image/png;base64,${"A".repeat(MAX_MEDIA_BYTES * 2)}`,
    });
    expect(validateDraft(oversized).map((issue) => issue.field)).toContain("mediaSrc");
  });

  it("accepts an attached image within the limit", () => {
    const small = validDraft({ mediaName: "circuit.png", mediaSrc: "data:image/png;base64,AAAA" });
    expect(validateDraft(small)).toHaveLength(0);
  });
});

describe("building a record from the form", () => {
  const full = validDraft({
    category: "electronics",
    subject: "Analog Electronics Laboratory",
    level: "Advanced",
    keywords: "zener, breakdown",
    apparatus: "Zener diode — 1N4733A\nResistor — 470 Ω",
    theory: "A zener conducts in reverse once the field reaches breakdown.\n\nRegulation holds while the current stays in range.",
    setupIntro: "The zener is reverse biased through a series resistor.",
    connections: "Supply +12 V -> R1\nR1 -> cathode",
    checks: "Check the polarity of the zener before switching on.",
    components: "Zener diode | Regulates the output | Anode, cathode",
    formulas: "Vz = Vin - I·R — the series drop",
    calculations: "Iz = (Vin - Vz) / R | (12 - 5.1) / 470 | 14.7 mA",
    observationColumns: "Applied voltage | V\nReverse current | mA",
    observationRows: "6",
    result: "The knee voltage is read from the graph.",
    precautions: "Switch off before changing a connection.",
    viva: "Why is the resistor needed? | To limit the zener current.",
    sources: "Vendor datasheet | https://example.invalid/datasheet.pdf",
  });

  it("carries the identity and the provenance", () => {
    const record = buildRecord(full, { now: NOW });

    expect(record.title).toBe("Zener diode characteristics");
    expect(record.category).toBe("electronics");
    expect(record.subject).toBe("Analog Electronics Laboratory");
    expect(record.level).toBe("Advanced");
    expect(record.origin).toBe("manual");
    expect(record.review).toBe("unverified");
    expect(record.createdAt).toBe(NOW);
    expect(record.updatedAt).toBe(NOW);
    expect(record.id.startsWith("student:")).toBe(true);
    expect(record.slug).toBe(studentSlug(record.id));
  });

  it("parses every list section into the shapes the guide renders", () => {
    const record = buildRecord(full, { now: NOW });

    expect(record.objectives).toHaveLength(2);
    expect(record.apparatus).toHaveLength(2);
    expect(record.apparatus[0].specification).toBe("1N4733A");
    expect(record.theory).toHaveLength(1);
    expect(record.theory[0].paragraphs).toHaveLength(2);
    expect(record.setup.connections).toHaveLength(2);
    expect(record.setup.checks).toHaveLength(1);
    expect(record.components).toHaveLength(1);
    expect(record.components?.[0].terminals).toBe("Anode, cathode");
    expect(record.procedure).toHaveLength(2);
    expect(record.formulas).toHaveLength(1);
    expect(record.calculations?.[0].result).toBe("14.7 mA");
    expect(record.result).toHaveLength(1);
    expect(record.precautions).toHaveLength(1);
    expect(record.viva).toHaveLength(1);
    expect(record.sources[0].url).toBe("https://example.invalid/datasheet.pdf");
  });

  it("builds an observation table with the student's own columns and units", () => {
    const record = buildRecord(full, { now: NOW });
    const table = record.observations[0];

    expect(record.observations).toHaveLength(1);
    expect(table.columns).toHaveLength(2);
    expect(table.columns[0]).toEqual({ key: "c1", label: "Applied voltage", unit: "V" });
    expect(table.columns[1]).toEqual({ key: "c2", label: "Reverse current", unit: "mA" });
    expect(table.rows).toBe(6);
    // The table is a shape, not data: nothing fills it.
    expect(table.guidance).toHaveLength(0);
  });

  it("never invents a worked example", () => {
    expect(buildRecord(full, { now: NOW }).example).toBeUndefined();
  });

  it("drops a section the student switched off", () => {
    const record = buildRecord(
      { ...full, enabled: { ...full.enabled, theory: false, viva: false } },
      { now: NOW },
    );

    expect(record.theory).toHaveLength(0);
    expect(record.viva).toHaveLength(0);
    // Switching one section off must not disturb the others.
    expect(record.procedure).toHaveLength(2);
  });

  it("omits an observation table when the section is off", () => {
    const record = buildRecord(
      { ...full, enabled: { ...full.enabled, observations: false } },
      { now: NOW },
    );

    expect(record.observations).toHaveLength(0);
  });

  it("keeps the attached image only while the section is on", () => {
    const withMedia = { ...full, mediaName: "setup.png", mediaSrc: "data:image/png;base64,AAAA" };

    expect(buildRecord(withMedia, { now: NOW }).media?.[0].name).toBe("setup.png");
    expect(
      buildRecord(
        { ...withMedia, enabled: { ...withMedia.enabled, media: false } },
        { now: NOW },
      ).media,
    ).toHaveLength(0);
  });

  it("states that the record is unverified in its own content notes", () => {
    const record = buildRecord(full, { now: NOW });
    expect(record.contentNotes.length).toBeGreaterThan(0);
    expect(record.contentNotes.join(" ").toLowerCase()).toContain("not been reviewed");
  });

  it("mints ids that do not collide within one session", () => {
    const first = newRecordId(NOW, 0);
    const second = newRecordId(NOW, 1);
    expect(first).not.toBe(second);
  });

  it("gives separately created records unique ids even at the same timestamp", () => {
    const first = buildRecord(validDraft({ title: "First experiment" }), { now: NOW });
    const second = buildRecord(validDraft({ title: "Second experiment" }), { now: NOW });
    expect(first.id).not.toBe(second.id);
  });
});

describe("editing a saved record", () => {
  const original = buildRecord(validDraft(), { now: NOW });
  const later = "2026-03-15T10:00:00.000Z";

  it("keeps the identity and the creation time, and moves the edit time", () => {
    const draft = { ...recordToDraft(original), title: "Zener diode regulation" };
    const edited = buildRecord(draft, { now: later, existing: original });

    expect(edited.id).toBe(original.id);
    expect(edited.slug).toBe(original.slug);
    expect(edited.createdAt).toBe(NOW);
    expect(edited.updatedAt).toBe(later);
    expect(edited.title).toBe("Zener diode regulation");
  });

  it("preserves an explicit verification when the record is edited", () => {
    const verified = { ...original, review: "verified" as const, verifiedAt: NOW };
    const edited = buildRecord(recordToDraft(verified), { now: later, existing: verified });

    expect(edited.review).toBe("verified");
    expect(edited.verifiedAt).toBe(NOW);
  });

  it("round-trips a record through the form without losing a section", () => {
    const full = buildRecord(
      validDraft({
        apparatus: "Zener diode — 1N4733A",
        connections: "Supply -> R1",
        components: "Zener | Regulates | Anode, cathode",
        formulas: "Vz = Vin - I·R — the drop",
        calculations: "Iz = Vin / R | 12 / 470 | 25.5 mA",
        observationColumns: "Voltage | V",
        viva: "Why? | Because.",
        sources: "Datasheet | https://example.invalid",
        mediaName: "diagram.png",
        mediaSrc: "data:image/png;base64,AAAA",
        circuitTemplate: "zener-regulator",
      }),
      { now: NOW },
    );

    const round = buildRecord(recordToDraft(full), { now: later, existing: full });

    expect(round.apparatus).toEqual(full.apparatus);
    expect(round.setup.connections).toEqual(full.setup.connections);
    expect(round.components).toEqual(full.components);
    expect(round.formulas[0].expression).toBe(full.formulas[0].expression);
    expect(round.calculations).toEqual(full.calculations);
    expect(round.observations[0].columns).toEqual(full.observations[0].columns);
    expect(round.observations[0].rows).toBe(full.observations[0].rows);
    expect(round.viva).toEqual(full.viva);
    expect(round.sources).toEqual(full.sources);
    expect(round.media).toEqual(full.media);
    expect(round.circuitTemplate).toBe("zener-regulator");
  });
});

describe("reading a record back from storage", () => {
  const record = buildRecord(
    validDraft({ apparatus: "Zener diode — 1N4733A", observationColumns: "Voltage | V" }),
    { now: NOW },
  );

  it("round-trips through JSON without changing the essentials", () => {
    const restored = parseRecord(JSON.parse(JSON.stringify(record)));

    expect(restored).toBeDefined();
    expect(restored?.id).toBe(record.id);
    expect(restored?.title).toBe(record.title);
    expect(restored?.aim).toBe(record.aim);
    expect(restored?.objectives).toEqual(record.objectives);
    expect(restored?.apparatus).toEqual(record.apparatus);
    expect(restored?.observations[0].columns).toEqual(record.observations[0].columns);
    expect(restored?.origin).toBe("manual");
    expect(restored?.review).toBe("unverified");
  });

  it("keeps only a known circuit template when loading student storage", () => {
    const known = parseRecord({
      ...JSON.parse(JSON.stringify(record)),
      circuitTemplate: "zener-regulator",
    });
    const unknown = parseRecord({
      ...JSON.parse(JSON.stringify(record)),
      circuitTemplate: "invented-topology",
    });

    expect(known?.circuitTemplate).toBe("zener-regulator");
    expect(unknown?.circuitTemplate).toBeUndefined();
  });

  it("restores verification only when the explicit verification marker is present", () => {
    const verified = parseRecord({
      ...JSON.parse(JSON.stringify(record)),
      review: "verified",
      verifiedAt: NOW,
    });

    expect(verified?.review).toBe("verified");
    expect(verified?.verifiedAt).toBe(NOW);
  });

  it("drops anything that is not a usable record", () => {
    expect(parseRecord(null)).toBeNull();
    expect(parseRecord("not a record")).toBeNull();
    expect(parseRecord({ title: "No id" })).toBeNull();
    expect(parseRecord({ id: "student:x", title: "No summary", category: "electronics" })).toBeNull();
    expect(parseRecord({ id: "student:x", title: "Bad category", summary: "s", category: "chef" })).toBeNull();
  });

  it("repairs a partially written record instead of failing", () => {
    const restored = parseRecord({
      id: "student:partial",
      title: "Half-written",
      summary: "Saved while the tab was closing.",
      category: "electrical",
    });

    expect(restored).toBeDefined();
    expect(restored?.slug).toBe("student-partial");
    expect(restored?.objectives).toEqual([]);
    expect(restored?.procedure).toEqual([]);
    expect(restored?.observations).toEqual([]);
    expect(restored?.review).toBe("unverified");
  });
});

describe("shared access", () => {
  const mine = buildRecord(
    validDraft({
      title: "Photodiode responsivity",
      summary: "Measure how a photodiode's reverse current follows illumination.",
      keywords: "photodiode, illumination",
      category: "electronics",
    }),
    { now: NOW },
  );

  it("adds student records after the curated ones", () => {
    const all = allRecords([mine]);
    expect(all).toHaveLength(EXPERIMENTS.length + 1);
    expect(all[0].origin).toBe("curated");
    expect(all[all.length - 1].id).toBe(mine.id);
  });

  it("searches both sources with the same rules", () => {
    expect(searchRecords("photodiode", "all", [mine]).map((entry) => entry.id)).toEqual([mine.id]);
    // A curated experiment is still found when student records are present.
    expect(searchRecords("zener", "all", [mine]).length).toBeGreaterThan(0);
    // A keyword from the student record is searchable, exactly like a curated one.
    expect(searchRecords("illumination", "all", [mine]).map((entry) => entry.id)).toEqual([mine.id]);
  });

  it("respects the category filter across both sources", () => {
    const electrical = searchRecords("", "electrical", [mine]);
    expect(electrical.every((entry) => entry.category === "electrical")).toBe(true);
    expect(electrical.map((entry) => entry.id)).not.toContain(mine.id);
  });

  it("finds a student record by slug and by id", () => {
    expect(findRecordBySlug(mine.slug, [mine])?.id).toBe(mine.id);
    expect(findRecordById(mine.id, [mine])?.id).toBe(mine.id);
    expect(findRecordBySlug("no-such-slug", [mine])).toBeUndefined();
  });

  it("resolves student and curated records by slug, id, or URL-encoded id", () => {
    expect(findRecordBySlugOrId(mine.slug, [mine])?.id).toBe(mine.id);
    expect(findRecordBySlugOrId(mine.id, [mine])?.id).toBe(mine.id);
    expect(findRecordBySlugOrId(encodeURIComponent(mine.id), [mine])?.id).toBe(mine.id);
    expect(findRecordBySlugOrId("pn-junction-diode", [mine])?.origin).toBe("curated");
    expect(findRecordBySlugOrId("no-such-slug", [mine])).toBeUndefined();
  });

  it("never marks imported or manual records as verified when parsing storage", () => {
    const tamperedImported = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      origin: "imported",
      review: "verified",
    });
    const tamperedManual = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      origin: "manual",
      review: "verified",
    });

    expect(tamperedImported?.review).toBe("unverified");
    expect(tamperedManual?.review).toBe("unverified");
  });

  it("does not trust curated origin or verified status from student storage", () => {
    const tampered = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      origin: "curated",
      review: "verified",
    });

    expect(tampered?.origin).toBe("manual");
    expect(tampered?.review).toBe("unverified");
  });

  it("does not restore a verification marker from a curated student record", () => {
    const tampered = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      origin: "curated",
      review: "verified",
      verifiedAt: NOW,
    });

    expect(tampered?.origin).toBe("manual");
    expect(tampered?.review).toBe("unverified");
    expect(tampered?.verifiedAt).toBeUndefined();
  });

  it("repairs a student slug that collides with a curated route", () => {
    const tampered = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      slug: "pn-junction-diode",
      sources: [{ title: "Student notes", url: "https://example.invalid/notes" }],
    });

    expect(tampered?.slug).toBe(studentSlug(mine.id));
    expect(tampered?.slug).not.toBe("pn-junction-diode");
    expect(tampered?.sources).toEqual([
      { title: "Student notes", url: "https://example.invalid/notes" },
    ]);
  });

  it("repairs a malformed stored slug without losing the record", () => {
    const tampered = parseRecord({
      ...JSON.parse(JSON.stringify(mine)),
      slug: "student/../../pn-junction-diode",
    });

    expect(tampered?.slug).toBe(studentSlug(mine.id));
    expect(tampered?.title).toBe(mine.title);
    expect(tampered?.sources).toEqual(mine.sources);
  });

  it("preserves imported source URLs and marks imported records unverified", () => {
    const imported = buildRecord(
      validDraft({
        title: "Bridge Rectifier",
        summary: "Study full-wave bridge rectification and ripple under capacitive filtering.",
        sources:
          "All About Circuits | https://www.allaboutcircuits.com/textbook/semiconductors/chpt-3/rectifier-circuits/\nElectronics Tutorials | https://www.electronics-tutorials.ws/diode/diode_6.html",
      }),
      { now: NOW, origin: "imported" },
    );

    expect(imported.origin).toBe("imported");
    expect(imported.review).toBe("unverified");
    expect(imported.sources).toHaveLength(2);
    expect(imported.sources[0]?.url).toBe(
      "https://www.allaboutcircuits.com/textbook/semiconductors/chpt-3/rectifier-circuits/",
    );
    expect(imported.contentNotes.join(" ").toLowerCase()).toContain("not been reviewed");
  });

  it("recovers a missing template from an older imported record on load", () => {
    const restored = parseRecord({
      id: "student:old-r2r",
      slug: "student-old-r2r",
      title: "R–2R Ladder DAC",
      summary: "Convert a digital word into an analog voltage.",
      category: "electronics",
      origin: "imported",
      review: "verified",
      verifiedAt: NOW,
      components: [
        { name: "R–2R ladder", role: "binary weighted network", terminals: "D3 D2 D1 D0" },
        { name: "Operational amplifier", role: "summing amplifier", terminals: "inverting input, output" },
      ],
      setup: { intro: "", connections: [{ from: "ladder", to: "op-amp summing node" }], checks: [] },
      theory: [{ heading: "Theory", paragraphs: ["The R–2R ladder DAC uses an op-amp summing node."] }],
      sources: [{ title: "Reference", url: "https://example.com/r2r" }],
    });

    expect(restored?.circuitTemplate).toBe("r2r-ladder-dac");
    expect(restored?.review).toBe("verified");
    expect(restored?.sources[0]?.url).toBe("https://example.com/r2r");
  });

  it("builds a summary list that includes the student record", () => {
    const summaries = allSummaries([mine]);
    expect(summaries).toHaveLength(EXPERIMENTS.length + 1);
    expect(summaries.map((entry) => entry.slug)).toContain(mine.slug);
  });

  it("orders saved records newest edit first", () => {
    const older = buildRecord(validDraft({ title: "Older experiment" }), { now: "2026-01-01T00:00:00.000Z" });
    const newer = buildRecord(validDraft({ title: "Newer experiment" }), { now: "2026-02-01T00:00:00.000Z" });

    expect(savedRecords([older, newer]).map((record) => record.title)).toEqual([
      "Newer experiment",
      "Older experiment",
    ]);
  });
});
