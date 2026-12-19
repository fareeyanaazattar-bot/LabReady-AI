import { describe, expect, it } from "../support/harness";

import {
  MAX_REFERENCES,
  characteristicQuery,
  commonsSearchUrl,
  diagramQueryAliases,
  diagramQueries,
  diagramQuery,
  mergeDiagramReferences,
  parseCommonsPayload,
  scoreReference,
} from "../../lib/circuits/diagram-search";

/**
 * The relevance filter in front of the external search.
 *
 * The provider is real, so these tests use recorded response *shapes* rather
 * than live traffic: what matters here is that a photograph, a PDF, a
 * foreign-language file and a different circuit are all rejected or demoted, and
 * that every surviving result carries the attribution a student needs to cite
 * it.
 *
 * The query shaping is tested too, because it was chosen by measurement: a
 * every circuit-reference search needs a schematic query, and a compound title
 * needs its head noun.
 */

function page(overrides: {
  title: string;
  mime?: string;
  description?: string;
  license?: string;
  artist?: string;
  thumb?: string;
}) {
  return {
    title: `File:${overrides.title}`,
    imageinfo: [
      {
        mime: overrides.mime ?? "image/png",
        width: 640,
        height: 400,
        thumburl: overrides.thumb ?? `https://upload.wikimedia.org/${encodeURIComponent(overrides.title)}`,
        url: `https://upload.wikimedia.org/${encodeURIComponent(overrides.title)}`,
        descriptionurl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(overrides.title)}`,
        extmetadata: {
          ImageDescription: { value: overrides.description ?? "" },
          LicenseShortName: { value: overrides.license ?? "CC BY-SA 4.0" },
          Artist: { value: overrides.artist ?? "<a href='/wiki/User:X'>A. Student</a>" },
        },
      },
    ],
  };
}

describe("diagram query shaping", () => {
  it("asks for a circuit even when the experiment title contains characteristics", () => {
    expect(diagramQuery("PN Junction Diode Characteristics")).toBe(
      "PN Junction Diode circuit",
    );
    expect(diagramQuery("Zener Diode Characteristics")).toBe("Zener Diode circuit");
  });

  it("asks for a circuit when the experiment is a configuration", () => {
    expect(diagramQuery("RC Transient Response")).toBe("RC Transient Response circuit");
  });

  it("takes the head noun of a compound title and singularises it", () => {
    // Measured: the whole conjunction returned a valley-fill circuit; the head
    // noun returns the Graetz bridge and the centre-tap rectifier.
    expect(diagramQuery("Half-Wave and Full-Wave Rectifiers")).toBe(
      "Full-Wave Rectifier circuit",
    );
    expect(diagramQuery("Op-Amp Amplifiers")).toBe("Op-Amp Amplifier circuit");
  });

  it("keeps a configuration in the query when one is given", () => {
    expect(diagramQuery("Rectifiers", "Half-wave rectifier")).toContain("Half-wave rectifier");
  });

  it("builds a characteristic fallback for a name with no schematic", () => {
    expect(characteristicQuery("PN Junction Diode")).toBe("PN Junction Diode characteristic");
    expect(characteristicQuery("Zener Diode Characteristics")).toBe("Zener Diode characteristic");
  });

  it("escalates through the clauses of a compound title", () => {
    const queries = diagramQueries("Zener Diode Characteristics and Voltage Regulation");
    expect(queries[0]).toBe("Voltage Regulation circuit");
    expect(queries[1]).toBe("Zener Diode circuit");
    expect(queries.length).toBe(8);
  });

  it("does not repeat a query when the clauses agree", () => {
    const queries = diagramQueries("RC Transient Response");
    expect(new Set(queries).size).toBe(queries.length);
    expect(queries.length).toBeLessThanOrEqual(3);
  });

  it("expands Zener voltage regulation into reusable technical aliases", () => {
    expect(diagramQueryAliases("Zener Diode Characteristics and Voltage Regulation")).toEqual([
      "Zener diode voltage regulator circuit diagram",
      "Zener diode regulated DC power supply schematic",
      "Zener diode shunt voltage regulator circuit",
      "Zener diode reverse bias voltage regulation circuit",
      "Zener diode series resistor load circuit",
      "Zener diode voltage stabilizer circuit schematic",
    ]);
  });

  it("provides aliases for other supported experiment names", () => {
    expect(diagramQueryAliases("Op-Amp Inverting Amplifier")).toContain("op-amp inverting configuration circuit");
    expect(diagramQueryAliases("Half-Wave Rectifier")).toContain("single diode half-wave rectifier circuit");
    expect(diagramQueryAliases("PN Junction Diode Characteristics")).toContain("PN diode forward and reverse bias test circuit");
  });


  it("calls the documented MediaWiki endpoint, never a search-results page", () => {
    const url = new URL(commonsSearchUrl("half wave rectifier circuit"));
    expect(url.host).toBe("commons.wikimedia.org");
    expect(url.pathname).toBe("/w/api.php");
    expect(url.searchParams.get("action")).toBe("query");
    expect(url.searchParams.get("generator")).toBe("search");
    // Namespace 6 is the File namespace: images, not articles.
    expect(url.searchParams.get("gsrnamespace")).toBe("6");
    expect(url.searchParams.get("gsrsearch")).toBe("half wave rectifier circuit");
  });
});

describe("relevance scoring", () => {
  it("rewards a title that names the experiment", () => {
    const strong = scoreReference(
      { title: "Half-wave rectifier circuit.png", description: "" },
      "Half Wave Rectifier circuit",
    );
    const weak = scoreReference(
      { title: "Valley-fill circuit schematic 1.png", description: "half wave rectifier" },
      "Half Wave Rectifier circuit",
    );
    expect(strong).toBeGreaterThan(weak);
  });

  it("rejects a result whose title says nothing about the query", () => {
    expect(
      scoreReference({ title: "Tunnel diode IV curve.svg", description: "" }, "Half Wave Rectifier circuit"),
    ).toBe(0);
  });

  it("rejects apparatus photographs even when the title hides that fact", () => {
    expect(
      scoreReference(
        { title: "The image is a PN junction diode.jpg", description: "PN junction diode characteristics apparatus" },
        "PN Junction Diode characteristic",
      ),
    ).toBe(0);
  });

  it("rejects a breakdown topology from an ordinary PN characteristic search", () => {
    expect(
      scoreReference(
        { title: "PN Junction Breakdown Characteristics.svg", description: "Zener diode breakdown curve" },
        "PN Junction Diode characteristic",
      ),
    ).toBe(0);
  });

  it("will not let a description alone qualify a file", () => {
    // The defect this rule exists for: a valley-fill circuit whose description
    // mentioned "half-wave rectifier" outranked the rectifier itself.
    expect(
      scoreReference(
        { title: "Valley-fill circuit schematic 1.png", description: "used after a half wave rectifier" },
        "Half Wave Rectifier circuit",
      ),
    ).toBe(0);
  });

  it("demotes a different topology that the query did not ask for", () => {
    const right = scoreReference(
      { title: "Half-wave rectifier circuit.png", description: "" },
      "Half Wave Rectifier circuit",
    );
    const wrong = scoreReference(
      { title: "3 phase half wave rectifier circuit.png", description: "" },
      "Half Wave Rectifier circuit",
    );
    expect(wrong).toBeLessThan(right);
  });

  it("does not let a file extension answer the query", () => {
    // "png" used to satisfy the term "pn", which put a Russian bridge circuit
    // first for "PN junction diode".
    expect(
      scoreReference({ title: "Транслинейный контур в мосте.png", description: "" }, "PN Junction Diode circuit"),
    ).toBe(0);
  });

  it("rejects characteristic curves, graphs and waveforms from circuit results", () => {
    for (const title of [
      "PN junction diode characteristic curve.svg",
      "Half-wave rectifier graph.png",
      "Astable multivibrator waveform.svg",
    ]) {
      expect(scoreReference({ title, description: "" }, "PN Junction Diode circuit")).toBe(0);
    }
  });

  it("requires the requested topology anchor for Zener searches", () => {
    expect(
      scoreReference(
        { title: "Diode voltage regulator circuit.svg", description: "series diode and load" },
        "Zener diode shunt voltage regulator circuit",
      ),
    ).toBe(0);
  });

  it("ranks regulator terminology above a generic Zener circuit", () => {
    const regulator = scoreReference(
      { title: "Simple zener regulator.svg", description: "Voltage regulator using a Zener diode" },
      "Zener diode regulated DC power supply schematic",
    );
    const generic = scoreReference(
      { title: "Equivalent circuit for Zener diode.png", description: "Equivalent circuit for a Zener diode" },
      "Zener diode regulated DC power supply schematic",
    );
    expect(regulator).toBeGreaterThan(generic);
  });
});

describe("parsing the provider's response", () => {
  it("keeps a real diagram and strips markup from its attribution", () => {
    const payload = {
      query: {
        pages: [
          page({
            title: "Half-wave rectifier circuit.png",
            description: "<p>A diode and a load.</p>",
            license: "CC BY-SA 4.0",
            artist: "<a href='/x'>A. Student</a>",
          }),
        ],
      },
    };

    const results = parseCommonsPayload(payload, "Half Wave Rectifier circuit");
    expect(results).toHaveLength(1);
    expect(results[0].title).toBe("Half-wave rectifier circuit.png");
    expect(results[0].description).toBe("A diode and a load.");
    expect(results[0].author).toBe("A. Student");
    expect(results[0].license).toBe("CC BY-SA 4.0");
    expect(results[0].sourceUrl).toContain("commons.wikimedia.org/wiki/File:");
    expect(results[0].sourceLabel).toBe("Wikimedia Commons");
  });

  it("drops a PDF, a photograph of apparatus and a symbol", () => {
    const payload = {
      query: {
        pages: [
          page({ title: "Half-wave rectifier circuit.pdf", mime: "application/pdf" }),
          page({ title: "Half wave rectifier apparatus photo.png" }),
          page({ title: "Half wave rectifier symbol.svg" }),
          page({ title: "Half-wave rectifier circuit.png" }),
        ],
      },
    };

    const results = parseCommonsPayload(payload, "Half Wave Rectifier circuit");
    expect(results.map((result) => result.title)).toEqual(["Half-wave rectifier circuit.png"]);
  });

  it("drops a result with no source page, because it could not be cited", () => {
    const payload = {
      query: {
        pages: [
          {
            title: "File:Half-wave rectifier circuit.png",
            imageinfo: [
              {
                mime: "image/png",
                thumburl: "https://upload.wikimedia.org/x.png",
                // no descriptionurl
              },
            ],
          },
        ],
      },
    };
    expect(parseCommonsPayload(payload, "Half Wave Rectifier circuit")).toHaveLength(0);
  });

  it("returns an empty list rather than throwing on a malformed payload", () => {
    expect(parseCommonsPayload(null, "anything circuit")).toEqual([]);
    expect(parseCommonsPayload({ query: {} }, "anything circuit")).toEqual([]);
    expect(parseCommonsPayload({ query: { pages: "nope" } }, "anything circuit")).toEqual([]);
  });

  it("caps the list and orders it by score", () => {
    const pages = Array.from({ length: MAX_REFERENCES + 6 }, (_, index) =>
      page({ title: `Half-wave rectifier circuit ${index}.png` }),
    );
    const results = parseCommonsPayload({ query: { pages } }, "Half Wave Rectifier circuit");
    expect(results.length).toBeLessThanOrEqual(MAX_REFERENCES);
    for (let index = 1; index < results.length; index += 1) {
      expect(results[index - 1].score).toBeGreaterThanOrEqual(results[index].score);
    }
  });

  it("states when the source gives no author rather than inventing one", () => {
    const payload = {
      query: {
        pages: [
          {
            title: "File:Half-wave rectifier circuit.png",
            imageinfo: [
              {
                mime: "image/png",
                thumburl: "https://upload.wikimedia.org/x.png",
                descriptionurl: "https://commons.wikimedia.org/wiki/File:x",
                extmetadata: {},
              },
            ],
          },
        ],
      },
    };
    const results = parseCommonsPayload(payload, "Half Wave Rectifier circuit");
    expect(results[0].author).toBe("Not stated at source");
    expect(results[0].license).toBe("See source page");
  });

  it("merges progressive batches and removes duplicate source images", () => {
    const first = {
      id: "first",
      title: "Zener regulator.svg",
      description: "",
      imageUrl: "https://upload.wikimedia.org/zener.svg",
      sourceUrl: "https://commons.wikimedia.org/wiki/File:Zener_regulator.svg",
      sourceLabel: "Wikimedia Commons" as const,
      license: "CC BY-SA",
      author: "Author",
      width: 640,
      height: 400,
      score: 8,
    };
    const duplicate = { ...first, id: "duplicate", score: 5 };
    const other = { ...first, id: "other", title: "Shunt regulator.svg", sourceUrl: "https://commons.wikimedia.org/wiki/File:Shunt_regulator.svg", score: 6 };
    const results = mergeDiagramReferences([[first], [duplicate, other]]);
    expect(results).toHaveLength(2);
    expect(results[0].id).toBe("first");
    expect(results[1].id).toBe("other");
  });
});
