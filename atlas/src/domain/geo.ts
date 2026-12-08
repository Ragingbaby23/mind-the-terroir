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

/**
 * Maps a terroir's upper elevation (masl) to a subtle physical pin stalk height
 * so high-altitude origins (e.g. Ethiopia 2200m, Bolivia 2000m) visibly stand
 * taller than coastal/subtropical edge origins (e.g. Hawaii, Santa Barbara).
 */
export function elevationToPinStalkLength(elevationMasl: [number, number]): number {
  const peak = Math.max(elevationMasl[0], elevationMasl[1]);
  const norm = Math.max(0, Math.min(1, (peak - 300) / 2100));
  return 0.048 + norm * 0.082;
}

/**
 * Spherical great-circle interpolation between two 3D camera vectors with a smooth
 * orbital altitude lift at midpoint so long cross-ocean flights never clip into the globe.
 */
export function interpolateSphericalCameraPosition(
  from: [number, number, number],
  to: [number, number, number],
  rawT: number,
  maxArcBoost = 1.05,
): [number, number, number] {
  const t = Math.max(0, Math.min(1, rawT));
  const r0 = Math.hypot(from[0], from[1], from[2]);
  const r1 = Math.hypot(to[0], to[1], to[2]);
  if (r0 < 1e-6 || r1 < 1e-6) {
    return [
      from[0] + (to[0] - from[0]) * t,
      from[1] + (to[1] - from[1]) * t,
      from[2] + (to[2] - from[2]) * t,
    ];
  }

  const u0x = from[0] / r0;
  const u0y = from[1] / r0;
  const u0z = from[2] / r0;
  const u1x = to[0] / r1;
  const u1y = to[1] / r1;
  const u1z = to[2] / r1;

  let dot = u0x * u1x + u0y * u1y + u0z * u1z;
  dot = Math.max(-1, Math.min(1, dot));
  const omega = Math.acos(dot);

  let dx: number;
  let dy: number;
  let dz: number;

  if (omega < 1e-4) {
    dx = u0x + (u1x - u0x) * t;
    dy = u0y + (u1y - u0y) * t;
    dz = u0z + (u1z - u0z) * t;
  } else if (Math.PI - omega < 1e-3) {
    // Near-antipodal fallback: bend smoothly over the northern hemisphere axis
    const perpX = -u0z;
    const perpY = 0.35;
    const perpZ = u0x;
    const perpLen = Math.hypot(perpX, perpY, perpZ) || 1;
    const px = perpX / perpLen;
    const py = perpY / perpLen;
    const pz = perpZ / perpLen;
    const angle = Math.PI * t;
    dx = u0x * Math.cos(angle) + px * Math.sin(angle);
    dy = u0y * Math.cos(angle) + py * Math.sin(angle);
    dz = u0z * Math.cos(angle) + pz * Math.sin(angle);
  } else {
    const sinOmega = Math.sin(omega);
    const w0 = Math.sin((1 - t) * omega) / sinOmega;
    const w1 = Math.sin(t * omega) / sinOmega;
    dx = u0x * w0 + u1x * w1;
    dy = u0y * w0 + u1y * w1;
    dz = u0z * w0 + u1z * w1;
  }

  const dLen = Math.hypot(dx, dy, dz) || 1;
  const baseRadius = r0 + (r1 - r0) * t;
  const angularFactor = omega / Math.PI; // 0 for same point, 1 for opposite side of Earth
  const arcLift = Math.sin(t * Math.PI) * maxArcBoost * angularFactor;
  const finalRadius = baseRadius + arcLift;

  return [
    (dx / dLen) * finalRadius,
    (dy / dLen) * finalRadius,
    (dz / dLen) * finalRadius,
  ];
}

/**
 * Generates elevated 3D points along the spherical great-circle arc between two
 * geographic coordinates for origin-to-origin geodesic curves on the Terroir Globe.
 */
export function computeGeodesicArcSamples(
  from: { lat: number; lng: number },
  to: { lat: number; lng: number },
  surfaceRadius = 1.66,
  segments = 40,
  maxPeakAltitude = 0.48,
): Vec3Tuple[] {
  const start = latLngToVector3(from.lat, from.lng, surfaceRadius);
  const end = latLngToVector3(to.lat, to.lng, surfaceRadius);
  const samples: Vec3Tuple[] = [];

  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const [x, y, z] = interpolateSphericalCameraPosition(
      [start.x, start.y, start.z],
      [end.x, end.y, end.z],
      t,
      maxPeakAltitude,
    );
    samples.push({ x, y, z });
  }

  return samples;
}
