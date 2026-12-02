import type {
  CoffeeProcess,
  ProcessStage,
  SensoryVector,
  StageVisualConfig,
} from "@/domain/types";

export interface InterpolatedStageState {
  progress: number;
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5;
  fromStage: ProcessStage;
  toStage: ProcessStage;
  localT: number;
  moisturePct: number;
  mucilageCoverage: number;
  skinOpacity: number;
  parchmentOpacity: number;
  darkRoomFactor: number;
  anoxicFactor: number;
  lightEnv: StageVisualConfig["lightEnv"];
  vesselType: StageVisualConfig["vesselType"];
  microbeOverlay: StageVisualConfig["microbeOverlay"];
  liquidMedium: StageVisualConfig["liquidMedium"];
  beanColorHex: string;
  sensory: SensoryVector;
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function skinValue(state: StageVisualConfig["skinState"]): number {
  if (state === "intact") return 1;
  if (state === "split") return 0.55;
  return 0;
}

function parchmentValue(state: StageVisualConfig["parchmentState"]): number {
  if (state === "intact") return 1;
  if (state === "wet-hulled") return 0.35;
  return 0;
}

function darkRoomValue(env: StageVisualConfig["lightEnv"]): number {
  if (env === "dark-room-uv-zero") return 1;
  if (env === "shaded") return 0.35;
  return 0;
}

function anoxicValue(gas: StageVisualConfig["gasMode"]): number {
  return gas === "o2-ambient" ? 0 : 1;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) =>
    Math.max(0, Math.min(255, Math.round(n)))
      .toString(16)
      .padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function lerpHex(hexA: string, hexB: string, t: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  return rgbToHex(lerp(r1, r2, t), lerp(g1, g2, t), lerp(b1, b2, t));
}

function stageCoreColor(stage: ProcessStage): string {
  const v = stage.visual;
  if (v.parchmentState === "removed") {
    return "#7b9374"; // Sage green coffee bean
  }
  if (v.dryingMethod !== "none") {
    return "#cbb693"; // Dry golden parchment
  }
  if (v.skinState === "intact") {
    return v.lightEnv === "dark-room-uv-zero" ? "#7a1d28" : "#9e232b"; // Deep ripe cherry
  }
  if (v.mucilageCoverage > 0.35) {
    return "#d4a66a"; // Golden mucilage-coated parchment
  }
  return "#dfd1b5"; // Clean washed parchment
}

function cumulativeSensoryAt(
  process: CoffeeProcess,
  index: number,
): SensoryVector {
  const base: SensoryVector = {
    acidity: Math.max(1, process.sensoryProfile.acidity - 2),
    sweetness: Math.max(1, process.sensoryProfile.sweetness - 2),
    body: Math.max(1, process.sensoryProfile.body - 1),
    clarity: Math.max(1, process.sensoryProfile.clarity - 2),
    aromaticIntensity: Math.max(1, process.sensoryProfile.aromaticIntensity - 2),
    fermentComplexity: Math.max(1, process.sensoryProfile.fermentComplexity - 2),
  };

  for (let i = 0; i <= index; i += 1) {
    const delta = process.stages[i].sensoryDelta;
    if (delta.acidity !== undefined) base.acidity = delta.acidity;
    if (delta.sweetness !== undefined) base.sweetness = delta.sweetness;
    if (delta.body !== undefined) base.body = delta.body;
    if (delta.clarity !== undefined) base.clarity = delta.clarity;
    if (delta.aromaticIntensity !== undefined) {
      base.aromaticIntensity = delta.aromaticIntensity;
    }
    if (delta.fermentComplexity !== undefined) {
      base.fermentComplexity = delta.fermentComplexity;
    }
  }
  return base;
}

export function interpolateProcessStage(
  process: CoffeeProcess,
  rawProgress: number,
): InterpolatedStageState {
  const progress = clamp01(rawProgress);
  const scaled = progress * 5;
  const fromIdx = Math.min(5, Math.floor(scaled)) as 0 | 1 | 2 | 3 | 4 | 5;
  const toIdx = Math.min(5, Math.ceil(scaled)) as 0 | 1 | 2 | 3 | 4 | 5;
  const localT = fromIdx === toIdx ? 0 : scaled - fromIdx;
  const stageIndex = Math.round(scaled) as 0 | 1 | 2 | 3 | 4 | 5;

  const fromStage = process.stages[fromIdx];
  const toStage = process.stages[toIdx];
  const activeStage = localT >= 0.5 ? toStage : fromStage;

  const sFrom = cumulativeSensoryAt(process, fromIdx);
  const sTo = cumulativeSensoryAt(process, toIdx);

  return {
    progress,
    stageIndex,
    fromStage,
    toStage,
    localT,
    moisturePct: Number(
      lerp(
        fromStage.visual.targetMoisturePct,
        toStage.visual.targetMoisturePct,
        localT,
      ).toFixed(1),
    ),
    mucilageCoverage: lerp(
      fromStage.visual.mucilageCoverage,
      toStage.visual.mucilageCoverage,
      localT,
    ),
    skinOpacity: lerp(
      skinValue(fromStage.visual.skinState),
      skinValue(toStage.visual.skinState),
      localT,
    ),
    parchmentOpacity: lerp(
      parchmentValue(fromStage.visual.parchmentState),
      parchmentValue(toStage.visual.parchmentState),
      localT,
    ),
    darkRoomFactor: lerp(
      darkRoomValue(fromStage.visual.lightEnv),
      darkRoomValue(toStage.visual.lightEnv),
      localT,
    ),
    anoxicFactor: lerp(
      anoxicValue(fromStage.visual.gasMode),
      anoxicValue(toStage.visual.gasMode),
      localT,
    ),
    lightEnv: activeStage.visual.lightEnv,
    vesselType: activeStage.visual.vesselType,
    microbeOverlay: activeStage.visual.microbeOverlay,
    liquidMedium: activeStage.visual.liquidMedium,
    beanColorHex: lerpHex(
      stageCoreColor(fromStage),
      stageCoreColor(toStage),
      localT,
    ),
    sensory: {
      acidity: Number(lerp(sFrom.acidity, sTo.acidity, localT).toFixed(1)),
      sweetness: Number(lerp(sFrom.sweetness, sTo.sweetness, localT).toFixed(1)),
      body: Number(lerp(sFrom.body, sTo.body, localT).toFixed(1)),
      clarity: Number(lerp(sFrom.clarity, sTo.clarity, localT).toFixed(1)),
      aromaticIntensity: Number(
        lerp(sFrom.aromaticIntensity, sTo.aromaticIntensity, localT).toFixed(1),
      ),
      fermentComplexity: Number(
        lerp(sFrom.fermentComplexity, sTo.fermentComplexity, localT).toFixed(1),
      ),
    },
  };
}
