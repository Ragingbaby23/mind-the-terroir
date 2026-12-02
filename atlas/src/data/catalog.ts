import processesRaw from "@/data/processes.json";
import terroirsRaw from "@/data/terroirs.json";
import { parseProcessCatalog, parseTerroirCatalog } from "@/domain/schemas";
import type { CoffeeProcess, MicroTerroir } from "@/domain/types";

export const PROCESSES: CoffeeProcess[] = parseProcessCatalog(processesRaw);
export const TERROIRS: MicroTerroir[] = parseTerroirCatalog(terroirsRaw);

export function getProcessById(id: string): CoffeeProcess | undefined {
  return PROCESSES.find((p) => p.id === id);
}

export function getTerroirById(id: string): MicroTerroir | undefined {
  return TERROIRS.find((t) => t.id === id);
}
