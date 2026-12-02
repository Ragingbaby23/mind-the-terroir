import { describe, expect, it } from "vitest";
import processesRaw from "@/data/processes.json";
import terroirsRaw from "@/data/terroirs.json";
import { parseProcessCatalog, parseTerroirCatalog } from "@/domain/schemas";
import type { ProcessFamily } from "@/domain/types";

const EXPECTED_FAMILIES: ProcessFamily[] = [
  "classic-regional",
  "atmosphere-light",
  "physical-stress",
  "microbiological",
  "substrate-flavor",
];

const EXPECTED_PROCESS_IDS = [
  // classic-regional (7)
  "fully-washed",
  "kenyan-double-washed",
  "natural",
  "honey-pulped-natural",
  "precision-semi-washed",
  "wet-hulled-giling-basah",
  "monsooned",
  // atmosphere-light (7)
  "anoxic-fermentation",
  "double-anoxic",
  "carbonic-maceration",
  "nitro-flushed",
  "dark-room-fermentation",
  "extended-oxidized",
  "hydro-honey",
  // physical-stress (3)
  "thermal-shock",
  "cryo-maceration",
  "osmotic-dehydration",
  // microbiological (3)
  "lactic-fermentation",
  "yeast-inoculated",
  "koji-fermentation",
  // substrate-flavor (3)
  "mosto-fermentation",
  "co-fermentation",
  "infused-coffee",
];

describe("T5 · Complete 22+ Process Catalog & Scientific Invariants", () => {
  it("validates >= 22 processes against Zod schema with all 5 ProcessFamily represented", () => {
    const processes = parseProcessCatalog(processesRaw);
    expect(processes.length).toBeGreaterThanOrEqual(22);

    const ids = processes.map((p) => p.id);
    expect(new Set(ids).size).toBe(processes.length);
    for (const expectedId of EXPECTED_PROCESS_IDS) {
      expect(ids).toContain(expectedId);
    }

    const families = new Set(processes.map((p) => p.family));
    for (const family of EXPECTED_FAMILIES) {
      expect(families.has(family)).toBe(true);
    }
  });

  it("ensures every process has 6 ordered stages with non-empty EN/ID text and valid notableTerroirIds", () => {
    const processes = parseProcessCatalog(processesRaw);
    const terroirs = parseTerroirCatalog(terroirsRaw);
    const validTerroirIds = new Set(terroirs.map((t) => t.id));

    for (const proc of processes) {
      expect(proc.stages).toHaveLength(6);
      expect(proc.stages.map((s) => s.index)).toEqual([0, 1, 2, 3, 4, 5]);
      expect(proc.stages.map((s) => s.key)).toEqual([
        "harvest",
        "pretreatment",
        "fermentation",
        "post-ferment",
        "drying",
        "hulling",
      ]);

      for (const stage of proc.stages) {
        expect(stage.title.en.trim().length).toBeGreaterThan(0);
        expect(stage.title.id.trim().length).toBeGreaterThan(0);
        expect(stage.explorerSummary.en.trim().length).toBeGreaterThan(0);
        expect(stage.explorerSummary.id.trim().length).toBeGreaterThan(0);
        expect(stage.labDetails.biochemicalNote.en.trim().length).toBeGreaterThan(0);
        expect(stage.labDetails.biochemicalNote.id.trim().length).toBeGreaterThan(0);
        expect(stage.labDetails.defectRisk.en.trim().length).toBeGreaterThan(0);
        expect(stage.labDetails.defectRisk.id.trim().length).toBeGreaterThan(0);
      }

      expect(proc.notableTerroirIds.length).toBeGreaterThan(0);
      for (const terroirId of proc.notableTerroirIds) {
        expect(validTerroirIds.has(terroirId)).toBe(true);
      }
    }
  });

  it("enforces non-empty scientificClarification on anoxic-fermentation, co-fermentation, and infused-coffee", () => {
    const processes = parseProcessCatalog(processesRaw);
    const byId = new Map(processes.map((p) => [p.id, p]));

    for (const keyId of [
      "anoxic-fermentation",
      "co-fermentation",
      "infused-coffee",
    ]) {
      const proc = byId.get(keyId);
      expect(proc).toBeDefined();
      expect(proc?.scientificClarification?.en.trim().length).toBeGreaterThan(20);
      expect(proc?.scientificClarification?.id.trim().length).toBeGreaterThan(20);
    }

    const coFerment = byId.get("co-fermentation");
    const infused = byId.get("infused-coffee");
    expect(coFerment?.stages[2].visual.adjunctType).toBe("co-ferment-botanical");
    expect(infused?.stages[2].visual.adjunctType).toBe("none");
    expect(
      infused?.stages[3].visual.adjunctType === "post-infusion" ||
        infused?.stages[4].visual.adjunctType === "post-infusion",
    ).toBe(true);
  });
});
