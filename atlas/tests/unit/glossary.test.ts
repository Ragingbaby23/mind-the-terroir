import { describe, expect, it } from "vitest";
import { GLOSSARY, getGlossaryEntry } from "@/data/glossary";
import glossaryRaw from "@/data/glossary.json";
import { GlossaryEntrySchema, parseGlossary } from "@/domain/schemas";

describe("M5.3 · Bilingual Coffee Science Glossary", () => {
  it("validates at least 12 entries via Zod with unique slugs", () => {
    const parsed = parseGlossary(glossaryRaw);
    expect(parsed.length).toBeGreaterThanOrEqual(12);
    expect(GLOSSARY).toHaveLength(parsed.length);

    const ids = parsed.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("enforces non-empty EN/ID terms, shortDefs, and labNotes on every entry", () => {
    for (const entry of GLOSSARY) {
      expect(entry.term.en.trim().length).toBeGreaterThan(0);
      expect(entry.term.id.trim().length).toBeGreaterThan(0);
      expect(entry.shortDef.en.trim().length).toBeGreaterThan(0);
      expect(entry.shortDef.id.trim().length).toBeGreaterThan(0);
      expect(entry.labNote.en.trim().length).toBeGreaterThan(0);
      expect(entry.labNote.id.trim().length).toBeGreaterThan(0);
    }
  });

  it("includes required core coffee science terms and resolves via getGlossaryEntry", () => {
    const requiredIds = [
      "mucilage",
      "brix",
      "anoxic",
      "anaerobic",
      "carbonic-maceration",
      "dark-room",
      "mosto",
      "co-fermentation",
      "infused-coffee",
      "water-activity",
      "esters",
      "latitude-elevation",
      "giling-basah",
      "thermal-shock",
    ];

    for (const id of requiredIds) {
      const entry = getGlossaryEntry(id);
      expect(entry, `Missing glossary entry: ${id}`).toBeDefined();
      expect(entry?.id).toBe(id);
    }

    expect(getGlossaryEntry("non-existent-term")).toBeUndefined();
  });

  it("maintains scientific rigor distinguishing anoxic vs anaerobic and co-fermentation vs infused-coffee", () => {
    const anoxic = getGlossaryEntry("anoxic");
    const coFerment = getGlossaryEntry("co-fermentation");
    const infused = getGlossaryEntry("infused-coffee");

    expect(anoxic?.shortDef.en.toLowerCase()).toContain("zero");
    expect(anoxic?.labNote.en.toLowerCase()).toContain("anaerobic");
    expect(coFerment?.labNote.en.toLowerCase()).toContain("infused");
    expect(infused?.labNote.en.toLowerCase()).toContain("co-fermentation");
  });

  it("rejects glossary entries with empty bilingual strings", () => {
    const invalid = {
      id: "bad-term",
      term: { en: "Valid", id: "   " },
      category: "biochemistry",
      shortDef: { en: "Valid", id: "Valid" },
      labNote: { en: "Valid", id: "Valid" },
    };

    expect(() => GlossaryEntrySchema.parse(invalid)).toThrow();
  });
});
