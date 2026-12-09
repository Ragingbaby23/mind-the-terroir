import { existsSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  EXPECTED_BOTANICAL_NODES,
  EXPECTED_VESSEL_NODES,
} from "@/scene/models/blenderAssets";

function parseGlbHeaderJson(filePath: string): {
  magic: string;
  version: number;
  nodeNames: string[];
  materialNames: string[];
} {
  const buf = readFileSync(filePath);
  const magic = buf.subarray(0, 4).toString("ascii");
  const version = buf.readUInt32LE(4);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8")) as {
    nodes?: Array<{ name?: string }>;
    materials?: Array<{ name?: string }>;
  };
  return {
    magic,
    version,
    nodeNames: (json.nodes ?? []).map((n) => n.name ?? "").filter(Boolean),
    materialNames: (json.materials ?? []).map((m) => m.name ?? "").filter(Boolean),
  };
}

describe("Blender-authored GLB assets for 3D Coffee Processing", () => {
  const modelsDir = path.resolve(process.cwd(), "public", "models");

  it("ships valid, web-budgeted coffee-botanical-kit.glb with all 7 sculpted botanical nodes", () => {
    const filePath = path.join(modelsDir, "coffee-botanical-kit.glb");
    expect(existsSync(filePath)).toBe(true);
    const sizeKb = statSync(filePath).size / 1024;
    expect(sizeKb).toBeGreaterThan(50);
    expect(sizeKb).toBeLessThan(750);

    const parsed = parseGlbHeaderJson(filePath);
    expect(parsed.magic).toBe("glTF");
    expect(parsed.version).toBe(2);
    for (const nodeName of EXPECTED_BOTANICAL_NODES) {
      expect(parsed.nodeNames).toContain(nodeName);
    }
    expect(parsed.nodeNames).not.toContain("Floor");
    expect(parsed.materialNames.length).toBeGreaterThanOrEqual(7);
  });

  it("ships valid, web-budgeted process-vessels-kit.glb with all 5 architectural processing rigs", () => {
    const filePath = path.join(modelsDir, "process-vessels-kit.glb");
    expect(existsSync(filePath)).toBe(true);
    const sizeKb = statSync(filePath).size / 1024;
    expect(sizeKb).toBeGreaterThan(50);
    expect(sizeKb).toBeLessThan(750);

    const parsed = parseGlbHeaderJson(filePath);
    expect(parsed.magic).toBe("glTF");
    expect(parsed.version).toBe(2);
    for (const nodeName of EXPECTED_VESSEL_NODES) {
      expect(parsed.nodeNames).toContain(nodeName);
    }
    expect(parsed.nodeNames).not.toContain("Floor");
    expect(parsed.materialNames.length).toBeGreaterThanOrEqual(15);
  });
});
