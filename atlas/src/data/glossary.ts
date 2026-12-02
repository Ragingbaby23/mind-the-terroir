import glossaryRaw from "@/data/glossary.json";
import { parseGlossary } from "@/domain/schemas";
import type { GlossaryEntry } from "@/domain/types";

export const GLOSSARY: GlossaryEntry[] = parseGlossary(glossaryRaw);

export function getGlossaryEntry(id: string): GlossaryEntry | undefined {
  return GLOSSARY.find((entry) => entry.id === id);
}
