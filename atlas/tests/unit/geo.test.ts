import { describe, expect, it } from "vitest";
import { TERROIRS } from "@/data/catalog";
import {
  cameraPositionForLatLng,
  filterTerroirsByRegion,
  latLngToVector3,
} from "@/domain/geo";
import type { MacroRegion } from "@/domain/types";

describe("T3 · Geo spherical math & macro-region filtering", () => {
  it("projects any lat/lng onto the exact sphere surface radius R within 1e-5", () => {
    const R = 1.65;
    const samples = [
      [0, 0],
      [4.6275, 96.8442], // Gayo
      [34.4358, -119.8276], // Santa Barbara
      [6.162, 38.205], // Yirgacheffe
      [-23.5, -46.6], // Southern Coffee Belt
      [90, 0], // North pole
      [-90, 0], // South pole
    ] as const;

    for (const [lat, lng] of samples) {
      const { x, y, z } = latLngToVector3(lat, lng, R);
      const dist = Math.hypot(x, y, z);
      expect(Math.abs(dist - R)).toBeLessThan(1e-5);
    }

    const north = latLngToVector3(90, 0, R);
    expect(north.y).toBeCloseTo(R, 5);
    const south = latLngToVector3(-90, 0, R);
    expect(south.y).toBeCloseTo(-R, 5);
  });

  it("computes outward camera position at requested distance", () => {
    const [cx, cy, cz] = cameraPositionForLatLng(34.4358, -119.8276, 4.2);
    expect(Math.hypot(cx, cy, cz)).toBeCloseTo(4.2, 5);
    expect(cy).toBeGreaterThan(0);
  });

  it("filters terroirs accurately across all 5 macro-regions", () => {
    const regions: MacroRegion[] = [
      "africa",
      "north-central-caribbean",
      "south-america",
      "asia-pacific",
      "middle-east",
    ];

    expect(filterTerroirsByRegion(TERROIRS, "all").length).toBe(TERROIRS.length);

    for (const region of regions) {
      const subset = filterTerroirsByRegion(TERROIRS, region);
      expect(subset.length).toBeGreaterThan(0);
      expect(subset.every((t) => t.macroRegion === region)).toBe(true);
    }
  });
});
