"use client";

import type { Locale, MacroRegion } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";

interface RegionFilterBarProps {
  locale: Locale;
}

const REGIONS: Array<{ id: MacroRegion | "all"; label: { en: string; id: string } }> = [
  { id: "all", label: { en: "All 5 Regions", id: "Semua 5 Kawasan" } },
  { id: "africa", label: { en: "Africa", id: "Afrika" } },
  { id: "north-central-caribbean", label: { en: "N. America & Caribbean", id: "Amerika Utara & Karibia" } },
  { id: "south-america", label: { en: "South America", id: "Amerika Selatan" } },
  { id: "asia-pacific", label: { en: "Asia-Pacific", id: "Asia-Pasifik" } },
  { id: "middle-east", label: { en: "Middle East", id: "Timur Tengah" } },
];

export function RegionFilterBar({ locale }: RegionFilterBarProps) {
  const regionFilter = useStageStore((s) => s.regionFilter);
  const setRegionFilter = useStageStore((s) => s.setRegionFilter);

  return (
    <div
      className="flex flex-wrap gap-1.5"
      role="group"
      aria-label={locale === "id" ? "Filter kawasan terroir" : "Filter terroir macro-region"}
    >
      {REGIONS.map((reg) => {
        const active = regionFilter === reg.id;
        return (
          <button
            key={reg.id}
            type="button"
            onClick={() => setRegionFilter(reg.id)}
            data-region-filter={reg.id}
            aria-pressed={active}
            className={`min-h-8 rounded-full border px-3 py-1 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
              active
                ? "border-[#1c1815] bg-[#1c1815] text-[#fbf9f5] shadow-[0_2px_6px_-2px_rgba(28,24,21,0.3)]"
                : "border-[#d9cfc0] bg-[#fbf9f5]/90 text-[#5a5046] hover:border-[#b9ab97] hover:bg-[#ede6da] hover:text-[#1c1815]"
            }`}
          >
            {reg.label[locale]}
          </button>
        );
      })}
    </div>
  );
}
