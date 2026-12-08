import { z } from "zod";
import type {
  CoffeeProcess,
  GlossaryEntry,
  MicroTerroir,
  VarietiesAtlasData,
} from "./types";

const nonEmptyText = z.string().trim().min(1, "Text must not be empty");

export const BilingualTextSchema = z.object({
  en: nonEmptyText,
  id: nonEmptyText,
});

const rangeTuple = z
  .tuple([z.number(), z.number()])
  .refine(([min, max]) => min <= max, "Range min must be <= max");

const sensoryScore = z.number().min(1).max(10);

export const SensoryVectorSchema = z.object({
  acidity: sensoryScore,
  sweetness: sensoryScore,
  body: sensoryScore,
  clarity: sensoryScore,
  aromaticIntensity: sensoryScore,
  fermentComplexity: sensoryScore,
});

export const StageVisualConfigSchema = z.object({
  skinState: z.enum(["intact", "depulped", "split"]),
  mucilageCoverage: z.number().min(0).max(1),
  parchmentState: z.enum(["intact", "wet-hulled", "removed"]),
  vesselType: z.enum([
    "open-air",
    "concrete-tank",
    "sealed-steel",
    "barrel",
    "dark-chamber",
  ]),
  gasMode: z.enum(["o2-ambient", "anoxic-sealed", "co2-flush", "n2-flush"]),
  lightEnv: z.enum(["sunlight", "shaded", "dark-room-uv-zero"]),
  thermalState: z.enum([
    "ambient",
    "cryo-ice",
    "warm-ferment",
    "thermal-shock-cold",
  ]),
  microbeOverlay: z.enum([
    "wild",
    "lab-lactic",
    "yeast",
    "koji-mycelium",
    "none",
  ]),
  liquidMedium: z.enum([
    "none",
    "clean-water",
    "hydro-submerged",
    "mosto",
    "osmotic-syrup",
  ]),
  adjunctType: z.enum(["none", "co-ferment-botanical", "post-infusion"]),
  dryingMethod: z.enum([
    "none",
    "raised-bed",
    "patio",
    "dark-room-rack",
    "monsoon-warehouse",
    "osmotic",
  ]),
  targetMoisturePct: z.number().min(5).max(80),
});

export const ProcessStageSchema = z.object({
  index: z.union([
    z.literal(0),
    z.literal(1),
    z.literal(2),
    z.literal(3),
    z.literal(4),
    z.literal(5),
  ]),
  key: z.enum([
    "harvest",
    "pretreatment",
    "fermentation",
    "post-ferment",
    "drying",
    "hulling",
  ]),
  title: BilingualTextSchema,
  explorerSummary: BilingualTextSchema,
  labDetails: z.object({
    biochemicalNote: BilingualTextSchema,
    tempCelsiusRange: rangeTuple.optional(),
    durationHoursRange: rangeTuple.optional(),
    phRange: rangeTuple.optional(),
    brixRange: rangeTuple.optional(),
    waterActivityRange: rangeTuple.optional(),
    dominantMicrobes: z.array(nonEmptyText).optional(),
    defectRisk: BilingualTextSchema,
  }),
  sensoryDelta: SensoryVectorSchema.partial(),
  visual: StageVisualConfigSchema,
});

export const CoffeeProcessSchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug"),
  family: z.enum([
    "classic-regional",
    "atmosphere-light",
    "physical-stress",
    "microbiological",
    "substrate-flavor",
  ]),
  tier: z.enum(["hero-3d", "modular-3d"]),
  name: BilingualTextSchema,
  aliases: z.array(nonEmptyText),
  tagline: BilingualTextSchema,
  scientificClarification: BilingualTextSchema.optional(),
  sensoryProfile: SensoryVectorSchema,
  labOverview: z.object({
    oxygenState: BilingualTextSchema,
    uvExposure: BilingualTextSchema,
    typicalDurationHours: rangeTuple,
    typicalTempCelsius: rangeTuple,
    targetMoisturePct: rangeTuple,
    targetWaterActivity: rangeTuple,
    keyMicrobes: z.array(nonEmptyText).min(1),
    citations: z.array(nonEmptyText).min(1),
  }),
  stages: z
    .tuple([
      ProcessStageSchema,
      ProcessStageSchema,
      ProcessStageSchema,
      ProcessStageSchema,
      ProcessStageSchema,
      ProcessStageSchema,
    ])
    .refine(
      (stages) => stages.every((s, idx) => s.index === idx),
      "Stages must be ordered with indices 0..5",
    ),
  notableTerroirIds: z.array(nonEmptyText),
});

export const MicroTerroirSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug"),
    countryCode: z.string().regex(/^[A-Z]{2}$/, "ISO-3166 alpha-2 required"),
    countryName: BilingualTextSchema,
    regionName: BilingualTextSchema,
    macroRegion: z.enum([
      "africa",
      "north-central-caribbean",
      "south-america",
      "asia-pacific",
      "middle-east",
    ]),
    editorialTier: z.enum(["tier-1-deep", "tier-2-summary"]),
    coordinates: z.object({
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    }),
    elevationMasl: rangeTuple,
    latitudeBand: z.enum(["equatorial", "tropical", "subtropical-edge"]),
    latitudeElevationNote: BilingualTextSchema,
    soilGeology: BilingualTextSchema,
    microclimate: BilingualTextSchema,
    keyVarietals: z.array(nonEmptyText).min(1),
    sensoryProfile: SensoryVectorSchema,
    explorerSummary: BilingualTextSchema,
    labMicrobiotaNote: BilingualTextSchema.optional(),
    signatureProcessIds: z.array(nonEmptyText).min(1),
  })
  .refine(
    (item) =>
      item.editorialTier !== "tier-1-deep" || Boolean(item.labMicrobiotaNote),
    {
      message: "tier-1-deep terroirs must include labMicrobiotaNote",
      path: ["labMicrobiotaNote"],
    },
  );

export const GlossaryEntrySchema = z.object({
  id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid slug"),
  term: BilingualTextSchema,
  category: z.enum(["biochemistry", "process", "terroir"]),
  shortDef: BilingualTextSchema,
  labNote: BilingualTextSchema,
});

const CoffeeSpeciesIdSchema = z.enum([
  "coffea-arabica",
  "coffea-canephora",
  "coffea-liberica",
  "coffea-dewevrei",
  "coffea-eugenioides",
  "coffea-racemosa",
]);

const ResilienceLevelSchema = z.enum(["low", "moderate", "high", "very-high"]);

const positiveVec3Tuple = z.tuple([
  z.number().positive(),
  z.number().positive(),
  z.number().positive(),
]);

const hexColorSchema = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/, "Valid 6-digit hex color required");

export const PeerReviewedCitationSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid citation slug"),
    sourceType: z.enum(["peer-reviewed-journal", "dna-field-monograph"]),
    authors: nonEmptyText,
    year: z.number().int().min(1950).max(2030),
    title: nonEmptyText,
    journal: nonEmptyText,
    doi: z
      .string()
      .regex(/^10\.\d{4,9}\/[-._;()/:A-Za-z0-9]+$/, "Valid DOI required")
      .optional(),
    url: z.string().url().startsWith("https://"),
    keyFinding: BilingualTextSchema,
  })
  .refine(
    (c) =>
      c.sourceType !== "peer-reviewed-journal" ||
      (Boolean(c.doi) && c.url === `https://doi.org/${c.doi}`),
    {
      message:
        "peer-reviewed-journal citations must provide a valid DOI matching https://doi.org/<doi>",
      path: ["doi"],
    },
  );

export const SpeciesMorphology3DSchema = z.object({
  beanScale: positiveVec3Tuple,
  cherryScale: positiveVec3Tuple,
  leafScale: positiveVec3Tuple,
  beanColorHex: hexColorSchema,
  cherryColorHex: hexColorSchema,
  leafColorHex: hexColorSchema,
  beanLengthMm: rangeTuple,
  leafLengthCm: rangeTuple,
});

export const CoffeeSpeciesProfileSchema = z.object({
  id: CoffeeSpeciesIdSchema,
  scientificName: nonEmptyText,
  commonName: BilingualTextSchema,
  clade: BilingualTextSchema,
  ploidy: nonEmptyText,
  chromosomes: nonEmptyText,
  reproductiveSystem: BilingualTextSchema,
  nativeRange: BilingualTextSchema,
  elevationMasl: rangeTuple,
  caffeinePctDmb: rangeTuple,
  caffeineLiteratureNote: BilingualTextSchema,
  floweringToHarvestWeeks: rangeTuple,
  explorerSummary: BilingualTextSchema,
  labGenomicsNote: BilingualTextSchema,
  cupProfile: BilingualTextSchema,
  climateResilienceNote: BilingualTextSchema,
  sensoryProfile: SensoryVectorSchema,
  morphology3D: SpeciesMorphology3DSchema,
  accentHex: hexColorSchema,
  parentSpeciesIds: z.tuple([CoffeeSpeciesIdSchema, CoffeeSpeciesIdSchema]).optional(),
  maternalParentId: CoffeeSpeciesIdSchema.optional(),
  hybridizationAgeKya: rangeTuple.optional(),
  relatedTerroirIds: z.array(nonEmptyText),
  citationIds: z.array(nonEmptyText).min(1),
});

export const VarietyNodeSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Invalid node slug"),
    speciesId: CoffeeSpeciesIdSchema,
    parentId: z.string().nullable(),
    secondaryParentId: z.string().nullable().optional(),
    kind: z.enum([
      "species",
      "genetic-group",
      "lineage",
      "cultivar",
      "interspecific-hybrid",
    ]),
    isControversial: z.boolean().optional(),
    controversyNote: BilingualTextSchema.optional(),
    name: BilingualTextSchema,
    scientificLabel: nonEmptyText,
    originRegion: BilingualTextSchema,
    notableTraits: BilingualTextSchema,
    labGeneticNote: BilingualTextSchema,
    rustResistance: ResilienceLevelSchema,
    droughtTolerance: ResilienceLevelSchema,
    relatedTerroirIds: z.array(nonEmptyText),
    citationIds: z.array(nonEmptyText).min(1),
  })
  .refine((n) => !n.isControversial || Boolean(n.controversyNote), {
    message: "Controversial nodes must explain the dispute in controversyNote",
    path: ["controversyNote"],
  });

export const VarietiesAtlasSchema = z
  .object({
    citations: z.array(PeerReviewedCitationSchema).min(6),
    species: z.array(CoffeeSpeciesProfileSchema).length(6),
    nodes: z.array(VarietyNodeSchema).min(6),
  })
  .superRefine((data, ctx) => {
    const citationIds = new Set(data.citations.map((c) => c.id));
    const nodeIds = new Set(data.nodes.map((n) => n.id));
    for (const sp of data.species) {
      for (const cid of sp.citationIds) {
        if (!citationIds.has(cid)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Unknown citationId "${cid}" on species "${sp.id}"`,
          });
        }
      }
    }
    for (const node of data.nodes) {
      if (node.parentId !== null && !nodeIds.has(node.parentId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown parentId "${node.parentId}" on node "${node.id}"`,
        });
      }
      if (node.secondaryParentId && !nodeIds.has(node.secondaryParentId)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: `Unknown secondaryParentId "${node.secondaryParentId}" on node "${node.id}"`,
        });
      }
      for (const cid of node.citationIds) {
        if (!citationIds.has(cid)) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            message: `Unknown citationId "${cid}" on node "${node.id}"`,
          });
        }
      }
    }
  });

export const ProcessCatalogSchema = z.array(CoffeeProcessSchema).min(1);
export const TerroirCatalogSchema = z.array(MicroTerroirSchema).min(1);
export const GlossaryCatalogSchema = z.array(GlossaryEntrySchema).min(1);

export function parseProcessCatalog(raw: unknown): CoffeeProcess[] {
  return ProcessCatalogSchema.parse(raw) as CoffeeProcess[];
}

export function parseTerroirCatalog(raw: unknown): MicroTerroir[] {
  return TerroirCatalogSchema.parse(raw) as MicroTerroir[];
}

export function parseGlossary(raw: unknown): GlossaryEntry[] {
  return GlossaryCatalogSchema.parse(raw) as GlossaryEntry[];
}

export function parseVarietiesAtlas(raw: unknown): VarietiesAtlasData {
  return VarietiesAtlasSchema.parse(raw) as VarietiesAtlasData;
}
