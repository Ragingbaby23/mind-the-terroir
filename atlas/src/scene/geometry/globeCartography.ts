import * as THREE from "three";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { latLngToVector3 } from "@/domain/geo";
import type { MicroTerroir } from "@/domain/types";

/**
 * ISO 3166-1 numeric ID (zero-padded 3 digits, matching world-atlas 110m)
 * -> ISO alpha-2 country code for all 32 coffee-producing nations in our Atlas.
 */
export const ISO_NUMERIC_TO_ALPHA2: Record<string, string> = {
  "036": "AU",
  "108": "BI",
  "068": "BO",
  "076": "BR",
  "180": "CD",
  "156": "CN",
  "170": "CO",
  "188": "CR",
  "218": "EC",
  "231": "ET",
  "320": "GT",
  "340": "HN",
  "360": "ID",
  "356": "IN",
  "388": "JM",
  "404": "KE",
  "454": "MW",
  "484": "MX",
  "558": "NI",
  "591": "PA",
  "604": "PE",
  "598": "PG",
  "646": "RW",
  "222": "SV",
  "764": "TH",
  "626": "TL",
  "158": "TW",
  "834": "TZ",
  "800": "UG",
  "840": "US",
  "704": "VN",
  "887": "YE",
};

export interface CountryPolygonFeature {
  isoNumeric: string;
  alpha2: string | null;
  name: string;
  rings: Array<Array<[number, number]>>; // [lng, lat]
}

export interface CountryLabelSpec {
  label: string;
  lat: number;
  lng: number;
  tier: "coffee-major" | "coffee-minor" | "ocean" | "continent";
}

/**
 * Curated cartographic label placements so all 32 coffee-origin nations
 * and key geographic references stay crisp and collision-free on the 2048x1024 globe texture.
 */
export const CURATED_GLOBE_LABELS: CountryLabelSpec[] = [
  // Americas
  { label: "UNITED STATES", lat: 39.2, lng: -99.5, tier: "coffee-major" },
  { label: "CALIFORNIA", lat: 35.8, lng: -120.2, tier: "coffee-minor" },
  { label: "HAWAII", lat: 21.8, lng: -157.5, tier: "coffee-minor" },
  { label: "MEXICO", lat: 23.8, lng: -102.5, tier: "coffee-major" },
  { label: "GUATEMALA", lat: 15.8, lng: -95.2, tier: "coffee-minor" },
  { label: "HONDURAS", lat: 16.9, lng: -85.2, tier: "coffee-minor" },
  { label: "EL SALVADOR", lat: 11.4, lng: -92.4, tier: "coffee-minor" },
  { label: "NICARAGUA", lat: 13.0, lng: -82.0, tier: "coffee-minor" },
  { label: "COSTA RICA", lat: 8.4, lng: -86.6, tier: "coffee-minor" },
  { label: "PANAMA", lat: 6.8, lng: -79.8, tier: "coffee-minor" },
  { label: "JAMAICA", lat: 18.8, lng: -76.5, tier: "coffee-minor" },
  { label: "COLOMBIA", lat: 4.6, lng: -73.0, tier: "coffee-major" },
  { label: "ECUADOR", lat: -1.6, lng: -81.8, tier: "coffee-minor" },
  { label: "PERU", lat: -10.5, lng: -75.4, tier: "coffee-major" },
  { label: "BOLIVIA", lat: -16.8, lng: -64.8, tier: "coffee-major" },
  { label: "BRAZIL", lat: -11.5, lng: -51.5, tier: "coffee-major" },

  // Africa & Middle East
  { label: "ETHIOPIA", lat: 9.0, lng: 40.0, tier: "coffee-major" },
  { label: "YEMEN", lat: 15.8, lng: 47.4, tier: "coffee-major" },
  { label: "KENYA", lat: 0.9, lng: 38.2, tier: "coffee-major" },
  { label: "UGANDA", lat: 2.2, lng: 32.0, tier: "coffee-minor" },
  { label: "DR CONGO", lat: -2.8, lng: 23.4, tier: "coffee-major" },
  { label: "RWANDA", lat: -1.3, lng: 28.2, tier: "coffee-minor" },
  { label: "BURUNDI", lat: -4.2, lng: 28.4, tier: "coffee-minor" },
  { label: "TANZANIA", lat: -6.8, lng: 35.0, tier: "coffee-major" },
  { label: "MALAWI", lat: -13.6, lng: 34.4, tier: "coffee-minor" },

  // Asia-Pacific & Nusantara
  { label: "INDIA", lat: 21.2, lng: 78.8, tier: "coffee-major" },
  { label: "CHINA", lat: 34.5, lng: 103.5, tier: "coffee-major" },
  { label: "THAILAND", lat: 15.6, lng: 100.8, tier: "coffee-minor" },
  { label: "VIETNAM", lat: 15.4, lng: 108.2, tier: "coffee-minor" },
  { label: "TAIWAN", lat: 23.7, lng: 122.4, tier: "coffee-minor" },
  { label: "INDONESIA", lat: -2.2, lng: 114.2, tier: "coffee-major" },
  { label: "TIMOR-LESTE", lat: -9.8, lng: 126.4, tier: "coffee-minor" },
  { label: "PAPUA NEW GUINEA", lat: -6.4, lng: 145.5, tier: "coffee-minor" },
  { label: "AUSTRALIA", lat: -24.5, lng: 134.0, tier: "coffee-major" },

  // Reference Continents & Oceans (subtle cartographic context)
  { label: "CANADA", lat: 56.5, lng: -106.0, tier: "continent" },
  { label: "EUROPE", lat: 50.5, lng: 15.0, tier: "continent" },
  { label: "SAHARA", lat: 23.5, lng: 12.0, tier: "continent" },
  { label: "ARABIA", lat: 24.0, lng: 45.0, tier: "continent" },
  { label: "PACIFIC OCEAN", lat: 8.0, lng: -140.0, tier: "ocean" },
  { label: "ATLANTIC OCEAN", lat: 16.0, lng: -38.0, tier: "ocean" },
  { label: "INDIAN OCEAN", lat: -16.0, lng: 76.0, tier: "ocean" },
];

/**
 * Exact Equirectangular pixel mapping matching Three.js SphereGeometry UV layout
 * and atlas/src/domain/geo.ts latLngToVector3().
 */
export function latLngToCanvasXY(
  lat: number,
  lng: number,
  width: number,
  height: number,
): [number, number] {
  const x = ((lng + 180) / 360) * width;
  const y = ((90 - lat) / 180) * height;
  return [x, y];
}

/**
 * Decodes Natural Earth TopoJSON (`world-atlas/countries-110m.json`)
 * into clean polygon ring features tagged with ISO numeric & coffee alpha-2 codes.
 */
export function extractCountryPolygons(
  worldTopology: Topology<{ countries: GeometryCollection<{ name?: string }> }>,
): CountryPolygonFeature[] {
  const fc = feature(worldTopology, worldTopology.objects.countries);
  const result: CountryPolygonFeature[] = [];

  for (const feat of fc.features) {
    const isoNumeric = String(feat.id ?? "").padStart(3, "0");
    const alpha2 = ISO_NUMERIC_TO_ALPHA2[isoNumeric] ?? null;
    const name = feat.properties?.name ?? "";
    const rings: Array<Array<[number, number]>> = [];

    const geom = feat.geometry;
    if (geom?.type === "Polygon") {
      for (const ring of geom.coordinates) {
        rings.push(ring as Array<[number, number]>);
      }
    } else if (geom?.type === "MultiPolygon") {
      for (const poly of geom.coordinates) {
        for (const ring of poly) {
          rings.push(ring as Array<[number, number]>);
        }
      }
    }

    if (rings.length > 0) {
      result.push({ isoNumeric, alpha2, name, rings });
    }
  }

  return result;
}

/**
 * Builds a lookup map of ISO alpha-2 -> latitudeBand for highlighting coffee origins.
 */
export function buildCoffeeCountryBandMap(
  terroirs: MicroTerroir[],
): Record<string, "tropical" | "subtropical-edge"> {
  const map: Record<string, "tropical" | "subtropical-edge"> = {};
  for (const t of terroirs) {
    const band = t.latitudeBand === "subtropical-edge" ? "subtropical-edge" : "tropical";
    // Flag subtropical-edge origin nations distinctly (US, CN, TW, AU) while keeping others tropical
    if (!map[t.countryCode] || band === "subtropical-edge") {
      map[t.countryCode] = band;
    }
  }
  return map;
}

/**
 * Traces a single GeoJSON ring onto a 2D canvas without creating artifacts across the antimeridian.
 */
function traceRingOnCanvas(
  ctx: CanvasRenderingContext2D,
  ring: Array<[number, number]>,
  width: number,
  height: number,
): void {
  if (ring.length < 2) return;
  const [x0, y0] = latLngToCanvasXY(ring[0][1], ring[0][0], width, height);
  ctx.moveTo(x0, y0);
  for (let i = 1; i < ring.length; i += 1) {
    const prevLng = ring[i - 1][0];
    const currLng = ring[i][0];
    const [x, y] = latLngToCanvasXY(ring[i][1], currLng, width, height);
    if (Math.abs(currLng - prevLng) > 180) {
      ctx.moveTo(x, y);
    } else {
      ctx.lineTo(x, y);
    }
  }
  ctx.closePath();
}

export interface GlobeAtlasTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Renders 2048x1024 synchronized Albedo, Relief Bump, and Ocean/Land Roughness maps
 * directly in memory from Natural Earth 110m country polygons.
 */
export function createGlobeAtlasTextures(
  countries: CountryPolygonFeature[],
  coffeeBands: Record<string, "tropical" | "subtropical-edge">,
): GlobeAtlasTextures | null {
  if (typeof document === "undefined") return null;

  const W = 2048;
  const H = 1024;

  // --- 1. ALBEDO CARTOGRAPHIC TEXTURE ---
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext("2d");
  if (!ctx) return null;

  // Editorial ocean bathymetry gradient (rich botanical atlas slate-cerulean)
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, "#a7c0cc");
  oceanGrad.addColorStop(0.28, "#bad0da");
  oceanGrad.addColorStop(0.5, "#c4d8e0");
  oceanGrad.addColorStop(0.72, "#bad0da");
  oceanGrad.addColorStop(1.0, "#a7c0cc");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle Coffee Belt (±23.5°) & Subtropical Edge (23.5°–35°) ocean tint washes
  const [, yNorthEdge] = latLngToCanvasXY(35, 0, W, H);
  const [, yCancer] = latLngToCanvasXY(23.5, 0, W, H);
  const [, yEquator] = latLngToCanvasXY(0, 0, W, H);
  const [, yCapricorn] = latLngToCanvasXY(-23.5, 0, W, H);
  const [, ySouthEdge] = latLngToCanvasXY(-35, 0, W, H);

  ctx.fillStyle = "rgba(158, 75, 43, 0.065)";
  ctx.fillRect(0, yCancer, W, yCapricorn - yCancer);
  ctx.fillStyle = "rgba(44, 91, 70, 0.055)";
  ctx.fillRect(0, yNorthEdge, W, yCancer - yNorthEdge);
  ctx.fillRect(0, yCapricorn, W, ySouthEdge - yCapricorn);

  // Crisp cartographic graticule (every 15°)
  ctx.strokeStyle = "rgba(110, 125, 132, 0.22)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  for (let lng = -165; lng <= 180; lng += 15) {
    const [gx] = latLngToCanvasXY(0, lng, W, H);
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, H);
  }
  for (let lat = -75; lat <= 75; lat += 15) {
    const [, gy] = latLngToCanvasXY(lat, 0, W, H);
    ctx.moveTo(0, gy);
    ctx.lineTo(W, gy);
  }
  ctx.stroke();

  // Coastal shallow-water halo pass beneath landmasses
  ctx.save();
  ctx.beginPath();
  for (const c of countries) {
    for (const ring of c.rings) {
      traceRingOnCanvas(ctx, ring, W, H);
    }
  }
  ctx.strokeStyle = "rgba(232, 241, 243, 0.72)";
  ctx.lineWidth = 4.5;
  ctx.lineJoin = "round";
  ctx.stroke();
  ctx.restore();

  // Fill every country polygon (non-coffee parchment vs highlighted coffee origins)
  for (const c of countries) {
    const coffeeBand = c.alpha2 ? coffeeBands[c.alpha2] : undefined;
    ctx.beginPath();
    for (const ring of c.rings) {
      traceRingOnCanvas(ctx, ring, W, H);
    }

    if (coffeeBand === "tropical") {
      ctx.fillStyle = "#e4c592";
      ctx.strokeStyle = "#9e4b2b";
      ctx.lineWidth = 1.5;
    } else if (coffeeBand === "subtropical-edge") {
      ctx.fillStyle = "#b8d3c0";
      ctx.strokeStyle = "#2c5b46";
      ctx.lineWidth = 1.5;
    } else {
      ctx.fillStyle = "#efe8d8";
      ctx.strokeStyle = "#a99c87";
      ctx.lineWidth = 0.95;
    }

    ctx.fill();
    ctx.stroke();
  }

  // Equator (0°), Tropics (±23.5°), and Subtropical Edge (±35°) cartographic parallels
  ctx.save();
  ctx.strokeStyle = "rgba(158, 75, 43, 0.45)";
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.moveTo(0, yCancer);
  ctx.lineTo(W, yCancer);
  ctx.moveTo(0, yCapricorn);
  ctx.lineTo(W, yCapricorn);
  ctx.stroke();

  ctx.strokeStyle = "rgba(44, 91, 70, 0.42)";
  ctx.setLineDash([4, 6]);
  ctx.beginPath();
  ctx.moveTo(0, yNorthEdge);
  ctx.lineTo(W, yNorthEdge);
  ctx.moveTo(0, ySouthEdge);
  ctx.lineTo(W, ySouthEdge);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(140, 88, 54, 0.38)";
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, yEquator);
  ctx.lineTo(W, yEquator);
  ctx.stroke();
  ctx.restore();

  // Latitude belt cartographic callouts over Pacific/Atlantic oceans
  ctx.save();
  ctx.font = "600 10px Georgia, serif";
  ctx.fillStyle = "rgba(126, 62, 36, 0.72)";
  ctx.textAlign = "left";
  ctx.fillText("23.5° N · TROPIC OF CANCER", 180, yCancer - 5);
  ctx.fillText("23.5° S · TROPIC OF CAPRICORN", 180, yCapricorn + 12);
  ctx.fillStyle = "rgba(44, 91, 70, 0.72)";
  ctx.fillText("35° N · SUBTROPICAL EDGE", 180, yNorthEdge - 5);
  ctx.fillText("0° · EQUATOR", 180, yEquator - 5);
  ctx.restore();

  // Editorial country & ocean typography
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const item of CURATED_GLOBE_LABELS) {
    const [lx, ly] = latLngToCanvasXY(item.lat, item.lng, W, H);
    if (item.tier === "coffee-major") {
      ctx.font = "700 12px Georgia, 'Times New Roman', serif";
      ctx.lineWidth = 3.2;
      ctx.strokeStyle = "rgba(248, 243, 232, 0.85)";
      ctx.strokeText(item.label, lx, ly);
      ctx.fillStyle = "#3c281b";
      ctx.fillText(item.label, lx, ly);
    } else if (item.tier === "coffee-minor") {
      ctx.font = "600 8px Georgia, 'Times New Roman', serif";
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = "rgba(248, 243, 232, 0.88)";
      ctx.strokeText(item.label, lx, ly);
      ctx.fillStyle = "#4d3524";
      ctx.fillText(item.label, lx, ly);
    } else if (item.tier === "continent") {
      ctx.font = "500 11px Georgia, serif";
      ctx.fillStyle = "rgba(116, 102, 84, 0.6)";
      ctx.fillText(item.label, lx, ly);
    } else {
      ctx.font = "italic 500 12px Georgia, serif";
      ctx.fillStyle = "rgba(86, 112, 124, 0.58)";
      ctx.fillText(item.label, lx, ly);
    }
  }
  ctx.restore();

  // --- 2. CONTINENTAL RELIEF BUMP MAP ---
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = W;
  bumpCanvas.height = H;
  const bCtx = bumpCanvas.getContext("2d");
  if (!bCtx) return null;

  bCtx.fillStyle = "#4c4c4c";
  bCtx.fillRect(0, 0, W, H);
  for (const c of countries) {
    const isCoffee = Boolean(c.alpha2 && coffeeBands[c.alpha2]);
    bCtx.beginPath();
    for (const ring of c.rings) {
      traceRingOnCanvas(bCtx, ring, W, H);
    }
    bCtx.fillStyle = isCoffee ? "#c8c8c8" : "#a8a8a8";
    bCtx.strokeStyle = "#e0e0e0";
    bCtx.lineWidth = 1.6;
    bCtx.fill();
    bCtx.stroke();
  }

  // --- 3. OCEAN (SUBTLE SHEEN) VS LAND (MATTE PAPER) ROUGHNESS MAP ---
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = W;
  roughCanvas.height = H;
  const rCtx = roughCanvas.getContext("2d");
  if (!rCtx) return null;

  // Oceans: moderate subtle sheen (~0.48 roughness)
  rCtx.fillStyle = "#7a7a7a";
  rCtx.fillRect(0, 0, W, H);
  // Landmasses: tactile matte cartographic paper (~0.88 roughness)
  rCtx.beginPath();
  for (const c of countries) {
    for (const ring of c.rings) {
      traceRingOnCanvas(rCtx, ring, W, H);
    }
  }
  rCtx.fillStyle = "#e2e2e2";
  rCtx.fill();

  const albedoMap = new THREE.CanvasTexture(albedoCanvas);
  albedoMap.colorSpace = THREE.SRGBColorSpace;
  albedoMap.anisotropy = 8;
  albedoMap.needsUpdate = true;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = 4;
  bumpMap.needsUpdate = true;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;
  roughnessMap.needsUpdate = true;

  return { albedoMap, bumpMap, roughnessMap };
}

export function disposeGlobeAtlasTextures(textures: GlobeAtlasTextures | null): void {
  if (!textures) return;
  textures.albedoMap.dispose();
  textures.bumpMap.dispose();
  textures.roughnessMap.dispose();
}

/**
 * Projects country polygon rings onto 3D LineSegments floating slightly above
 * the globe surface so country borders remain vector-sharp at any zoom level.
 */
export function createCountryBorderGeometry(
  countries: CountryPolygonFeature[],
  radius: number,
): THREE.BufferGeometry {
  const positions: number[] = [];

  for (const country of countries) {
    for (const ring of country.rings) {
      for (let i = 0; i < ring.length - 1; i += 1) {
        const [lngA, latA] = ring[i];
        const [lngB, latB] = ring[i + 1];
        // Skip antimeridian wrap jumps
        if (Math.abs(lngB - lngA) > 180) continue;

        const a = latLngToVector3(latA, lngA, radius);
        const b = latLngToVector3(latB, lngB, radius);
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}
