import type { BilingualText, CoffeeProcess, ProcessFamily } from "@/domain/types";

export interface ProcessFamilyMeta {
  id: ProcessFamily;
  label: BilingualText;
  shortLabel: BilingualText;
}

export const PROCESS_FAMILIES: ProcessFamilyMeta[] = [
  {
    id: "classic-regional",
    label: {
      en: "Classic & Regional",
      id: "Klasik & Regional",
    },
    shortLabel: {
      en: "Classic",
      id: "Klasik",
    },
  },
  {
    id: "atmosphere-light",
    label: {
      en: "Atmosphere & Light",
      id: "Atmosfer & Cahaya",
    },
    shortLabel: {
      en: "Atmosphere",
      id: "Atmosfer",
    },
  },
  {
    id: "physical-stress",
    label: {
      en: "Physical & Thermal Stress",
      id: "Tekanan Fisik & Termal",
    },
    shortLabel: {
      en: "Physical",
      id: "Fisik",
    },
  },
  {
    id: "microbiological",
    label: {
      en: "Microbiological & Inoculated",
      id: "Mikrobiologis & Inokulasi",
    },
    shortLabel: {
      en: "Microbiological",
      id: "Mikrobiologi",
    },
  },
  {
    id: "substrate-flavor",
    label: {
      en: "Substrate & Flavor Modulation",
      id: "Substrat & Modulasi Rasa",
    },
    shortLabel: {
      en: "Substrate",
      id: "Substrat",
    },
  },
];

export function getProcessFamilyMeta(family: ProcessFamily): ProcessFamilyMeta {
  return (
    PROCESS_FAMILIES.find((item) => item.id === family) ?? PROCESS_FAMILIES[0]
  );
}

export function groupProcessesByFamily(
  processes: CoffeeProcess[],
): Array<{ family: ProcessFamilyMeta; items: CoffeeProcess[] }> {
  return PROCESS_FAMILIES.map((family) => ({
    family,
    items: processes.filter((proc) => proc.family === family.id),
  })).filter((group) => group.items.length > 0);
}
