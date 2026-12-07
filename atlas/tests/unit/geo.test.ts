import { describe, expect, it } from "vitest";
import { TERROIRS } from "@/data/catalog";
import {
  cameraPositionForLatLng,
  computeGeodesicArcSamples,
  elevationToPinStalkLength,
  filterTerroirsByRegion,
  interpolateSphericalCameraPosition,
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

  it("scales pin stalk height monotonically by terroir elevation", () => {
    const coastal = elevationToPinStalkLength([200, 500]);
    const mid = elevationToPinStalkLength([1200, 1500]);
    const alpine = elevationToPinStalkLength([1900, 2300]);

    expect(alpine).toBeGreaterThan(mid);
    expect(mid).toBeGreaterThan(coastal);
    expect(coastal).toBeGreaterThanOrEqual(0.045);
    expect(alpine).toBeLessThanOrEqual(0.14);
  });

  it("flies camera along an exterior spherical great-circle arc across opposite hemispheres without clipping the globe", () => {
    const colombia = cameraPositionForLatLng(2.5, -76.0, 4.1);
    const acehGayo = cameraPositionForLatLng(4.6275, 96.8442, 4.1);

    for (let step = 0; step <= 20; step += 1) {
      const t = step / 20;
      const [x, y, z] = interpolateSphericalCameraPosition(colombia, acehGayo, t, 0.95);
      expect(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)).toBe(true);
      const r = Math.hypot(x, y, z);
      // Must never dip below camera orbit radius 4.1 (and never clip through Earth radius 1.65)
      expect(r).toBeGreaterThanOrEqual(4.099);
    }

    const mid = interpolateSphericalCameraPosition(colombia, acehGayo, 0.5, 0.95);
    expect(Math.hypot(mid[0], mid[1], mid[2])).toBeGreaterThan(4.8);
  });

  it("generates elevated geodesic great-circle arc samples between distant terroirs", () => {
    const samples = computeGeodesicArcSamples(
      { lat: 4.6275, lng: 96.8442 },
      { lat: 6.162, lng: 38.205 },
      1.664,
      36,
      0.5,
    );
    expect(samples.length).toBe(37);
    const startR = Math.hypot(samples[0].x, samples[0].y, samples[0].z);
    const mid = samples[18];
    const midR = Math.hypot(mid.x, mid.y, mid.z);
    const end = samples[36];
    const endR = Math.hypot(end.x, end.y, end.z);

    expect(startR).toBeCloseTo(1.664, 4);
    expect(endR).toBeCloseTo(1.664, 4);
    expect(midR).toBeGreaterThan(1.78);
  });
});
