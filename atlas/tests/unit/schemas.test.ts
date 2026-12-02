import { describe, expect, it } from "vitest";
import processesRaw from "@/data/processes.json";
import terroirsRaw from "@/data/terroirs.json";
import {
  BilingualTextSchema,
  parseProcessCatalog,
  parseTerroirCatalog,
} from "@/domain/schemas";
import { useStageStore } from "@/store/stageStore";

describe("T1 · Zod schema contracts & stageStore invariants", () => {
  it("validates seed processes.json and terroirs.json with full EN/ID parity", () => {
    const processes = parseProcessCatalog(processesRaw);
    const terroirs = parseTerroirCatalog(terroirsRaw);

    expect(processes.map((p) => p.id)).toEqual(
      expect.arrayContaining(["fully-washed", "dark-room-fermentation"]),
    );
    expect(terroirs.map((t) => t.id)).toEqual(
      expect.arrayContaining(["id-aceh-gayo", "us-california-santa-barbara"]),
    );

    for (const proc of processes) {
      expect(proc.stages).toHaveLength(6);
      expect(proc.stages.map((s) => s.index)).toEqual([0, 1, 2, 3, 4, 5]);
    }
  });

  it("rejects empty EN or ID bilingual text", () => {
    expect(() =>
      BilingualTextSchema.parse({ en: "Valid", id: "   " }),
    ).toThrow();
    expect(() =>
      BilingualTextSchema.parse({ en: "", id: "Valid" }),
    ).toThrow();
  });

  it("preserves stageIndex and stageProgress when toggling Explorer <-> Lab Mode", () => {
    const store = useStageStore.getState();
    store.jumpToStage(2);
    expect(useStageStore.getState().stageIndex).toBe(2);
    expect(useStageStore.getState().stageProgress).toBeCloseTo(0.4, 5);

    store.toggleDepthMode();
    expect(useStageStore.getState().depthMode).toBe("lab");
    expect(useStageStore.getState().stageIndex).toBe(2);
    expect(useStageStore.getState().stageProgress).toBeCloseTo(0.4, 5);

    store.toggleDepthMode();
    expect(useStageStore.getState().depthMode).toBe("explorer");
    expect(useStageStore.getState().stageIndex).toBe(2);
  });
});
