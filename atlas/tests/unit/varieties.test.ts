import { describe, expect, it } from "vitest";
import {
  COFFEE_SPECIES,
  TERROIRS,
  VARIETIES_ATLAS,
  VARIETY_CITATIONS,
  VARIETY_NODES,
  getSpeciesById,
} from "@/data/catalog";
import { getAncestryLineageIds } from "@/domain/phylogeny";
import { parseVarietiesAtlas } from "@/domain/schemas";

describe("Coffea phylogeny & varieties dataset integrity (peer-reviewed international journals)", () => {
  it("parses strictly through Zod schema with all 4 target species and >=10 DOI citations", () => {
    const parsed = parseVarietiesAtlas(VARIETIES_ATLAS);
    expect(parsed.species.map((s) => s.id).sort()).toEqual([
      "coffea-arabica",
      "coffea-canephora",
      "coffea-eugenioides",
      "coffea-racemosa",
    ]);
    expect(parsed.citations.length).toBeGreaterThanOrEqual(10);
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(18);
  });

  it("enforces allotetraploid origin and key peer-reviewed biological invariants", () => {
    const arabica = getSpeciesById("coffea-arabica");
    const canephora = getSpeciesById("coffea-canephora");
    const eugenioides = getSpeciesById("coffea-eugenioides");
    const racemosa = getSpeciesById("coffea-racemosa");

    expect(arabica?.chromosomes).toBe("2n = 4x = 44");
    expect(arabica?.maternalParentId).toBe("coffea-eugenioides");
    expect(arabica?.parentSpeciesIds).toEqual([
      "coffea-eugenioides",
      "coffea-canephora",
    ]);
    expect(arabica?.hybridizationAgeKya).toEqual([350, 610]);

    // Diploid progenitors & coastal relative
    expect(canephora?.chromosomes).toBe("2n = 2x = 22");
    expect(eugenioides?.chromosomes).toBe("2n = 2x = 22");
    expect(racemosa?.chromosomes).toBe("2n = 2x = 22");

    // Quantitative caffeine ordering from Campa et al. (2005): Eugenioides lowest, Canephora highest
    expect(eugenioides!.caffeinePctDmb[1]).toBeLessThan(arabica!.caffeinePctDmb[0]);
    expect(canephora!.caffeinePctDmb[0]).toBeGreaterThan(arabica!.caffeinePctDmb[1]);

    // C. racemosa fastest flowering-to-harvest maturation (Davis et al., 2021)
    expect(racemosa!.floweringToHarvestWeeks[1]).toBeLessThan(
      arabica!.floweringToHarvestWeeks[0],
    );
  });

  it("links every relatedTerroirId to an existing MicroTerroir and verifies valid DOI URLs", () => {
    const validTerroirIds = new Set(TERROIRS.map((t) => t.id));

    for (const sp of COFFEE_SPECIES) {
      for (const tid of sp.relatedTerroirIds) {
        expect(validTerroirIds.has(tid)).toBe(true);
      }
    }
    for (const node of VARIETY_NODES) {
      for (const tid of node.relatedTerroirIds) {
        expect(validTerroirIds.has(tid)).toBe(true);
      }
    }
    for (const citation of VARIETY_CITATIONS) {
      if (citation.sourceType === "peer-reviewed-journal") {
        expect(citation.doi).toBeTruthy();
        expect(citation.url).toBe(`https://doi.org/${citation.doi}`);
      } else {
        expect(citation.url.startsWith("https://")).toBe(true);
      }
    }

    const peerReviewed = VARIETY_CITATIONS.filter(
      (c) => c.sourceType === "peer-reviewed-journal",
    );
    const feranMonographs = VARIETY_CITATIONS.filter(
      (c) => c.sourceType === "dna-field-monograph",
    );
    expect(peerReviewed.length).toBeGreaterThanOrEqual(14);
    expect(feranMonographs.length).toBeGreaterThanOrEqual(2);
  });

  it("includes JARC selections and DNA-reclassified/controversial cultivars (SL09, Pink Bourbon, Chiroso, Sidra) under Ethiopian lineage", () => {
    const byId = new Map(VARIETY_NODES.map((n) => [n.id, n]));

    const jarc = byId.get("jarc-74110-74158");
    expect(jarc?.parentId).toBe("ethiopian-landraces");
    expect(jarc?.citationIds).toContain("vandergraaff-1978");

    const controversialIds = [
      "sl09-inca-gesha",
      "pink-bourbon",
      "chiroso",
      "sidra",
    ];
    for (const cid of controversialIds) {
      const node = byId.get(cid);
      expect(node).toBeDefined();
      expect(node?.isControversial).toBe(true);
      expect(node?.controversyNote?.en.length).toBeGreaterThan(40);
      expect(node?.controversyNote?.id.length).toBeGreaterThan(40);
      const lineage = getAncestryLineageIds(VARIETY_NODES, cid);
      expect(lineage.has("ethiopian-landraces")).toBe(true);
      expect(lineage.has("sp-arabica")).toBe(true);
      expect(lineage.has("sp-eugenioides")).toBe(true);
      expect(lineage.has("sp-canephora")).toBe(true);
    }

    expect(byId.get("sl09-inca-gesha")?.citationIds).toContain("feran-2026");
  });

  it("traces dual-parent hybrid ancestry across allotetraploid Arabica and interspecific Timor Hybrid", () => {
    const pacamaraLineage = getAncestryLineageIds(VARIETY_NODES, "pacamara");
    expect(pacamaraLineage.has("pacamara")).toBe(true);
    expect(pacamaraLineage.has("bourbon-lineage")).toBe(true);
    expect(pacamaraLineage.has("maragogipe")).toBe(true);
    expect(pacamaraLineage.has("typica-lineage")).toBe(true);
    expect(pacamaraLineage.has("sp-arabica")).toBe(true);
    expect(pacamaraLineage.has("sp-eugenioides")).toBe(true);
    expect(pacamaraLineage.has("sp-canephora")).toBe(true);

    const timorLineage = getAncestryLineageIds(VARIETY_NODES, "timor-hybrid");
    expect(timorLineage.has("sp-arabica")).toBe(true);
    expect(timorLineage.has("sp-canephora")).toBe(true);
    expect(timorLineage.has("sp-eugenioides")).toBe(true);
  });
});
