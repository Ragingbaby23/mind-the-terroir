import { describe, expect, it } from "vitest";
import {
  computeDehydrationScale,
  createBarrelLatheGeometry,
  createCherryHalfGeometry,
  createCherryStemGeometry,
  createCoffeeBeanGeometry,
  createCoffeeLeafGeometry,
  createParchmentHalfGeometry,
  createSilverskinVeilGeometry,
} from "@/scene/geometry/coffeeAnatomy";

describe("coffeeAnatomy procedural geometries", () => {
  it("builds an anatomically sculpted coffee bean with finite vertices, normals, and silverskin vertex colors", () => {
    const geo = createCoffeeBeanGeometry();
    const pos = geo.attributes.position;
    const norm = geo.attributes.normal;
    const color = geo.attributes.color;

    expect(pos.count).toBeGreaterThan(1000);
    expect(norm.count).toBe(pos.count);
    expect(color.count).toBe(pos.count);

    let minX = Infinity;
    let maxX = -Infinity;
    let minColor = Infinity;
    let maxColor = -Infinity;

    for (let i = 0; i < pos.count; i += 1) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const z = pos.getZ(i);
      expect(Number.isFinite(x)).toBe(true);
      expect(Number.isFinite(y)).toBe(true);
      expect(Number.isFinite(z)).toBe(true);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;

      const r = color.getX(i);
      if (r < minColor) minColor = r;
      if (r > maxColor) maxColor = r;
    }

    // Convex dorsal back (-X) extends deeper than flattened ventral face (+X)
    expect(Math.abs(minX)).toBeGreaterThan(maxX * 1.4);
    // Center-cut crease creates visible shading contrast in vertex colors
    expect(maxColor - minColor).toBeGreaterThan(0.25);

    geo.dispose();
  });

  it("builds valid parchment, silverskin veil, cherry halves, stem, Arabica leaf, and oak barrel geometries", () => {
    const geos = [
      createParchmentHalfGeometry(),
      createSilverskinVeilGeometry(),
      createCherryHalfGeometry("left"),
      createCherryHalfGeometry("right"),
      createCherryStemGeometry(),
      createCoffeeLeafGeometry(),
      createBarrelLatheGeometry(),
    ];

    for (const g of geos) {
      const pos = g.attributes.position;
      expect(pos.count).toBeGreaterThan(50);
      for (let i = 0; i < pos.count; i += 1) {
        expect(Number.isFinite(pos.getX(i))).toBe(true);
        expect(Number.isFinite(pos.getY(i))).toBe(true);
        expect(Number.isFinite(pos.getZ(i))).toBe(true);
      }
      g.dispose();
    }
  });

  it("computes monotonic botanical dehydration shrinkage from fresh cherry to dry export green bean", () => {
    const fresh = computeDehydrationScale(65);
    const washedMid = computeDehydrationScale(38);
    const dried = computeDehydrationScale(11);
    const extremeLow = computeDehydrationScale(5);

    expect(fresh).toBeCloseTo(1.0, 4);
    expect(dried).toBeCloseTo(0.88, 4);
    expect(fresh).toBeGreaterThan(washedMid);
    expect(washedMid).toBeGreaterThan(dried);
    expect(extremeLow).toBeCloseTo(0.88, 4);
  });
});
