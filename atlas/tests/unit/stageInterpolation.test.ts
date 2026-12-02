import { describe, expect, it } from "vitest";
import { getProcessById } from "@/data/catalog";
import { interpolateProcessStage } from "@/domain/stageInterpolation";

describe("T2 · Continuous 6-stage process interpolation", () => {
  it("maps Fully Washed continuously from 0.0 (Harvest ~65% moisture) to 1.0 (Green Bean ~11% moisture)", () => {
    const washed = getProcessById("fully-washed");
    expect(washed).toBeDefined();

    const start = interpolateProcessStage(washed!, 0);
    expect(start.stageIndex).toBe(0);
    expect(start.moisturePct).toBeCloseTo(65, 1);
    expect(start.skinOpacity).toBe(1);
    expect(start.mucilageCoverage).toBe(1);

    const mid = interpolateProcessStage(washed!, 0.4);
    expect(mid.stageIndex).toBe(2);
    expect(mid.mucilageCoverage).toBeCloseTo(0.48, 2);
    expect(mid.skinOpacity).toBe(0);

    const end = interpolateProcessStage(washed!, 1);
    expect(end.stageIndex).toBe(5);
    expect(end.moisturePct).toBeCloseTo(11, 1);
    expect(end.parchmentOpacity).toBe(0);
    expect(end.sensory.clarity).toBe(10);
  });

  it("activates zero-UV Dark Room lighting and anoxic factor during fermentation at progress 0.5", () => {
    const darkRoom = getProcessById("dark-room-fermentation");
    expect(darkRoom).toBeDefined();

    const mid = interpolateProcessStage(darkRoom!, 0.5);
    expect(mid.lightEnv).toBe("dark-room-uv-zero");
    expect(mid.darkRoomFactor).toBe(1);
    expect(mid.anoxicFactor).toBe(1);
    expect(mid.moisturePct).toBeGreaterThan(50);
    expect(mid.moisturePct).toBeLessThan(60);

    const end = interpolateProcessStage(darkRoom!, 1);
    expect(end.stageIndex).toBe(5);
    expect(end.moisturePct).toBeCloseTo(11, 1);
    expect(end.sensory.sweetness).toBe(10);
  });
});
