import processesRaw from "@/data/processes.json";
import terroirsRaw from "@/data/terroirs.json";
import varietiesRaw from "@/data/varieties.json";
import {
  parseProcessCatalog,
  parseTerroirCatalog,
  parseVarietiesAtlas,
} from "@/domain/schemas";
import type {
  CoffeeProcess,
  CoffeeSpeciesId,
  CoffeeSpeciesProfile,
  MicroTerroir,
  PeerReviewedCitation,
  VarietiesAtlasData,
  VarietyNode,
} from "@/domain/types";

export const PROCESSES: CoffeeProcess[] = parseProcessCatalog(processesRaw);
export const TERROIRS: MicroTerroir[] = parseTerroirCatalog(terroirsRaw);
export const VARIETIES_ATLAS: VarietiesAtlasData =
  parseVarietiesAtlas(varietiesRaw);
export const COFFEE_SPECIES: CoffeeSpeciesProfile[] = VARIETIES_ATLAS.species;
export const VARIETY_NODES: VarietyNode[] = VARIETIES_ATLAS.nodes;
export const VARIETY_CITATIONS: PeerReviewedCitation[] =
  VARIETIES_ATLAS.citations;

export function getProcessById(id: string): CoffeeProcess | undefined {
  return PROCESSES.find((p) => p.id === id);
}

export function getTerroirById(id: string): MicroTerroir | undefined {
  return TERROIRS.find((t) => t.id === id);
}

export function getSpeciesById(
  id: CoffeeSpeciesId | string,
): CoffeeSpeciesProfile | undefined {
  return COFFEE_SPECIES.find((s) => s.id === id);
}

export function getVarietyNodeById(id: string): VarietyNode | undefined {
  return VARIETY_NODES.find((n) => n.id === id);
}

export function getCitationById(id: string): PeerReviewedCitation | undefined {
  return VARIETY_CITATIONS.find((c) => c.id === id);
}
