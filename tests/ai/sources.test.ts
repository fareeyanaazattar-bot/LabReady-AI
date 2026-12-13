import { describe, expect, it } from "../support/harness";

import {
  MAX_SOURCES,
  NO_LIVE_RESEARCH_NOTE,
  hasWebEvidence,
  normaliseSources,
  sourceHost,
  validateSourceUrl,
} from "@/lib/ai/sources";

/**
 * Citation validation.
 *
 * The failure this file guards against is a model producing a plausible URL that
 * is not a web page, or one that runs script. Nothing here can confirm a page
 * exists; what it can do is refuse anything that is not a plain http(s) address.
 */

describe("validateSourceUrl", () => {
  it("accepts an https URL", () => {
    const result = validateSourceUrl("https://www.example.edu/diode.pdf");
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.url.hostname).toBe("www.example.edu");
  });

  it("accepts an http URL", () => {
    expect(validateSourceUrl("http://example.com/a").ok).toBe(true);
  });

  it("rejects an empty string", () => {
    const result = validateSourceUrl("   ");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("empty");
  });

  it("rejects something that is not a URL", () => {
    const result = validateSourceUrl("a diode datasheet");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("not-a-url");
  });

  it.each([
    ["javascript:alert(1)"],
    ["data:text/html;base64,PHNjcmlwdD4="],
    ["file:///C:/Windows/System32/drivers/etc/hosts"],
    ["vbscript:msgbox(1)"],
  ])("refuses the %s scheme", (url) => {
    const result = validateSourceUrl(url);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("unsafe-protocol");
  });

  it("refuses localhost, which is not a public reference", () => {
    const result = validateSourceUrl("http://localhost:3000/secret");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("local-host");
  });

  it("refuses a bare hostname with no dot", () => {
    const result = validateSourceUrl("http://intranet/page");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("local-host");
  });

  it("refuses an over-long URL", () => {
    const result = validateSourceUrl(`https://example.com/${"a".repeat(3000)}`);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("too-long");
  });
});

describe("normaliseSources", () => {
  it("keeps a title and the host", () => {
    const sources = normaliseSources([{ url: "https://www.allaboutcircuits.com/x", title: "Diodes" }]);

    expect(sources).toHaveLength(1);
    expect(sources[0].title).toBe("Diodes");
    expect(sources[0].host).toBe("allaboutcircuits.com");
  });

  it("uses the host as the title when none was given, rather than inventing one", () => {
    const sources = normaliseSources([{ url: "https://www.ti.com/lit/ds" }]);
    expect(sources[0].title).toBe("ti.com");
  });

  it("drops unsafe entries and keeps the safe ones", () => {
    const sources = normaliseSources([
      { url: "javascript:alert(1)", title: "Fake" },
      { url: "https://example.edu/real", title: "Real" },
    ]);

    expect(sources).toHaveLength(1);
    expect(sources[0].title).toBe("Real");
  });

  it("deduplicates the same page written two ways", () => {
    const sources = normaliseSources([
      { url: "https://example.com/page", title: "One" },
      { url: "https://example.com/page/", title: "Two" },
      { url: "https://example.com/page", title: "Three" },
    ]);

    expect(sources).toHaveLength(1);
    expect(sources[0].title).toBe("One");
  });

  it("keeps different pages on the same host", () => {
    const sources = normaliseSources([
      { url: "https://example.com/a" },
      { url: "https://example.com/b" },
    ]);

    expect(sources).toHaveLength(2);
  });

  it("caps the list", () => {
    const many = Array.from({ length: MAX_SOURCES + 5 }, (_, index) => ({
      url: `https://example.com/p${index}`,
    }));

    expect(normaliseSources(many)).toHaveLength(MAX_SOURCES);
  });

  it("returns nothing for an empty list", () => {
    expect(normaliseSources([])).toHaveLength(0);
  });

  it("ignores non-string urls", () => {
    expect(normaliseSources([{ url: 42 }, { url: null }])).toHaveLength(0);
  });

  it("truncates an absurdly long title", () => {
    const sources = normaliseSources([{ url: "https://example.com", title: "x".repeat(500) }]);
    expect(sources[0].title.length).toBe(200);
  });
});

describe("sourceHost", () => {
  it("drops the www prefix", () => {
    expect(sourceHost(new URL("https://www.example.com/a"))).toBe("example.com");
  });

  it("lowercases the host", () => {
    expect(sourceHost(new URL("https://Example.COM/a"))).toBe("example.com");
  });
});

describe("hasWebEvidence", () => {
  it("is false with no sources, so no answer can claim research", () => {
    expect(hasWebEvidence([])).toBe(false);
  });

  it("is true once a source survives validation", () => {
    expect(hasWebEvidence(normaliseSources([{ url: "https://example.com" }]))).toBe(true);
  });
});

describe("the no-research note", () => {
  it("says plainly that nothing was researched", () => {
    expect(NO_LIVE_RESEARCH_NOTE).toContain("not researched on the internet");
  });
});
