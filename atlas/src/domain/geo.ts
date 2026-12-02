import type { MacroRegion, MicroTerroir } from "@/domain/types";

export interface Vec3Tuple {
  x: number;
  y: number;
  z: number;
}

const DEG2RAD = Math.PI / 180;

/**
 * Convert geographic latitude/longitude (degrees) to a 3D Cartesian point
 * on a Y-up sphere of radius R.
 */
export function latLngToVector3(
  lat: number,
  lng: number,
  radius = 1.65,
): Vec3Tuple {
  const phi = (90 - lat) * DEG2RAD;
  const theta = (lng + 180) * DEG2RAD;

  const x = -radius * Math.sin(phi) * Math.cos(theta);
  const y = radius * Math.cos(phi);
  const z = radius * Math.sin(phi) * Math.sin(theta);

  return { x, y, z };
}

/**
 * Compute an outward camera position aligned with a given lat/lng on the globe.
 */
export function cameraPositionForLatLng(
  lat: number,
  lng: number,
  distance = 4.2,
): [number, number, number] {
  const p = latLngToVector3(lat, lng, distance);
  return [p.x, p.y, p.z];
}

export function filterTerroirsByRegion(
  terroirs: MicroTerroir[],
  region: MacroRegion | "all",
): MicroTerroir[] {
  if (region === "all") return terroirs;
  return terroirs.filter((t) => t.macroRegion === region);
}
