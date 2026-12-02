import type {
  BilingualText,
  CoffeeProcess,
  ProcessStage,
  SensoryVector,
  StageVisualConfig,
} from "./types";

export interface StageDiff {
  index: ProcessStage["index"];
  key: ProcessStage["key"];
  titleA: BilingualText;
  titleB: BilingualText;
  diverges: boolean;
  visualDiffKeys: string[];
  summaryA: BilingualText;
  summaryB: BilingualText;
}

export interface BilingualLabDiff {
  a: BilingualText;
  b: BilingualText;
  differs: boolean;
}

export interface RangeLabDiff {
  a: [number, number];
  b: [number, number];
  deltaMin: number;
  deltaMax: number;
  differs: boolean;
}

export interface MicrobesLabDiff {
  a: string[];
  b: string[];
  shared: string[];
  onlyA: string[];
  onlyB: string[];
  differs: boolean;
}

export interface LabDiff {
  oxygenState: BilingualLabDiff;
  uvExposure: BilingualLabDiff;
  typicalDurationHours: RangeLabDiff;
  typicalTempCelsius: RangeLabDiff;
  targetMoisturePct: RangeLabDiff;
  targetWaterActivity: RangeLabDiff;
  keyMicrobes: MicrobesLabDiff;
}

export interface ProcessComparison {
  isIdentical: boolean;
  suggestedPair?: [string, string];
  stageDiffs: StageDiff[];
  labDiff: LabDiff;
  sensoryDiff: SensoryVector;
}

const VISUAL_KEYS: (keyof StageVisualConfig)[] = [
  "skinState",
  "mucilageCoverage",
  "parchmentState",
  "vesselType",
  "gasMode",
  "lightEnv",
  "thermalState",
  "microbeOverlay",
  "liquidMedium",
  "adjunctType",
  "dryingMethod",
  "targetMoisturePct",
];

const SUGGESTED_CONTRAST_PARTNER: Record<string, string> = {
  "fully-washed": "dark-room-fermentation",
  "dark-room-fermentation": "fully-washed",
  "co-fermentation": "infused-coffee",
  "infused-coffee": "co-fermentation",
  "anoxic-fermentation": "carbonic-maceration",
  "carbonic-maceration": "anoxic-fermentation",
  natural: "fully-washed",
  "wet-hulled-giling-basah": "fully-washed",
  "thermal-shock": "cryo-maceration",
  "lactic-fermentation": "yeast-inoculated",
};

function roundDelta(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function compareBilingual(a: BilingualText, b: BilingualText): BilingualLabDiff {
  return {
    a,
    b,
    differs: a.en !== b.en || a.id !== b.id,
  };
}

function compareRange(
  a: [number, number],
  b: [number, number],
): RangeLabDiff {
  const deltaMin = roundDelta(a[0] - b[0]);
  const deltaMax = roundDelta(a[1] - b[1]);
  return {
    a: [a[0], a[1]],
    b: [b[0], b[1]],
    deltaMin,
    deltaMax,
    differs: deltaMin !== 0 || deltaMax !== 0,
  };
}

function compareMicrobes(a: string[], b: string[]): MicrobesLabDiff {
  const setA = new Set(a);
  const setB = new Set(b);
  const shared = a.filter((m) => setB.has(m));
  const onlyA = a.filter((m) => !setB.has(m));
  const onlyB = b.filter((m) => !setA.has(m));
  return {
    a: [...a],
    b: [...b],
    shared,
    onlyA,
    onlyB,
    differs: onlyA.length > 0 || onlyB.length > 0,
  };
}

function getSuggestedPair(processId: string): [string, string] {
  const partner =
    SUGGESTED_CONTRAST_PARTNER[processId] ??
    (processId === "fully-washed" ? "dark-room-fermentation" : "fully-washed");
  return [processId, partner];
}

export function compareProcesses(
  processA: CoffeeProcess,
  processB: CoffeeProcess,
): ProcessComparison {
  const isIdentical = processA.id === processB.id;

  const stageDiffs: StageDiff[] = processA.stages.map((stageA, idx) => {
    const stageB = processB.stages[idx];
    const visualDiffKeys = isIdentical
      ? []
      : VISUAL_KEYS.filter((key) => stageA.visual[key] !== stageB.visual[key]);

    return {
      index: stageA.index,
      key: stageA.key,
      titleA: stageA.title,
      titleB: stageB.title,
      diverges: !isIdentical && visualDiffKeys.length > 0,
      visualDiffKeys,
      summaryA: stageA.explorerSummary,
      summaryB: stageB.explorerSummary,
    };
  });

  const labA = processA.labOverview;
  const labB = processB.labOverview;

  const labDiff: LabDiff = {
    oxygenState: compareBilingual(labA.oxygenState, labB.oxygenState),
    uvExposure: compareBilingual(labA.uvExposure, labB.uvExposure),
    typicalDurationHours: compareRange(
      labA.typicalDurationHours,
      labB.typicalDurationHours,
    ),
    typicalTempCelsius: compareRange(
      labA.typicalTempCelsius,
      labB.typicalTempCelsius,
    ),
    targetMoisturePct: compareRange(
      labA.targetMoisturePct,
      labB.targetMoisturePct,
    ),
    targetWaterActivity: compareRange(
      labA.targetWaterActivity,
      labB.targetWaterActivity,
    ),
    keyMicrobes: compareMicrobes(labA.keyMicrobes, labB.keyMicrobes),
  };

  const sensoryDiff: SensoryVector = {
    acidity: roundDelta(
      processA.sensoryProfile.acidity - processB.sensoryProfile.acidity,
    ),
    sweetness: roundDelta(
      processA.sensoryProfile.sweetness - processB.sensoryProfile.sweetness,
    ),
    body: roundDelta(
      processA.sensoryProfile.body - processB.sensoryProfile.body,
    ),
    clarity: roundDelta(
      processA.sensoryProfile.clarity - processB.sensoryProfile.clarity,
    ),
    aromaticIntensity: roundDelta(
      processA.sensoryProfile.aromaticIntensity -
        processB.sensoryProfile.aromaticIntensity,
    ),
    fermentComplexity: roundDelta(
      processA.sensoryProfile.fermentComplexity -
        processB.sensoryProfile.fermentComplexity,
    ),
  };

  return {
    isIdentical,
    ...(isIdentical ? { suggestedPair: getSuggestedPair(processA.id) } : {}),
    stageDiffs,
    labDiff,
    sensoryDiff,
  };
}
