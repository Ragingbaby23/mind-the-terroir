import * as THREE from "three";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import { latLngToVector3, type Vec3Tuple } from "@/domain/geo";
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
  { label: "THAILAND", lat: 15.8, lng: 99.6, tier: "coffee-minor" },
  { label: "VIETNAM", lat: 13.6, lng: 109.2, tier: "coffee-minor" },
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

export interface HighlandRangeSpec {
  name: string;
  /** Ordered spine coordinates [lng, lat] */
  spine: Array<[number, number]>;
  widthDeg: number;
  intensity: number;
}

/**
 * Major volcanic cordilleras and highland plateaus where specialty coffee grows.
 * Rendered as subtle relief shading & bump elevation across the cartographic globe.
 */
export const COFFEE_HIGHLAND_RANGES: HighlandRangeSpec[] = [
  // Andes Cordillera (Colombia -> Ecuador -> Peru -> Bolivia)
  {
    name: "Andes Cordillera",
    spine: [
      [-74.5, 7.0],
      [-76.0, 2.5],
      [-78.5, -1.5],
      [-77.2, -9.0],
      [-72.0, -14.0],
      [-67.5, -17.5],
    ],
    widthDeg: 5.5,
    intensity: 0.95,
  },
  // Central American Volcanic Arc (Southern Mexico -> Panama)
  {
    name: "Sierra Madre & Central American Volcanic Arc",
    spine: [
      [-97.5, 17.5],
      [-91.5, 15.0],
      [-88.0, 14.2],
      [-84.0, 10.0],
      [-82.4, 8.8],
    ],
    widthDeg: 3.4,
    intensity: 0.85,
  },
  // Brazilian Cerrado & Mantiqueira Highlands
  {
    name: "Mantiqueira & Mogiana Highlands",
    spine: [
      [-48.5, -18.5],
      [-45.5, -21.8],
      [-42.0, -20.0],
    ],
    widthDeg: 5.0,
    intensity: 0.62,
  },
  // Ethiopian Highlands & East African Great Rift
  {
    name: "Ethiopian & East African Rift Highlands",
    spine: [
      [38.0, 11.5],
      [38.5, 6.5],
      [36.8, -0.5],
      [30.0, -1.8],
      [35.8, -4.5],
      [34.2, -11.5],
    ],
    widthDeg: 4.8,
    intensity: 0.95,
  },
  // Yemen Haraz & Sarawat Mountains
  {
    name: "Haraz Highlands",
    spine: [
      [43.6, 15.8],
      [44.2, 14.0],
    ],
    widthDeg: 2.8,
    intensity: 0.85,
  },
  // Indonesian Volcanic Arc (Aceh Gayo -> Sumatra Barisan -> Java -> Bali -> Flores)
  {
    name: "Nusantara Volcanic Arc",
    spine: [
      [96.8, 4.7],
      [99.5, 1.5],
      [102.5, -2.5],
      [107.6, -7.0],
      [111.5, -7.8],
      [115.3, -8.3],
      [121.0, -8.7],
    ],
    widthDeg: 2.6,
    intensity: 0.92,
  },
  // Sulawesi Toraja & Papua Highlands
  {
    name: "Toraja & New Guinea Highlands",
    spine: [
      [119.8, -2.9],
      [120.2, -3.5],
    ],
    widthDeg: 2.2,
    intensity: 0.82,
  },
  {
    name: "Papua New Guinea Highlands",
    spine: [
      [142.5, -5.4],
      [145.6, -6.1],
      [147.2, -7.5],
    ],
    widthDeg: 2.8,
    intensity: 0.85,
  },
  // Yunnan Hengduan & Northern Thailand Highlands
  {
    name: "Yunnan & Shan Highlands",
    spine: [
      [99.2, 24.8],
      [100.8, 22.8],
      [99.0, 19.2],
    ],
    widthDeg: 4.0,
    intensity: 0.78,
  },
  // Western Ghats India & Central Highlands Vietnam
  {
    name: "Western Ghats",
    spine: [
      [75.5, 13.5],
      [76.8, 10.5],
    ],
    widthDeg: 2.6,
    intensity: 0.72,
  },
  {
    name: "Da Lat Central Highlands",
    spine: [
      [108.0, 14.0],
      [108.4, 11.9],
    ],
    widthDeg: 2.5,
    intensity: 0.75,
  },
];

export interface GlobeAtlasTextures {
  albedoMap: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
}

/**
 * Renders synchronized high-resolution (up to 4096x2048) Albedo, Topographic Relief Bump,
 * and Ocean/Land Roughness maps directly in memory from Natural Earth 50m/110m country polygons.
 */
export function createGlobeAtlasTextures(
  countries: CountryPolygonFeature[],
  coffeeBands: Record<string, "tropical" | "subtropical-edge">,
  maxWidth = 4096,
): GlobeAtlasTextures | null {
  if (typeof document === "undefined") return null;

  const W = maxWidth >= 4096 ? 4096 : 2048;
  const H = W / 2;
  const sc = W / 2048;

  // --- 1. ALBEDO CARTOGRAPHIC TEXTURE ---
  const albedoCanvas = document.createElement("canvas");
  albedoCanvas.width = W;
  albedoCanvas.height = H;
  const ctx = albedoCanvas.getContext("2d");
  if (!ctx) return null;

  // Deep editorial bathymetry gradient (rich botanical atlas slate-cerulean)
  const oceanGrad = ctx.createLinearGradient(0, 0, 0, H);
  oceanGrad.addColorStop(0.0, "#9ab5c3");
  oceanGrad.addColorStop(0.24, "#aec7d4");
  oceanGrad.addColorStop(0.5, "#bed4de");
  oceanGrad.addColorStop(0.76, "#aec7d4");
  oceanGrad.addColorStop(1.0, "#9ab5c3");
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, W, H);

  // Subtle Coffee Belt (±23.5°) & Subtropical Edge (23.5°–35°) ocean tint washes
  const [, yNorthEdge] = latLngToCanvasXY(35, 0, W, H);
  const [, yCancer] = latLngToCanvasXY(23.5, 0, W, H);
  const [, yEquator] = latLngToCanvasXY(0, 0, W, H);
  const [, yCapricorn] = latLngToCanvasXY(-23.5, 0, W, H);
  const [, ySouthEdge] = latLngToCanvasXY(-35, 0, W, H);

  ctx.fillStyle = "rgba(158, 75, 43, 0.062)";
  ctx.fillRect(0, yCancer, W, yCapricorn - yCancer);
  ctx.fillStyle = "rgba(44, 91, 70, 0.052)";
  ctx.fillRect(0, yNorthEdge, W, yCancer - yNorthEdge);
  ctx.fillRect(0, yCapricorn, W, ySouthEdge - yCapricorn);

  // Crisp cartographic graticule (every 15° major, subtle 5° equatorial ticks)
  ctx.strokeStyle = "rgba(102, 120, 128, 0.22)";
  ctx.lineWidth = 0.85 * sc;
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

  // Multi-contour coastal bathymetry shelves beneath landmasses (outer shelf -> shallow turquoise rim)
  ctx.save();
  ctx.beginPath();
  for (const c of countries) {
    for (const ring of c.rings) {
      traceRingOnCanvas(ctx, ring, W, H);
    }
  }
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(210, 229, 236, 0.36)";
  ctx.lineWidth = 11.5 * sc;
  ctx.stroke();
  ctx.strokeStyle = "rgba(229, 240, 243, 0.62)";
  ctx.lineWidth = 5.4 * sc;
  ctx.stroke();
  ctx.strokeStyle = "rgba(244, 248, 247, 0.82)";
  ctx.lineWidth = 2.2 * sc;
  ctx.stroke();
  ctx.restore();

  // Fill every country polygon (non-coffee warm parchment vs highlighted coffee origins)
  for (const c of countries) {
    const coffeeBand = c.alpha2 ? coffeeBands[c.alpha2] : undefined;
    ctx.beginPath();
    for (const ring of c.rings) {
      traceRingOnCanvas(ctx, ring, W, H);
    }

    if (coffeeBand === "tropical") {
      ctx.fillStyle = "#e5c590";
      ctx.strokeStyle = "#984728";
      ctx.lineWidth = 1.45 * sc;
    } else if (coffeeBand === "subtropical-edge") {
      ctx.fillStyle = "#b7d3bf";
      ctx.strokeStyle = "#2b5944";
      ctx.lineWidth = 1.45 * sc;
    } else {
      ctx.fillStyle = "#efe8d8";
      ctx.strokeStyle = "#a69882";
      ctx.lineWidth = 0.9 * sc;
    }

    ctx.fill();
    ctx.stroke();
  }

  // Paint soft volcanic cordillera & coffee highland hypsometric relief clipped to land
  ctx.save();
  ctx.beginPath();
  for (const c of countries) {
    for (const ring of c.rings) {
      traceRingOnCanvas(ctx, ring, W, H);
    }
  }
  ctx.clip();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const range of COFFEE_HIGHLAND_RANGES) {
    if (range.spine.length < 2) continue;
    const widthPx = (range.widthDeg / 360) * W;
    ctx.beginPath();
    range.spine.forEach(([lng, lat], idx) => {
      const [rx, ry] = latLngToCanvasXY(lat, lng, W, H);
      if (idx === 0) ctx.moveTo(rx, ry);
      else ctx.lineTo(rx, ry);
    });
    // Outer foothill shadow wash
    ctx.strokeStyle = `rgba(148, 86, 48, ${(0.14 * range.intensity).toFixed(3)})`;
    ctx.lineWidth = widthPx * 1.15;
    ctx.stroke();
    // Mid-slope warm ochre ridge
    ctx.strokeStyle = `rgba(166, 98, 52, ${(0.2 * range.intensity).toFixed(3)})`;
    ctx.lineWidth = widthPx * 0.56;
    ctx.stroke();
    // High alpine crest sunlit highlight
    ctx.strokeStyle = `rgba(246, 232, 206, ${(0.24 * range.intensity).toFixed(3)})`;
    ctx.lineWidth = widthPx * 0.18;
    ctx.stroke();
  }
  ctx.restore();

  // Equator (0°), Tropics (±23.5°), and Subtropical Edge (±35°) cartographic parallels
  ctx.save();
  ctx.strokeStyle = "rgba(158, 75, 43, 0.48)";
  ctx.lineWidth = 1.2 * sc;
  ctx.setLineDash([8 * sc, 6 * sc]);
  ctx.beginPath();
  ctx.moveTo(0, yCancer);
  ctx.lineTo(W, yCancer);
  ctx.moveTo(0, yCapricorn);
  ctx.lineTo(W, yCapricorn);
  ctx.stroke();

  ctx.strokeStyle = "rgba(44, 91, 70, 0.44)";
  ctx.setLineDash([4 * sc, 6 * sc]);
  ctx.beginPath();
  ctx.moveTo(0, yNorthEdge);
  ctx.lineTo(W, yNorthEdge);
  ctx.moveTo(0, ySouthEdge);
  ctx.lineTo(W, ySouthEdge);
  ctx.stroke();

  ctx.setLineDash([]);
  ctx.strokeStyle = "rgba(140, 88, 54, 0.4)";
  ctx.lineWidth = 1.1 * sc;
  ctx.beginPath();
  ctx.moveTo(0, yEquator);
  ctx.lineTo(W, yEquator);
  ctx.stroke();
  ctx.restore();

  // Latitude belt cartographic callouts over Pacific/Atlantic oceans
  ctx.save();
  ctx.font = `600 ${Math.round(10 * sc)}px Georgia, serif`;
  ctx.fillStyle = "rgba(126, 62, 36, 0.74)";
  ctx.textAlign = "left";
  ctx.fillText("23.5° N · TROPIC OF CANCER", 180 * sc, yCancer - 5 * sc);
  ctx.fillText("23.5° S · TROPIC OF CAPRICORN", 180 * sc, yCapricorn + 12 * sc);
  ctx.fillStyle = "rgba(44, 91, 70, 0.74)";
  ctx.fillText("35° N · SUBTROPICAL EDGE", 180 * sc, yNorthEdge - 5 * sc);
  ctx.fillText("35° S · SUBTROPICAL EDGE", 180 * sc, ySouthEdge + 12 * sc);
  ctx.fillText("0° · EQUATOR", 180 * sc, yEquator - 5 * sc);
  ctx.restore();

  // Subtle editorial meridian ticks along the Equator
  ctx.save();
  ctx.font = `500 ${Math.round(8 * sc)}px ui-monospace, monospace`;
  ctx.fillStyle = "rgba(92, 108, 118, 0.56)";
  ctx.textAlign = "center";
  for (let lng = -150; lng <= 150; lng += 30) {
    if (lng === 0) continue;
    const [mx] = latLngToCanvasXY(0, lng, W, H);
    const label = lng > 0 ? `${lng}°E` : `${Math.abs(lng)}°W`;
    ctx.fillText(label, mx, yEquator + 11 * sc);
  }
  ctx.restore();

  // Editorial country & ocean typography
  ctx.save();
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  for (const item of CURATED_GLOBE_LABELS) {
    const [lx, ly] = latLngToCanvasXY(item.lat, item.lng, W, H);
    if (item.tier === "coffee-major") {
      ctx.font = `700 ${Math.round(12 * sc)}px Georgia, 'Times New Roman', serif`;
      ctx.lineWidth = 3.2 * sc;
      ctx.strokeStyle = "rgba(248, 243, 232, 0.88)";
      ctx.strokeText(item.label, lx, ly);
      ctx.fillStyle = "#3a2518";
      ctx.fillText(item.label, lx, ly);
    } else if (item.tier === "coffee-minor") {
      ctx.font = `600 ${Math.round(8.2 * sc)}px Georgia, 'Times New Roman', serif`;
      ctx.lineWidth = 2.4 * sc;
      ctx.strokeStyle = "rgba(248, 243, 232, 0.9)";
      ctx.strokeText(item.label, lx, ly);
      ctx.fillStyle = "#4b3220";
      ctx.fillText(item.label, lx, ly);
    } else if (item.tier === "continent") {
      ctx.font = `500 ${Math.round(11 * sc)}px Georgia, serif`;
      ctx.fillStyle = "rgba(116, 102, 84, 0.58)";
      ctx.fillText(item.label, lx, ly);
    } else {
      ctx.font = `italic 500 ${Math.round(12 * sc)}px Georgia, serif`;
      ctx.fillStyle = "rgba(82, 108, 120, 0.58)";
      ctx.fillText(item.label, lx, ly);
    }
  }
  ctx.restore();

  // --- 2. CONTINENTAL & VOLCANIC HIGHLAND RELIEF BUMP MAP ---
  const bumpW = Math.min(2048, W);
  const bumpH = bumpW / 2;
  const bumpSc = bumpW / 2048;
  const bumpCanvas = document.createElement("canvas");
  bumpCanvas.width = bumpW;
  bumpCanvas.height = bumpH;
  const bCtx = bumpCanvas.getContext("2d");
  if (!bCtx) return null;

  bCtx.fillStyle = "#424242";
  bCtx.fillRect(0, 0, bumpW, bumpH);
  for (const c of countries) {
    const isCoffee = Boolean(c.alpha2 && coffeeBands[c.alpha2]);
    bCtx.beginPath();
    for (const ring of c.rings) {
      traceRingOnCanvas(bCtx, ring, bumpW, bumpH);
    }
    bCtx.fillStyle = isCoffee ? "#b2b2b2" : "#969696";
    bCtx.strokeStyle = "#cccccc";
    bCtx.lineWidth = 1.4 * bumpSc;
    bCtx.fill();
    bCtx.stroke();
  }
  // Sculpt raised volcanic coffee highlands directly into the bump map
  bCtx.save();
  bCtx.lineCap = "round";
  bCtx.lineJoin = "round";
  for (const range of COFFEE_HIGHLAND_RANGES) {
    if (range.spine.length < 2) continue;
    const widthPx = (range.widthDeg / 360) * bumpW;
    bCtx.beginPath();
    range.spine.forEach(([lng, lat], idx) => {
      const [rx, ry] = latLngToCanvasXY(lat, lng, bumpW, bumpH);
      if (idx === 0) bCtx.moveTo(rx, ry);
      else bCtx.lineTo(rx, ry);
    });
    bCtx.strokeStyle = `rgba(218, 218, 218, ${(0.55 * range.intensity).toFixed(3)})`;
    bCtx.lineWidth = widthPx * 0.9;
    bCtx.stroke();
    bCtx.strokeStyle = `rgba(255, 255, 255, ${(0.72 * range.intensity).toFixed(3)})`;
    bCtx.lineWidth = widthPx * 0.34;
    bCtx.stroke();
  }
  bCtx.restore();

  // --- 3. OCEAN (SUBTLE SHEEN) VS LAND (MATTE PAPER) ROUGHNESS MAP ---
  const roughCanvas = document.createElement("canvas");
  roughCanvas.width = bumpW;
  roughCanvas.height = bumpH;
  const rCtx = roughCanvas.getContext("2d");
  if (!rCtx) return null;

  // Oceans: silky subtle specular sheen (~0.42 roughness)
  rCtx.fillStyle = "#6c6c6c";
  rCtx.fillRect(0, 0, bumpW, bumpH);
  // Landmasses: tactile matte cartographic cotton paper (~0.9 roughness)
  rCtx.beginPath();
  for (const c of countries) {
    for (const ring of c.rings) {
      traceRingOnCanvas(rCtx, ring, bumpW, bumpH);
    }
  }
  rCtx.fillStyle = "#e6e6e6";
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
 * the globe surface with optional angular decimation (`minStepDeg`) so 50m coastlines
 * stay vector-sharp while keeping GPU vertex counts fast on mobile devices.
 */
export function createCountryBorderGeometry(
  countries: CountryPolygonFeature[],
  radius: number,
  minStepDeg = 0,
): THREE.BufferGeometry {
  const positions: number[] = [];
  const minStepSq = minStepDeg * minStepDeg;

  for (const country of countries) {
    for (const ring of country.rings) {
      if (ring.length < 2) continue;
      let prevLng = ring[0][0];
      let prevLat = ring[0][1];

      for (let i = 1; i < ring.length; i += 1) {
        const [currLng, currLat] = ring[i];
        const isLast = i === ring.length - 1;

        // Skip antimeridian wrap jumps
        if (Math.abs(currLng - prevLng) > 180) {
          prevLng = currLng;
          prevLat = currLat;
          continue;
        }

        if (!isLast && minStepSq > 0) {
          const dLng = currLng - prevLng;
          const dLat = currLat - prevLat;
          if (dLng * dLng + dLat * dLat < minStepSq) {
            continue;
          }
        }

        const a = latLngToVector3(prevLat, prevLng, radius);
        const b = latLngToVector3(currLat, currLng, radius);
        positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
        prevLng = currLng;
        prevLat = currLat;
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/**
 * Builds a 3D LineSegments BufferGeometry from ordered geodesic arc sample points.
 */
export function createGeodesicArcGeometry(samples: Vec3Tuple[]): THREE.BufferGeometry {
  const positions: number[] = [];
  for (let i = 0; i < samples.length - 1; i += 1) {
    const a = samples[i];
    const b = samples[i + 1];
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}
