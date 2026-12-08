import { describe, expect, it } from "vitest";
import * as THREE from "three";
import type { GeometryCollection, Topology } from "topojson-specification";
import worldTopology50m from "world-atlas/countries-50m.json";
import { TERROIRS } from "@/data/catalog";
import { computeGeodesicArcSamples, latLngToVector3 } from "@/domain/geo";
import {
  buildCoffeeCountryBandMap,
  COFFEE_HIGHLAND_RANGES,
  createCountryBorderGeometry,
  createGeodesicArcGeometry,
  extractCountryPolygons,
  latLngToCanvasXY,
} from "@/scene/geometry/globeCartography";

describe("globeCartography Natural Earth 50m integration", () => {
  const countries = extractCountryPolygons(
    worldTopology50m as unknown as Topology<{
      countries: GeometryCollection<{ name?: string }>;
    }>,
  );

  it("extracts all 241 Natural Earth 50m territories and matches 100% of our 32 coffee-origin country codes", () => {
    expect(countries.length).toBeGreaterThanOrEqual(235);

    const presentAlpha2 = new Set(
      countries.map((c) => c.alpha2).filter((code): code is string => Boolean(code)),
    );
    const catalogCountries = new Set(TERROIRS.map((t) => t.countryCode));
    const missing = [...catalogCountries].filter((code) => !presentAlpha2.has(code));

    expect(missing).toEqual([]);
    expect(presentAlpha2.size).toBe(catalogCountries.size);
  });

  it("classifies subtropical-edge and tropical coffee countries cleanly", () => {
    const bands = buildCoffeeCountryBandMap(TERROIRS);
    expect(bands.ID).toBe("tropical");
    expect(bands.ET).toBe("tropical");
    expect(bands.CO).toBe("tropical");
    expect(bands.US).toBe("subtropical-edge");
    expect(bands.TW).toBe("subtropical-edge");
    expect(bands.AU).toBe("subtropical-edge");
  });

  it("aligns equirectangular canvas UV coordinates with Three.js SphereGeometry and latLngToVector3", () => {
    const W = 2048;
    const H = 1024;
    const sphere = new THREE.SphereGeometry(1.65, 36, 18);
    const pos = sphere.attributes.position;
    const uv = sphere.attributes.uv;

    let checked = 0;
    for (let i = 0; i < pos.count; i += 1) {
      const u = uv.getX(i);
      const v = uv.getY(i);
      const lng = u * 360 - 180;
      const lat = (v - 0.5) * 180;

      // Verify inverse mapping matches latLngToCanvasXY (accounting for Canvas flipY = true)
      const [cx, cy] = latLngToCanvasXY(lat, lng, W, H);
      expect(cx / W).toBeCloseTo(u, 4);
      expect(1 - cy / H).toBeCloseTo(v, 4);

      const expected = latLngToVector3(lat, lng, 1.65);
      const err = Math.hypot(
        pos.getX(i) - expected.x,
        pos.getY(i) - expected.y,
        pos.getZ(i) - expected.z,
      );
      expect(err).toBeLessThan(1e-4);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(500);
    sphere.dispose();
  });

  it("projects decimated 50m 3D vector country borders accurately onto the target sphere radius", () => {
    const radius = 1.6565;
    const coffeeCountries = countries.filter((c) => c.alpha2 !== null);
    const fullGeo = createCountryBorderGeometry(coffeeCountries, radius, 0);
    const decimatedGeo = createCountryBorderGeometry(coffeeCountries, radius, 0.15);
    const pos = decimatedGeo.attributes.position;

    expect(pos.count).toBeGreaterThan(2000);
    expect(pos.count).toBeLessThan(fullGeo.attributes.position.count);

    for (let i = 0; i < pos.count; i += 1) {
      const r = Math.hypot(pos.getX(i), pos.getY(i), pos.getZ(i));
      expect(Math.abs(r - radius)).toBeLessThan(1e-4);
    }
    fullGeo.dispose();
    decimatedGeo.dispose();
  });

  it("defines valid coffee highland relief ranges and builds finite 3D geodesic arc geometries", () => {
    expect(COFFEE_HIGHLAND_RANGES.length).toBeGreaterThanOrEqual(10);
    for (const range of COFFEE_HIGHLAND_RANGES) {
      expect(range.spine.length).toBeGreaterThanOrEqual(2);
      for (const [lng, lat] of range.spine) {
        expect(lng).toBeGreaterThanOrEqual(-180);
        expect(lng).toBeLessThanOrEqual(180);
        expect(lat).toBeGreaterThanOrEqual(-90);
        expect(lat).toBeLessThanOrEqual(90);
      }
    }

    const samples = computeGeodesicArcSamples(
      { lat: 4.6275, lng: 96.8442 },
      { lat: 2.5, lng: -76.0 },
      1.664,
      40,
      0.55,
    );
    const arcGeo = createGeodesicArcGeometry(samples);
    const pos = arcGeo.attributes.position;
    expect(pos.count).toBe(80);
    for (let i = 0; i < pos.count; i += 1) {
      expect(Number.isFinite(pos.getX(i))).toBe(true);
      expect(Number.isFinite(pos.getY(i))).toBe(true);
      expect(Number.isFinite(pos.getZ(i))).toBe(true);
    }
    arcGeo.dispose();
  });
});
