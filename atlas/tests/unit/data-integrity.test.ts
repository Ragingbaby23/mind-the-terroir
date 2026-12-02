import { describe, expect, it } from "vitest";
import processesRaw from "@/data/processes.json";
import terroirsRaw from "@/data/terroirs.json";
import { parseProcessCatalog, parseTerroirCatalog } from "@/domain/schemas";
import type { MacroRegion } from "@/domain/types";

const EXPECTED_MACRO_REGIONS: MacroRegion[] = [
  "africa",
  "north-central-caribbean",
  "south-america",
  "asia-pacific",
  "middle-east",
];

const REQUIRED_COUNTRY_CODES = [
  "US",
  "ID",
  "ET",
  "KE",
  "UG",
  "TZ",
  "RW",
  "BI",
  "CD",
  "MW",
  "JM",
  "MX",
  "GT",
  "HN",
  "SV",
  "NI",
  "CR",
  "PA",
  "CO",
  "BR",
  "EC",
  "PE",
  "BO",
  "TW",
  "CN",
  "TH",
  "VN",
  "IN",
  "TL",
  "PG",
  "AU",
  "YE",
];

const EXISTING_SEED_TERROIR_IDS = [
  "id-aceh-gayo",
  "us-california-santa-barbara",
  "et-yirgacheffe",
  "co-quindio-cauca",
  "ye-haraz-bani-mattar",
];

describe("T7 · Global Terroir Dataset & Bidirectional Referential Integrity", () => {
  it("validates processes.json and terroirs.json against Zod schemas with unique IDs", () => {
    const processes = parseProcessCatalog(processesRaw);
    const terroirs = parseTerroirCatalog(terroirsRaw);

    const processIds = processes.map((p) => p.id);
    const terroirIds = terroirs.map((t) => t.id);

    expect(new Set(processIds).size).toBe(processes.length);
    expect(new Set(terroirIds).size).toBe(terroirs.length);
  });

  it("covers >= 28 unique ISO-3166 countries and >= 45 micro-terroirs across all 5 MacroRegions", () => {
    const terroirs = parseTerroirCatalog(terroirsRaw);

    expect(terroirs.length).toBeGreaterThanOrEqual(45);

    const countryCodes = new Set(terroirs.map((t) => t.countryCode));
    expect(countryCodes.size).toBeGreaterThanOrEqual(28);
    expect(countryCodes.has("US")).toBe(true);
    expect(countryCodes.has("ID")).toBe(true);
    for (const code of REQUIRED_COUNTRY_CODES) {
      expect(countryCodes.has(code)).toBe(true);
    }

    const macroRegions = new Set(terroirs.map((t) => t.macroRegion));
    for (const region of EXPECTED_MACRO_REGIONS) {
      expect(macroRegions.has(region)).toBe(true);
    }

    const terroirIds = new Set(terroirs.map((t) => t.id));
    for (const seedId of EXISTING_SEED_TERROIR_IDS) {
      expect(terroirIds.has(seedId)).toBe(true);
    }
  });

  it("includes >= 15 tier-1-deep terroirs, each with non-empty EN/ID labMicrobiotaNote and full bilingual parity", () => {
    const terroirs = parseTerroirCatalog(terroirsRaw);
    const tier1 = terroirs.filter((t) => t.editorialTier === "tier-1-deep");

    expect(tier1.length).toBeGreaterThanOrEqual(15);

    for (const t of tier1) {
      expect(t.labMicrobiotaNote).toBeDefined();
      expect(t.labMicrobiotaNote?.en.trim().length).toBeGreaterThan(20);
      expect(t.labMicrobiotaNote?.id.trim().length).toBeGreaterThan(20);
    }

    for (const t of terroirs) {
      expect(t.countryName.en.trim().length).toBeGreaterThan(0);
      expect(t.countryName.id.trim().length).toBeGreaterThan(0);
      expect(t.regionName.en.trim().length).toBeGreaterThan(0);
      expect(t.regionName.id.trim().length).toBeGreaterThan(0);
      expect(t.latitudeElevationNote.en.trim().length).toBeGreaterThan(0);
      expect(t.latitudeElevationNote.id.trim().length).toBeGreaterThan(0);
      expect(t.soilGeology.en.trim().length).toBeGreaterThan(0);
      expect(t.soilGeology.id.trim().length).toBeGreaterThan(0);
      expect(t.microclimate.en.trim().length).toBeGreaterThan(0);
      expect(t.microclimate.id.trim().length).toBeGreaterThan(0);
      expect(t.explorerSummary.en.trim().length).toBeGreaterThan(0);
      expect(t.explorerSummary.id.trim().length).toBeGreaterThan(0);
    }
  });

  it("enforces 100% bidirectional referential integrity between processes.json and terroirs.json", () => {
    const processes = parseProcessCatalog(processesRaw);
    const terroirs = parseTerroirCatalog(terroirsRaw);

    const validProcessIds = new Set(processes.map((p) => p.id));
    const validTerroirIds = new Set(terroirs.map((t) => t.id));

    for (const terroir of terroirs) {
      expect(terroir.signatureProcessIds.length).toBeGreaterThan(0);
      for (const procId of terroir.signatureProcessIds) {
        expect(validProcessIds.has(procId)).toBe(true);
      }
    }

    for (const proc of processes) {
      expect(proc.notableTerroirIds.length).toBeGreaterThan(0);
      for (const terroirId of proc.notableTerroirIds) {
        expect(validTerroirIds.has(terroirId)).toBe(true);
      }
    }
  });

  it("accurately classifies subtropical-edge and tropical latitude bands", () => {
    const terroirs = parseTerroirCatalog(terroirsRaw);
    const byId = new Map(terroirs.map((t) => [t.id, t]));

    expect(byId.get("us-california-santa-barbara")?.latitudeBand).toBe(
      "subtropical-edge",
    );
    expect(byId.get("tw-alishan")?.latitudeBand).toBe("subtropical-edge");
    expect(byId.get("au-atherton-byron-bay")?.latitudeBand).toBe(
      "subtropical-edge",
    );
    expect(byId.get("us-hawaii-kona-kau")?.latitudeBand).toBe("tropical");
  });
});
