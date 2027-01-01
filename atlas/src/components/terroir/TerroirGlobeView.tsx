"use client";

import { useEffect, useMemo, useState } from "react";
import { getTerroirById, TERROIRS } from "@/data/catalog";
import { filterTerroirsByRegion } from "@/domain/geo";
import type { Locale } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";
import { LiteTerroirMap } from "@/components/lite/LiteTerroirMap";
import { RegionFilterBar } from "@/components/terroir/RegionFilterBar";
import { TerroirDrawer } from "@/components/terroir/TerroirDrawer";

interface TerroirGlobeViewProps {
  locale: Locale;
  initialTerroirId?: string | null;
}

export function TerroirGlobeView({
  locale,
  initialTerroirId = null,
}: TerroirGlobeViewProps) {
  const setScene = useStageStore((s) => s.setScene);
  const terroirId = useStageStore((s) => s.terroirId);
  const setTerroirId = useStageStore((s) => s.setTerroirId);
  const regionFilter = useStageStore((s) => s.regionFilter);
  const renderTier = useStageStore((s) => s.renderTier);
  const globeAutoRotate = useStageStore((s) => s.globeAutoRotate);
  const setGlobeAutoRotate = useStageStore((s) => s.setGlobeAutoRotate);
  const globeShowArcs = useStageStore((s) => s.globeShowArcs);
  const setGlobeShowArcs = useStageStore((s) => s.setGlobeShowArcs);
  const globeShowClouds = useStageStore((s) => s.globeShowClouds);
  const setGlobeShowClouds = useStageStore((s) => s.setGlobeShowClouds);
  const reducedMotion = useStageStore((s) => s.reducedMotion);
  const [query, setQuery] = useState("");

  useEffect(() => {
    setScene("globe");
    if (initialTerroirId) {
      setTerroirId(initialTerroirId);
    }
  }, [initialTerroirId, setScene, setTerroirId]);

  const totalCountries = useMemo(
    () => new Set(TERROIRS.map((t) => t.countryCode)).size,
    [],
  );

  const visibleTerroirs = useMemo(() => {
    const byRegion = filterTerroirsByRegion(TERROIRS, regionFilter);
    const q = query.trim().toLowerCase();
    if (!q) return byRegion;
    return byRegion.filter(
      (t) =>
        t.regionName.en.toLowerCase().includes(q) ||
        t.regionName.id.toLowerCase().includes(q) ||
        t.countryName.en.toLowerCase().includes(q) ||
        t.countryName.id.toLowerCase().includes(q) ||
        t.keyVarietals.some((v) => v.toLowerCase().includes(q)),
    );
  }, [regionFilter, query]);

  const activeTerroir = terroirId ? getTerroirById(terroirId) : undefined;

  return (
    <div className="pointer-events-none flex min-h-screen flex-col justify-between px-4 pt-20 pb-20 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-4 lg:flex-row lg:items-start">
        {/* Left Title + Region Filter + Searchable Pin Index */}
        <section className="pointer-events-auto w-full max-w-md rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/90 p-5 shadow-[0_12px_32px_-12px_rgba(28,24,21,0.12),0_2px_6px_-2px_rgba(28,24,21,0.06)] ring-1 ring-inset ring-white/55 backdrop-blur-md">
          <div className="flex items-center justify-between gap-2">
            <p className="font-mono text-[11px] uppercase tracking-widest text-[#9e4b2b]">
              3D Terroir Globe
            </p>
            <span className="rounded-full bg-[#ede6da] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#5a5046] tabular-nums">
              {locale === "id"
                ? `${totalCountries} Negara · ${TERROIRS.length} Terroir`
                : `${totalCountries} Countries · ${TERROIRS.length} Terroirs`}
            </span>
          </div>
          <h1 className="mt-1 font-serif text-2xl font-medium text-[#1c1815] sm:text-3xl">
            {locale === "id"
              ? "Sabuk Kopi & Tepi Subtropis"
              : "Coffee Belt & Subtropical Edges"}
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
            {locale === "id"
              ? "Putar bola dunia 3D atau pilih micro-terroir untuk melihat interaksi Elevasi × Garis Lintang, geologi tanah, dan proses khasnya."
              : "Orbit the 3D globe or select a micro-terroir to inspect Elevation × Latitude dynamics, soil geology, and signature processes."}
          </p>

          <div className="mt-3">
            <RegionFilterBar locale={locale} />
          </div>

          <div className="mt-3">
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                locale === "id"
                  ? "Cari negara, region, atau varietas..."
                  : "Search country, region, or varietal..."
              }
              aria-label={
                locale === "id" ? "Cari micro-terroir" : "Search micro-terroirs"
              }
              className="min-h-10 w-full rounded-xl border border-[#d9cfc0] bg-[#f5f0e6]/85 px-3.5 text-xs text-[#1c1815] placeholder:text-[#766a5e] transition-[border-color,background-color,box-shadow] duration-150 ease-out focus:border-[#9e4b2b] focus:bg-[#fbf9f5] focus:shadow-[0_0_0_3px_rgba(158,75,43,0.14)] focus:outline-none"
            />
          </div>

          <div className="atlas-scroll mt-2.5 max-h-52 overflow-y-auto pr-1">
            {visibleTerroirs.length === 0 ? (
              <p className="py-3 text-center text-xs text-[#766a5e]">
                {locale === "id"
                  ? "Tidak ada micro-terroir yang cocok."
                  : "No matching micro-terroirs."}
              </p>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {visibleTerroirs.map((t) => {
                  const selected = terroirId === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTerroirId(t.id)}
                      data-testid={`terroir-pin-btn-${t.id}`}
                      aria-pressed={selected}
                      className={`inline-flex min-h-8 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9e4b2b] ${
                        selected
                          ? "border-[#9e4b2b] bg-[#9e4b2b] text-white shadow-[0_2px_8px_-2px_rgba(158,75,43,0.45)]"
                          : "border-[#d9cfc0] bg-[#f5f0e6]/90 text-[#1c1815] hover:border-[#9e4b2b]/70 hover:bg-[#ede6da]"
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          selected
                            ? "bg-white"
                            : t.latitudeBand === "subtropical-edge"
                              ? "bg-[#2c5b46]"
                              : "bg-[#9e4b2b]"
                        }`}
                      />
                      <span>{t.regionName[locale]}</span>
                      {t.editorialTier === "tier-1-deep" && (
                        <span
                          className={`font-mono text-[9px] uppercase ${
                            selected ? "text-white/80" : "text-[#9e4b2b]"
                          }`}
                        >
                          Lab
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Band Legend */}
          <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-[#ddd4c6] pt-2.5 font-mono text-[10px] text-[#766a5e]">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#9e4b2b]/60" />
              Coffee Belt (23.5°)
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-[#2c5b46]/60" />
              Subtropical (23.5°–35°)
            </span>
          </div>
        </section>

        {/* Center 2D Equirectangular Fallback Map when in Lite Mode */}
        {renderTier === "lite-2d" && (
          <div className="min-w-0 flex-1">
            <LiteTerroirMap
              terroirs={visibleTerroirs}
              locale={locale}
              activeTerroirId={terroirId}
              onSelectTerroir={(id) => setTerroirId(id)}
            />
          </div>
        )}

        {/* Right Wine-Atlas Drawer when a Terroir Pin is Selected */}
        {activeTerroir && (
          <TerroirDrawer
            terroir={activeTerroir}
            locale={locale}
            onClose={() => setTerroirId(null)}
          />
        )}
      </div>

      {/* Bottom 3D Globe Layer & Orbit Toolbar (slim single-row floating dock across desktop & mobile) */}
      {renderTier !== "lite-2d" && (
        <div className="pointer-events-auto fixed bottom-3 left-1/2 z-20 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-nowrap items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full border border-[#d9cfc0] bg-[#fbf9f5]/94 p-1 shadow-md backdrop-blur-md sm:bottom-4 sm:gap-1.5 sm:p-1.5">
          <button
            type="button"
            onClick={() => setGlobeAutoRotate(!globeAutoRotate)}
            disabled={reducedMotion}
            aria-pressed={globeAutoRotate && !reducedMotion}
            data-testid="globe-toggle-orbit"
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] disabled:cursor-not-allowed disabled:opacity-45 sm:px-3.5 sm:text-xs ${
              globeAutoRotate && !reducedMotion
                ? "bg-[#1c1815] text-[#fbf9f5]"
                : "text-[#5a5046] hover:bg-[#ede6da]"
            }`}
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${
                globeAutoRotate && !reducedMotion ? "bg-[#e2a35b]" : "bg-[#9e9183]"
              }`}
              aria-hidden="true"
            />
            <span>{locale === "id" ? "Orbit" : "Auto-Orbit"}</span>
          </button>

          <button
            type="button"
            onClick={() => setGlobeShowArcs(!globeShowArcs)}
            aria-pressed={globeShowArcs}
            data-testid="globe-toggle-arcs"
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] sm:px-3.5 sm:text-xs ${
              globeShowArcs
                ? "bg-[#9e4b2b] text-[#fbf9f5]"
                : "text-[#5a5046] hover:bg-[#ede6da]"
            }`}
          >
            <span>{locale === "id" ? "Busur" : "Origin Arcs"}</span>
          </button>

          <button
            type="button"
            onClick={() => setGlobeShowClouds(!globeShowClouds)}
            aria-pressed={globeShowClouds}
            data-testid="globe-toggle-clouds"
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] sm:px-3.5 sm:text-xs ${
              globeShowClouds
                ? "bg-[#2c5b46] text-[#fbf9f5]"
                : "text-[#5a5046] hover:bg-[#ede6da]"
            }`}
          >
            <span>{locale === "id" ? "Angin" : "Trade Winds"}</span>
          </button>

          {activeTerroir && (
            <button
              type="button"
              onClick={() => setTerroirId(null)}
              data-testid="globe-reset-overview"
              className="inline-flex min-h-10 shrink-0 items-center gap-1 rounded-full border border-[#d9cfc0] bg-[#f5f0e6] px-2.5 text-[11px] font-medium text-[#1c1815] transition-[background-color,transform] duration-150 ease-out hover:bg-[#ede6da] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] sm:px-3.5 sm:text-xs"
            >
              <span>{locale === "id" ? "Reset" : "Reset View"}</span>
            </button>
          )}
        </div>
      )}

      {/* Polite screen-reader announcement on terroir focus */}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {activeTerroir
          ? locale === "id"
            ? `Terroir dipilih: ${activeTerroir.regionName.id}, ${activeTerroir.countryName.id}`
            : `Selected terroir: ${activeTerroir.regionName.en}, ${activeTerroir.countryName.en}`
          : ""}
      </span>
    </div>
  );
}
