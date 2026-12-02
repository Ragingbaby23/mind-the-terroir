export type Locale = "en" | "id";
export type DepthMode = "explorer" | "lab";
export type ActiveScene = "hero" | "globe" | "process" | "compare" | "about";
export type RenderTier = "3d-high" | "3d-balanced" | "lite-2d";

export interface BilingualText {
  en: string;
  id: string;
}

export type ProcessFamily =
  | "classic-regional"
  | "atmosphere-light"
  | "physical-stress"
  | "microbiological"
  | "substrate-flavor";

export type MacroRegion =
  | "africa"
  | "north-central-caribbean"
  | "south-america"
  | "asia-pacific"
  | "middle-east";

export interface SensoryVector {
  acidity: number; // 1..10
  sweetness: number; // 1..10
  body: number; // 1..10
  clarity: number; // 1..10
  aromaticIntensity: number; // 1..10
  fermentComplexity: number; // 1..10
}

export interface StageVisualConfig {
  skinState: "intact" | "depulped" | "split";
  mucilageCoverage: number; // 0..1
  parchmentState: "intact" | "wet-hulled" | "removed";
  vesselType:
    | "open-air"
    | "concrete-tank"
    | "sealed-steel"
    | "barrel"
    | "dark-chamber";
  gasMode: "o2-ambient" | "anoxic-sealed" | "co2-flush" | "n2-flush";
  lightEnv: "sunlight" | "shaded" | "dark-room-uv-zero";
  thermalState: "ambient" | "cryo-ice" | "warm-ferment" | "thermal-shock-cold";
  microbeOverlay: "wild" | "lab-lactic" | "yeast" | "koji-mycelium" | "none";
  liquidMedium:
    | "none"
    | "clean-water"
    | "hydro-submerged"
    | "mosto"
    | "osmotic-syrup";
  adjunctType: "none" | "co-ferment-botanical" | "post-infusion";
  dryingMethod:
    | "none"
    | "raised-bed"
    | "patio"
    | "dark-room-rack"
    | "monsoon-warehouse"
    | "osmotic";
  targetMoisturePct: number; // e.g., 65 -> 32 -> 11
}

export interface ProcessStage {
  index: 0 | 1 | 2 | 3 | 4 | 5;
  key:
    | "harvest"
    | "pretreatment"
    | "fermentation"
    | "post-ferment"
    | "drying"
    | "hulling";
  title: BilingualText;
  explorerSummary: BilingualText;
  labDetails: {
    biochemicalNote: BilingualText;
    tempCelsiusRange?: [number, number];
    durationHoursRange?: [number, number];
    phRange?: [number, number];
    brixRange?: [number, number];
    waterActivityRange?: [number, number];
    dominantMicrobes?: string[];
    defectRisk: BilingualText;
  };
  sensoryDelta: Partial<SensoryVector>;
  visual: StageVisualConfig;
}

export interface CoffeeProcess {
  id: string;
  family: ProcessFamily;
  tier: "hero-3d" | "modular-3d";
  name: BilingualText;
  aliases: string[];
  tagline: BilingualText;
  scientificClarification?: BilingualText;
  sensoryProfile: SensoryVector;
  labOverview: {
    oxygenState: BilingualText;
    uvExposure: BilingualText;
    typicalDurationHours: [number, number];
    typicalTempCelsius: [number, number];
    targetMoisturePct: [number, number];
    targetWaterActivity: [number, number];
    keyMicrobes: string[];
    citations: string[];
  };
  stages: [
    ProcessStage,
    ProcessStage,
    ProcessStage,
    ProcessStage,
    ProcessStage,
    ProcessStage,
  ];
  notableTerroirIds: string[];
}

export interface MicroTerroir {
  id: string;
  countryCode: string;
  countryName: BilingualText;
  regionName: BilingualText;
  macroRegion: MacroRegion;
  editorialTier: "tier-1-deep" | "tier-2-summary";
  coordinates: { lat: number; lng: number };
  elevationMasl: [number, number];
  latitudeBand: "equatorial" | "tropical" | "subtropical-edge";
  latitudeElevationNote: BilingualText;
  soilGeology: BilingualText;
  microclimate: BilingualText;
  keyVarietals: string[];
  sensoryProfile: SensoryVector;
  explorerSummary: BilingualText;
  labMicrobiotaNote?: BilingualText;
  signatureProcessIds: string[];
}

export type GlossaryCategory = "biochemistry" | "process" | "terroir";

export interface GlossaryEntry {
  id: string;
  term: BilingualText;
  category: GlossaryCategory;
  shortDef: BilingualText;
  labNote: BilingualText;
}
