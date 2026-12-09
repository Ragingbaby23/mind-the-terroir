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
  it("parses strictly through Zod schema with all 6 target species and >=19 peer-reviewed DOI citations", () => {
    const parsed = parseVarietiesAtlas(VARIETIES_ATLAS);
    expect(parsed.species.map((s) => s.id).sort()).toEqual([
      "coffea-arabica",
      "coffea-canephora",
      "coffea-dewevrei",
      "coffea-eugenioides",
      "coffea-liberica",
      "coffea-racemosa",
    ]);
    expect(parsed.citations.length).toBeGreaterThanOrEqual(26);
    expect(parsed.nodes.length).toBeGreaterThanOrEqual(35);
  });

  it("enforces allotetraploid origin and key peer-reviewed biological invariants across all 6 species", () => {
    const arabica = getSpeciesById("coffea-arabica");
    const canephora = getSpeciesById("coffea-canephora");
    const eugenioides = getSpeciesById("coffea-eugenioides");
    const racemosa = getSpeciesById("coffea-racemosa");
    const liberica = getSpeciesById("coffea-liberica");
    const dewevrei = getSpeciesById("coffea-dewevrei");

    expect(arabica?.chromosomes).toBe("2n = 4x = 44");
    expect(arabica?.maternalParentId).toBe("coffea-eugenioides");
    expect(arabica?.parentSpeciesIds).toEqual([
      "coffea-eugenioides",
      "coffea-canephora",
    ]);
    expect(arabica?.hybridizationAgeKya).toEqual([350, 610]);

    // Diploid progenitors, coastal relative & Liberoid clade (Davis et al., 2025)
    expect(canephora?.chromosomes).toBe("2n = 2x = 22");
    expect(eugenioides?.chromosomes).toBe("2n = 2x = 22");
    expect(racemosa?.chromosomes).toBe("2n = 2x = 22");
    expect(liberica?.chromosomes).toBe("2n = 2x = 22");
    expect(dewevrei?.chromosomes).toBe("2n = 2x = 22");

    // Quantitative caffeine ordering from Campa et al. (2005) & Davis et al. (2022)
    expect(eugenioides!.caffeinePctDmb[1]).toBeLessThan(arabica!.caffeinePctDmb[0]);
    expect(canephora!.caffeinePctDmb[0]).toBeGreaterThan(arabica!.caffeinePctDmb[1]);
    expect(liberica!.caffeinePctDmb[1]).toBeLessThan(canephora!.caffeinePctDmb[0]);
    expect(dewevrei!.caffeinePctDmb[1]).toBeLessThan(canephora!.caffeinePctDmb[0]);

    // Morphological traits (Davis et al., 2022/2025): Liberica giant seeds, Excelsa massive leaves
    expect(liberica!.morphology3D.beanLengthMm[1]).toBeGreaterThan(
      arabica!.morphology3D.beanLengthMm[1],
    );
    expect(liberica!.morphology3D.beanLengthMm[1]).toBeGreaterThan(
      dewevrei!.morphology3D.beanLengthMm[1],
    );
    expect(dewevrei!.morphology3D.leafLengthCm[1]).toBeGreaterThanOrEqual(35);

    // Maturation extremes: C. racemosa fastest, Liberica/Excelsa protracted (~10-12+ mo)
    expect(racemosa!.floweringToHarvestWeeks[1]).toBeLessThan(
      arabica!.floweringToHarvestWeeks[0],
    );
    expect(liberica!.floweringToHarvestWeeks[0]).toBeGreaterThanOrEqual(44);
    expect(dewevrei!.floweringToHarvestWeeks[0]).toBeGreaterThanOrEqual(40);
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
    expect(peerReviewed.length).toBeGreaterThanOrEqual(24);
    expect(feranMonographs.length).toBeGreaterThanOrEqual(2);
  });

  it("includes Liberica & Excelsa (C. dewevrei) lineages, 2025-2026 taxonomy, and interspecific hybrids (Coffea x libex & S.795)", () => {
    const byId = new Map(VARIETY_NODES.map((n) => [n.id, n]));

    const dewevreiNode = byId.get("sp-dewevrei");
    expect(dewevreiNode?.isControversial).toBe(true);
    expect(dewevreiNode?.citationIds).toContain("davis-2025");
    expect(dewevreiNode?.citationIds).toContain("davis-2006");

    const libtukom = byId.get("liberica-tungkal-barako");
    expect(libtukom?.parentId).toBe("sp-liberica");
    expect(libtukom?.relatedTerroirIds).toContain("id-jambi-kerinci");

    const kisansa = byId.get("excelsa-kisansa");
    expect(kisansa?.parentId).toBe("sp-dewevrei");
    expect(kisansa?.relatedTerroirIds).toContain("ug-elgon-rwenzori");

    const libex = byId.get("coffea-libex");
    expect(libex?.kind).toBe("interspecific-hybrid");
    expect(libex?.isControversial).toBe(true);
    expect(libex?.citationIds).toContain("davis-2026");
    const libexLineage = getAncestryLineageIds(VARIETY_NODES, "coffea-libex");
    expect(libexLineage.has("sp-liberica")).toBe(true);
    expect(libexLineage.has("sp-dewevrei")).toBe(true);

    const s795 = byId.get("s795-jember");
    expect(s795?.kind).toBe("interspecific-hybrid");
    expect(s795?.citationIds).toContain("prakash-2004");
    const s795Lineage = getAncestryLineageIds(VARIETY_NODES, "s795-jember");
    expect(s795Lineage.has("sp-arabica")).toBe(true);
    expect(s795Lineage.has("sp-liberica")).toBe(true);
    expect(s795Lineage.has("sp-eugenioides")).toBe(true);
    expect(s795Lineage.has("sp-canephora")).toBe(true);
  });

  it("includes Indonesian & Indo-Pacific heritage cultivars (Sigarar Utang, Ateng Super / Gayo 3, and Arusha) with peer-reviewed DOIs", () => {
    const byId = new Map(VARIETY_NODES.map((n) => [n.id, n]));

    const sigarar = byId.get("sigarar-utang");
    expect(sigarar?.parentId).toBe("timor-hybrid");
    expect(sigarar?.citationIds).toContain("happyana-2021");
    expect(sigarar?.citationIds).toContain("cahyono-2024");
    const sigararLineage = getAncestryLineageIds(VARIETY_NODES, "sigarar-utang");
    expect(sigararLineage.has("timor-hybrid")).toBe(true);
    expect(sigararLineage.has("sp-arabica")).toBe(true);
    expect(sigararLineage.has("sp-canephora")).toBe(true);

    const ateng = byId.get("ateng-super");
    expect(ateng?.parentId).toBe("timor-hybrid");
    expect(ateng?.citationIds).toContain("andini-2025");
    expect(ateng?.citationIds).toContain("hulupi-2013");
    expect(ateng?.citationIds).toContain("happyana-2021");
    expect(ateng?.relatedTerroirIds).toContain("id-aceh-gayo");

    const arusha = byId.get("arusha");
    expect(arusha?.parentId).toBe("bourbon-lineage");
    expect(arusha?.citationIds).toContain("masumbuko-2006");
    expect(arusha?.relatedTerroirIds).toContain("tz-kilimanjaro-mbeya");
    expect(arusha?.relatedTerroirIds).toContain("pg-wahgi-eastern-highlands");
    const arushaLineage = getAncestryLineageIds(VARIETY_NODES, "arusha");
    expect(arushaLineage.has("bourbon-lineage")).toBe(true);
    expect(arushaLineage.has("yemen-clusters")).toBe(true);
    expect(arushaLineage.has("sp-arabica")).toBe(true);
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
