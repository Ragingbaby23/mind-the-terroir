import { describe, expect, it } from "vitest";
import processesRaw from "@/data/processes.json";
import { compareProcesses } from "@/domain/comparator";
import { parseProcessCatalog } from "@/domain/schemas";

describe("T6 · Side-by-Side Process Comparator", () => {
  it("flags divergence at stages 2, 3, and 4 when comparing co-fermentation vs infused-coffee", () => {
    const processes = parseProcessCatalog(processesRaw);
    const coFerment = processes.find((p) => p.id === "co-fermentation");
    const infused = processes.find((p) => p.id === "infused-coffee");

    expect(coFerment).toBeDefined();
    expect(infused).toBeDefined();

    const diff = compareProcesses(coFerment!, infused!);

    expect(diff.isIdentical).toBe(false);
    expect(diff.suggestedPair).toBeUndefined();
    expect(diff.stageDiffs).toHaveLength(6);

    // Stage 2 (fermentation), Stage 3 (post-ferment), Stage 4 (drying) must diverge
    expect(diff.stageDiffs[2].key).toBe("fermentation");
    expect(diff.stageDiffs[2].diverges).toBe(true);
    expect(diff.stageDiffs[2].visualDiffKeys).toContain("adjunctType");

    expect(diff.stageDiffs[3].key).toBe("post-ferment");
    expect(diff.stageDiffs[3].diverges).toBe(true);

    expect(diff.stageDiffs[4].key).toBe("drying");
    expect(diff.stageDiffs[4].diverges).toBe(true);

    // Sensory delta must equal a - b for each axis
    expect(diff.sensoryDiff.acidity).toBe(
      coFerment!.sensoryProfile.acidity - infused!.sensoryProfile.acidity,
    );
    expect(diff.sensoryDiff.sweetness).toBe(
      coFerment!.sensoryProfile.sweetness - infused!.sensoryProfile.sweetness,
    );
    expect(diff.sensoryDiff.body).toBe(
      coFerment!.sensoryProfile.body - infused!.sensoryProfile.body,
    );
    expect(diff.sensoryDiff.clarity).toBe(
      coFerment!.sensoryProfile.clarity - infused!.sensoryProfile.clarity,
    );
    expect(diff.sensoryDiff.aromaticIntensity).toBe(
      coFerment!.sensoryProfile.aromaticIntensity -
        infused!.sensoryProfile.aromaticIntensity,
    );
    expect(diff.sensoryDiff.fermentComplexity).toBe(
      coFerment!.sensoryProfile.fermentComplexity -
        infused!.sensoryProfile.fermentComplexity,
    );

    // Lab diff includes structured comparison fields
    expect(diff.labDiff.oxygenState.differs).toBe(true);
    expect(diff.labDiff.keyMicrobes.a.length).toBeGreaterThan(0);
    expect(diff.labDiff.keyMicrobes.b.length).toBeGreaterThan(0);
  });

  it("returns isIdentical: true with suggestedPair and zero deltas when comparing the same process", () => {
    const processes = parseProcessCatalog(processesRaw);
    const washed = processes.find((p) => p.id === "fully-washed")!;

    const diff = compareProcesses(washed, washed);

    expect(diff.isIdentical).toBe(true);
    expect(diff.suggestedPair).toBeDefined();
    expect(diff.suggestedPair).toHaveLength(2);
    expect(diff.suggestedPair![0]).not.toBe(diff.suggestedPair![1]);

    expect(diff.stageDiffs).toHaveLength(6);
    for (const stage of diff.stageDiffs) {
      expect(stage.diverges).toBe(false);
      expect(stage.visualDiffKeys).toEqual([]);
    }

    expect(diff.sensoryDiff).toEqual({
      acidity: 0,
      sweetness: 0,
      body: 0,
      clarity: 0,
      aromaticIntensity: 0,
      fermentComplexity: 0,
    });
    expect(diff.labDiff.oxygenState.differs).toBe(false);
    expect(diff.labDiff.uvExposure.differs).toBe(false);
    expect(diff.labDiff.typicalDurationHours.differs).toBe(false);
    expect(diff.labDiff.keyMicrobes.differs).toBe(false);
  });
});
