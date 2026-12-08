"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  COFFEE_SPECIES,
  VARIETY_CITATIONS,
  VARIETY_NODES,
  getCitationById,
  getSpeciesById,
  getTerroirById,
  getVarietyNodeById,
} from "@/data/catalog";
import type {
  CoffeeSpeciesId,
  Locale,
  ResilienceLevel,
  VarietyNode,
} from "@/domain/types";
import { useStageStore } from "@/store/stageStore";
import { SensoryRadar } from "@/components/hud/SensoryRadar";
import { PhylogeneticTreeDiagram } from "@/components/varieties/PhylogeneticTreeDiagram";

interface VarietiesAtlasViewProps {
  locale: Locale;
}

const RESILIENCE_PCT: Record<ResilienceLevel, number> = {
  low: 25,
  moderate: 52,
  high: 78,
  "very-high": 98,
};

const RESILIENCE_LABELS: Record<ResilienceLevel, { en: string; id: string }> = {
  low: { en: "Low", id: "Rendah" },
  moderate: { en: "Moderate", id: "Sedang" },
  high: { en: "High", id: "Tinggi" },
  "very-high": { en: "Very High", id: "Sangat Tinggi" },
};

const SPECIES_TO_ROOT_NODE: Record<CoffeeSpeciesId, string> = {
  "coffea-arabica": "sp-arabica",
  "coffea-canephora": "sp-canephora",
  "coffea-liberica": "sp-liberica",
  "coffea-dewevrei": "sp-dewevrei",
  "coffea-eugenioides": "sp-eugenioides",
  "coffea-racemosa": "sp-racemosa",
};

const SPECIES_LINEUP_CARD_META: Array<{
  id: CoffeeSpeciesId;
  shortSci: string;
  tag: { en: string; id: string };
}> = [
  { id: "coffea-racemosa", shortSci: "C. racemosa", tag: { en: "2n=22", id: "2n=22" } },
  { id: "coffea-eugenioides", shortSci: "C. eugenioides", tag: { en: "♀ 2n=22", id: "♀ 2n=22" } },
  { id: "coffea-arabica", shortSci: "C. arabica", tag: { en: "Arabica", id: "Arabika" } },
  { id: "coffea-canephora", shortSci: "C. canephora", tag: { en: "Robusta", id: "Robusta" } },
  { id: "coffea-dewevrei", shortSci: "C. dewevrei", tag: { en: "Excelsa", id: "Ekselsa" } },
  { id: "coffea-liberica", shortSci: "C. liberica", tag: { en: "Liberica", id: "Liberika" } },
];

export function VarietiesAtlasView({ locale }: VarietiesAtlasViewProps) {
  const setScene = useStageStore((s) => s.setScene);
  const depthMode = useStageStore((s) => s.depthMode);
  const renderTier = useStageStore((s) => s.renderTier);
  const selectedSpeciesId = useStageStore((s) => s.selectedSpeciesId);
  const selectedVarietyNodeId = useStageStore((s) => s.selectedVarietyNodeId);
  const varietiesViewMode = useStageStore((s) => s.varietiesViewMode);
  const setSelectedSpeciesId = useStageStore((s) => s.setSelectedSpeciesId);
  const setSelectedVarietyNodeId = useStageStore(
    (s) => s.setSelectedVarietyNodeId,
  );
  const setVarietiesViewMode = useStageStore((s) => s.setVarietiesViewMode);

  const [speciesFilter, setSpeciesFilter] = useState<
    CoffeeSpeciesId | "all" | "controversial"
  >("all");

  const peerReviewedCount = useMemo(
    () =>
      VARIETY_CITATIONS.filter((c) => c.sourceType === "peer-reviewed-journal")
        .length,
    [],
  );
  const monographCount = useMemo(
    () =>
      VARIETY_CITATIONS.filter((c) => c.sourceType === "dna-field-monograph")
        .length,
    [],
  );
  const controversialCount = useMemo(
    () => VARIETY_NODES.filter((n) => n.isControversial).length,
    [],
  );

  useEffect(() => {
    setScene("varieties");
  }, [setScene]);

  const activeNode = useMemo(
    () => getVarietyNodeById(selectedVarietyNodeId) ?? VARIETY_NODES[0],
    [selectedVarietyNodeId],
  );

  const activeSpecies = useMemo(
    () =>
      getSpeciesById(activeNode?.speciesId ?? selectedSpeciesId) ??
      COFFEE_SPECIES[0],
    [activeNode, selectedSpeciesId],
  );

  const activeCitations = useMemo(() => {
    const ids = new Set([
      ...activeNode.citationIds,
      ...activeSpecies.citationIds,
    ]);
    return [...ids]
      .map((id) => getCitationById(id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  }, [activeNode, activeSpecies]);

  const handleSelectSpecies = (speciesId: CoffeeSpeciesId) => {
    setSelectedSpeciesId(speciesId);
    setSelectedVarietyNodeId(SPECIES_TO_ROOT_NODE[speciesId], speciesId);
  };

  const handleSelectNode = (node: VarietyNode) => {
    setSelectedVarietyNodeId(node.id, node.speciesId);
  };

  const numLocale = locale === "id" ? "id-ID" : "en-US";

  return (
    <div className="pointer-events-none relative z-10 min-h-screen px-4 pt-20 pb-16 sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-6">
        {/* Top Interactive 3D Specimen Stage Band (transparent center reveals PersistentStageCanvas 3D models) */}
        <section className="flex min-h-[54vh] flex-col justify-between gap-4 sm:min-h-[56vh]">
          <div className="flex flex-col justify-between gap-3 md:flex-row md:items-start">
            <div className="pointer-events-auto max-w-xl rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/88 p-4 shadow-sm backdrop-blur-md sm:p-5">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9e4b2b] tabular-nums">
                {locale === "id"
                  ? `Filogeni Genus Coffea · ${peerReviewedCount} Jurnal Peer-Reviewed + ${monographCount} Monograf DNA`
                  : `Genus Coffea Phylogeny · ${peerReviewedCount} Peer-Reviewed Journals + ${monographCount} DNA Monographs`}
              </p>
              <h1 className="mt-1 font-serif text-xl font-medium leading-tight text-[#1c1815] sm:text-2xl">
                {locale === "id"
                  ? "Pohon Varietas & Filogeni 6 Spesies Coffea"
                  : "6-Species Coffea Variety & Phylogeny Tree"}
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-[#5a5046]">
                {locale === "id"
                  ? "Arabika, Robusta, Liberika, Ekselsa (C. dewevrei), Eugenioides & Racemosa — perbandingan morfologi 3D proporsional & silsilah genomik ber-DOI."
                  : "Arabica, Robusta, Liberica, Excelsa (C. dewevrei), Eugenioides & Racemosa — proportional 3D morphology & DOI-backed genomic phylogeny."}
              </p>
            </div>

            {/* 3D Specimen Mode Switcher (Compare All 6 vs Focus Selected) */}
            {renderTier !== "lite-2d" && (
              <div className="pointer-events-auto flex flex-wrap items-center gap-1.5 self-start rounded-full border border-[#d9cfc0] bg-[#fbf9f5]/92 p-1.5 shadow-sm backdrop-blur-md">
                <button
                  type="button"
                  onClick={() => setVarietiesViewMode("compare-all")}
                  aria-pressed={varietiesViewMode === "compare-all"}
                  data-testid="varieties-mode-compare-all"
                  className={`min-h-10 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
                    varietiesViewMode === "compare-all"
                      ? "bg-[#1c1815] text-[#fbf9f5]"
                      : "text-[#5a5046] hover:bg-[#ede6da]"
                  }`}
                >
                  {locale === "id"
                    ? "Bandingkan 6 Spesies 3D"
                    : "Compare All 6 in 3D"}
                </button>
                <button
                  type="button"
                  onClick={() => setVarietiesViewMode("focus")}
                  aria-pressed={varietiesViewMode === "focus"}
                  data-testid="varieties-mode-focus"
                  className={`min-h-10 rounded-full px-3.5 text-xs font-medium transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
                    varietiesViewMode === "focus"
                      ? "bg-[#9e4b2b] text-[#fbf9f5]"
                      : "text-[#5a5046] hover:bg-[#ede6da]"
                  }`}
                >
                  {locale === "id" ? "Fokus 1 Spesies" : "Focus Specimen"}
                </button>
              </div>
            )}
          </div>

          {/* Lite-2D Botanical Scale Comparison Fallback when WebGL is disabled */}
          {renderTier === "lite-2d" && (
            <div className="pointer-events-auto rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/95 p-5 shadow-sm">
              <div className="mb-3 font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
                {locale === "id"
                  ? "Skala Morfologi 2D (Mode Lite) · Panjang Biji (mm) & Daun (cm)"
                  : "2D Morphology Scale (Lite Mode) · Bean Length (mm) & Leaf Length (cm)"}
              </div>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
                {COFFEE_SPECIES.map((sp) => (
                  <button
                    key={sp.id}
                    type="button"
                    onClick={() => handleSelectSpecies(sp.id)}
                    className={`rounded-xl border p-3 text-left transition-[border-color,background-color] duration-150 ${
                      activeSpecies.id === sp.id
                        ? "border-[#9e4b2b] bg-[#f9ece6]/70"
                        : "border-[#ddd4c6] bg-[#f5f0e6]/70"
                    }`}
                  >
                    <div className="font-serif text-sm font-medium italic text-[#1c1815]">
                      {sp.scientificName}
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-[#5a5046] tabular-nums">
                      {sp.morphology3D.beanLengthMm[0]}–
                      {sp.morphology3D.beanLengthMm[1]} mm ·{" "}
                      {sp.morphology3D.leafLengthCm[0]}–
                      {sp.morphology3D.leafLengthCm[1]} cm
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Open transparent window on mobile so 3D specimens remain clearly visible */}
          {renderTier !== "lite-2d" && <div className="h-28 sm:h-16" aria-hidden="true" />}

          {/* 6-Species Quick Selector Bar directly beneath the 3D Specimens */}
          <div className="pointer-events-auto grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
            {SPECIES_LINEUP_CARD_META.map((item) => {
              const sp = getSpeciesById(item.id);
              if (!sp) return null;
              const selected = activeSpecies.id === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelectSpecies(sp.id)}
                  aria-pressed={selected}
                  data-testid={`species-card-${sp.id}`}
                  className={`rounded-xl border px-2.5 py-2.5 text-left backdrop-blur-md transition-[background-color,border-color,transform] duration-150 ease-out active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
                    selected
                      ? "border-[#1c1815] bg-[#1c1815]/92 text-[#fbf9f5] shadow-md"
                      : "border-[#d9cfc0] bg-[#fbf9f5]/88 text-[#1c1815] hover:border-[#9e4b2b]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex min-w-0 items-center gap-1.5 truncate font-serif text-xs font-medium italic">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: sp.accentHex }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{item.shortSci}</span>
                    </span>
                    <span
                      className={`shrink-0 whitespace-nowrap font-mono text-[9px] font-semibold uppercase tracking-wide ${
                        selected ? "text-[#e5c9a8]" : "text-[#766a5e]"
                      }`}
                    >
                      {item.tag[locale]}
                    </span>
                  </div>
                  <div
                    className={`mt-1 flex items-center justify-between gap-1 whitespace-nowrap font-mono text-[9.5px] tabular-nums ${
                      selected ? "text-white/75" : "text-[#5a5046]"
                    }`}
                  >
                    <span>
                      {sp.morphology3D.beanLengthMm[0]}–
                      {sp.morphology3D.beanLengthMm[1]}mm
                    </span>
                    <span>
                      {sp.caffeinePctDmb[0]}–{sp.caffeinePctDmb[1]}%{" "}
                      {locale === "id" ? "kaf" : "caf"}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Workspace: Interactive Phylogenetic Tree + Live Scientific Inspector */}
        <section className="pointer-events-auto grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          <div className="flex flex-col gap-3 lg:col-span-8">
            {/* Species Filter Strip for the Phylogenetic Tree */}
            <div
              className="flex flex-wrap items-center gap-1.5"
              role="group"
              aria-label={
                locale === "id"
                  ? "Filter clade spesies pada pohon varietas"
                  : "Filter species clade on variety tree"
              }
            >
              {(
                [
                  { id: "all", en: "All 6 Species", idLabel: "Semua 6 Spesies" },
                  { id: "coffea-arabica", en: "C. arabica", idLabel: "C. arabica" },
                  { id: "coffea-canephora", en: "C. canephora (Robusta)", idLabel: "C. canephora (Robusta)" },
                  { id: "coffea-liberica", en: "C. liberica", idLabel: "C. liberica" },
                  { id: "coffea-dewevrei", en: "C. dewevrei (Excelsa)", idLabel: "C. dewevrei (Ekselsa)" },
                  { id: "coffea-eugenioides", en: "C. eugenioides", idLabel: "C. eugenioides" },
                  { id: "coffea-racemosa", en: "C. racemosa", idLabel: "C. racemosa" },
                  {
                    id: "controversial",
                    en: `DNA Disputed (${controversialCount})`,
                    idLabel: `Kontroversial / DNA (${controversialCount})`,
                  },
                ] as const
              ).map((item) => {
                const active = speciesFilter === item.id;
                const isControversyPill = item.id === "controversial";
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSpeciesFilter(item.id)}
                    aria-pressed={active}
                    data-testid={`varieties-filter-${item.id}`}
                    className={`min-h-9 rounded-full border px-3 text-xs font-medium transition-[background-color,border-color,color] duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
                      active
                        ? isControversyPill
                          ? "border-[#c97b16] bg-[#c97b16] text-[#fbf9f5]"
                          : "border-[#1c1815] bg-[#1c1815] text-[#fbf9f5]"
                        : isControversyPill
                          ? "border-[#e0b878] bg-[#fdf5e6]/95 text-[#8a510c] hover:border-[#c97b16]"
                          : "border-[#d9cfc0] bg-[#fbf9f5]/92 text-[#5a5046] hover:border-[#9e4b2b]"
                    }`}
                  >
                    {locale === "id" ? item.idLabel : item.en}
                  </button>
                );
              })}
            </div>

            <PhylogeneticTreeDiagram
              nodes={VARIETY_NODES}
              locale={locale}
              selectedNodeId={activeNode.id}
              activeSpeciesFilter={speciesFilter}
              onSelectNode={handleSelectNode}
            />
          </div>

          {/* Right Live Inspector Card (Explorer + Lab Mode Genomics & Citations) */}
          <aside
            data-testid="variety-inspector"
            className="animate-panel-enter rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/95 p-5 shadow-sm backdrop-blur-md lg:sticky lg:top-20 lg:col-span-4"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p
                  className="font-mono text-[10px] font-semibold uppercase tracking-widest"
                  style={{ color: activeSpecies.accentHex }}
                >
                  {activeSpecies.scientificName} &middot; {activeSpecies.ploidy}
                </p>
                <h2 className="mt-0.5 font-serif text-2xl font-medium leading-tight text-[#1c1815]">
                  {activeNode.name[locale]}
                </h2>
                <p className="mt-0.5 font-mono text-[11px] text-[#766a5e]">
                  {activeNode.scientificLabel}
                </p>
              </div>
            </div>

            {/* Key Quantitative Badges */}
            <dl className="mt-3.5 grid grid-cols-2 gap-2 rounded-xl border border-[#ddd4c6] bg-[#f5f0e6]/80 p-3 text-xs tabular-nums">
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#766a5e]">
                  {locale === "id" ? "Kromosom" : "Chromosomes"}
                </dt>
                <dd className="mt-0.5 font-semibold text-[#1c1815]">
                  {activeSpecies.chromosomes}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#766a5e]">
                  {locale === "id" ? "Kafein (% dmb)" : "Caffeine (% dmb)"}
                </dt>
                <dd className="mt-0.5 font-semibold text-[#1c1815]">
                  {activeSpecies.caffeinePctDmb[0]}–{activeSpecies.caffeinePctDmb[1]}%
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#766a5e]">
                  {locale === "id" ? "Bunga → Panen" : "Flower → Harvest"}
                </dt>
                <dd className="mt-0.5 font-semibold text-[#1c1815]">
                  {activeSpecies.floweringToHarvestWeeks[0]}–
                  {activeSpecies.floweringToHarvestWeeks[1]}{" "}
                  {locale === "id" ? "minggu" : "wks"}
                </dd>
              </div>
              <div>
                <dt className="font-mono text-[10px] uppercase text-[#766a5e]">
                  {locale === "id" ? "Elevasi Alami" : "Native Elevation"}
                </dt>
                <dd className="mt-0.5 font-semibold text-[#1c1815]">
                  {activeSpecies.elevationMasl[0].toLocaleString(numLocale)}–
                  {activeSpecies.elevationMasl[1].toLocaleString(numLocale)} masl
                </dd>
              </div>
            </dl>

            {/* Prominent Epistemic Box for Controversial / DNA-Reclassified Cultivars (SL09, Pink Bourbon, Chiroso, Sidra) */}
            {activeNode.isControversial && activeNode.controversyNote && (
              <div
                data-testid="variety-controversy-box"
                className="mt-3.5 rounded-xl border border-[#e0b878] bg-[#fdf4e3]/90 p-3.5 text-xs text-[#3b2509]"
              >
                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#9c5a0d]">
                  {locale === "id"
                    ? "Catatan Kontroversi Taksonomi & Uji DNA"
                    : "Taxonomic Debate & DNA Reclassification"}
                </div>
                <p className="mt-1 leading-relaxed">
                  {activeNode.controversyNote[locale]}
                </p>
              </div>
            )}

            {/* Explorer Summary & Origin */}
            <div className="mt-3.5 space-y-2 text-xs leading-relaxed text-[#5a5046]">
              <p>
                <strong className="text-[#1c1815]">
                  {locale === "id" ? "Asal & Distribusi: " : "Origin & Range: "}
                </strong>
                {activeNode.originRegion[locale]}
              </p>
              <p>{activeNode.notableTraits[locale]}</p>
              <p>
                <strong className="text-[#1c1815]">
                  {locale === "id" ? "Profil Cangkir Spesies: " : "Species Cup Profile: "}
                </strong>
                {activeSpecies.cupProfile[locale]}
              </p>
            </div>

            {/* Agronomy Resilience Meters */}
            <div className="mt-4 space-y-2.5 rounded-xl border border-[#ddd4c6] bg-[#fbf9f5] p-3">
              {(
                [
                  {
                    label: locale === "id" ? "Tahan Karat Daun (CLR)" : "Leaf Rust Resistance",
                    level: activeNode.rustResistance,
                    color: "#2c5b46",
                  },
                  {
                    label: locale === "id" ? "Toleransi Kekeringan" : "Drought Tolerance",
                    level: activeNode.droughtTolerance,
                    color: "#9e4b2b",
                  },
                ] as const
              ).map((metric) => (
                <div key={metric.label}>
                  <div className="flex items-center justify-between font-mono text-[10px]">
                    <span className="uppercase text-[#5a5046]">{metric.label}</span>
                    <span className="font-semibold text-[#1c1815]">
                      {RESILIENCE_LABELS[metric.level][locale]}
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-[#e8dfd1]">
                    <div
                      className="h-full rounded-full transition-[width] duration-200 ease-out"
                      style={{
                        width: `${RESILIENCE_PCT[metric.level]}%`,
                        backgroundColor: metric.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>

            {/* Lab Mode Deep Genomics, Caffeine Literature Reconciliation & DOIs */}
            {depthMode === "lab" ? (
              <div
                data-testid="variety-lab-genomics"
                className="mt-4 space-y-2.5 rounded-xl border border-[#bdd6c9] bg-[#e1eee7]/75 p-3.5 text-xs text-[#1c1815]"
              >
                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                  {locale === "id"
                    ? "Lab Mode · Genomik & Sitogenetika"
                    : "Lab Mode · Genomics & Cytogenetics"}
                </div>
                <p className="leading-relaxed">{activeNode.labGeneticNote[locale]}</p>
                <p className="border-t border-[#bdd6c9] pt-2 leading-relaxed text-[#2d4539]">
                  <strong>
                    {locale === "id" ? "Catatan Literatur Kafein: " : "Caffeine Literature Note: "}
                  </strong>
                  {activeSpecies.caffeineLiteratureNote[locale]}
                </p>
                <p className="text-[11px] text-[#2d4539]">
                  <strong>
                    {locale === "id" ? "Sistem Reproduksi: " : "Reproductive Biology: "}
                  </strong>
                  {activeSpecies.reproductiveSystem[locale]}
                </p>
              </div>
            ) : (
              <p className="mt-3 rounded-xl border border-dashed border-[#d9cfc0] bg-[#f5f0e6]/60 px-3 py-2 font-mono text-[10px] text-[#766a5e]">
                {locale === "id"
                  ? "Aktifkan Lab Mode di kanan atas untuk catatan genomik, subgenom, & rekonsiliasi kafein jurnal."
                  : "Enable Lab Mode in the top bar to view subgenome notes & peer-reviewed caffeine reconciliation."}
              </p>
            )}

            {/* Species Sensory Radar */}
            <div className="mt-4 flex flex-col items-center rounded-xl border border-[#ddd4c6] bg-[#fbf9f5] py-2">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
                {locale === "id" ? "Profil Sensori Spesies" : "Species Sensory Baseline"}
              </span>
              <SensoryRadar sensory={activeSpecies.sensoryProfile} locale={locale} />
            </div>

            {/* Cross-Links to 3D Terroir Globe */}
            {activeNode.relatedTerroirIds.length > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
                  {locale === "id"
                    ? "Lihat di Terroir Globe 3D"
                    : "Inspect on 3D Terroir Globe"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {activeNode.relatedTerroirIds.map((tid) => {
                    const terroir = getTerroirById(tid);
                    if (!terroir) return null;
                    return (
                      <Link
                        key={tid}
                        href={`/${locale}/terroir/${tid}`}
                        className="inline-flex min-h-8 items-center gap-1 rounded-full border border-[#c5b8a4] bg-[#f5f0e6] px-3 text-[11px] font-medium text-[#1c1815] transition-colors hover:border-[#9e4b2b] hover:text-[#9e4b2b]"
                      >
                        {terroir.regionName[locale]} &rarr;
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Direct Supporting References (Peer-Reviewed DOIs + Field DNA Monographs) */}
            <div className="mt-4 border-t border-[#ddd4c6] pt-3">
              <div className="mb-1.5 font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
                {locale === "id"
                  ? "Referensi Ilmiah & Investigasi DNA Terkait"
                  : "Supporting Journals & DNA Monographs"}
              </div>
              <ul className="space-y-1.5">
                {activeCitations.slice(0, 5).map((cit) => (
                  <li key={cit.id} className="text-[11px] leading-snug text-[#5a5046]">
                    <a
                      href={cit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[#9e4b2b] underline-offset-2 hover:underline"
                    >
                      {cit.authors.split(",")[0]}
                      {cit.authors.includes("&") ? " et al." : ""} ({cit.year}) ·{" "}
                      {cit.journal.split(",")[0]}
                    </a>
                    <span className="ml-1 font-mono text-[10px] text-[#766a5e]">
                      {cit.doi
                        ? `DOI: ${cit.doi}`
                        : locale === "id"
                          ? "Monograf DNA"
                          : "DNA Monograph"}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
        </section>

        {/* Scientific 6-Species Comparison Matrix */}
        <section className="pointer-events-auto rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/95 p-5 shadow-sm backdrop-blur-md">
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#9e4b2b]">
            {locale === "id"
              ? "Matriks Komparasi Ilmiah 6 Spesies Coffea"
              : "6-Species Scientific Comparison Matrix"}
          </p>
          <h2 className="mt-1 font-serif text-xl font-medium text-[#1c1815] sm:text-2xl">
            {locale === "id"
              ? "Genom, Biokimia & Adaptasi Iklim"
              : "Genomics, Biochemistry & Climate Adaptation"}
          </h2>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d9cfc0] font-mono text-[10px] uppercase tracking-wider text-[#766a5e]">
                  <th className="py-2.5 pr-4">{locale === "id" ? "Spesies" : "Species"}</th>
                  <th className="py-2.5 pr-4">{locale === "id" ? "Ploidi" : "Ploidy"}</th>
                  <th className="py-2.5 pr-4">{locale === "id" ? "Clade" : "Clade"}</th>
                  <th className="py-2.5 pr-4">{locale === "id" ? "Kafein (% dmb)" : "Caffeine (% dmb)"}</th>
                  <th className="py-2.5 pr-4">{locale === "id" ? "Pematangan" : "Maturation"}</th>
                  <th className="py-2.5">{locale === "id" ? "Biji / Daun" : "Bean / Leaf"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e8dfd1] tabular-nums">
                {COFFEE_SPECIES.map((sp) => (
                  <tr
                    key={sp.id}
                    className={
                      activeSpecies.id === sp.id ? "bg-[#f5ece5]/70" : undefined
                    }
                  >
                    <td className="py-3 pr-4">
                      <button
                        type="button"
                        onClick={() => handleSelectSpecies(sp.id)}
                        className="text-left font-serif text-sm font-medium italic text-[#1c1815] hover:text-[#9e4b2b]"
                      >
                        {sp.scientificName}
                      </button>
                      <div className="text-[11px] text-[#766a5e]">
                        {sp.commonName[locale]}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-[#1c1815]">
                      <div>{sp.chromosomes}</div>
                      <div className="text-[10px] text-[#766a5e]">{sp.ploidy}</div>
                    </td>
                    <td className="py-3 pr-4 text-[#5a5046]">{sp.clade[locale]}</td>
                    <td className="py-3 pr-4 font-mono font-semibold text-[#1c1815]">
                      {sp.caffeinePctDmb[0]}–{sp.caffeinePctDmb[1]}%
                    </td>
                    <td className="py-3 pr-4 font-mono text-[#1c1815]">
                      {sp.floweringToHarvestWeeks[0]}–{sp.floweringToHarvestWeeks[1]}{" "}
                      {locale === "id" ? "mgg" : "wks"}
                    </td>
                    <td className="py-3 font-mono text-[11px] text-[#5a5046]">
                      {sp.morphology3D.beanLengthMm[0]}–{sp.morphology3D.beanLengthMm[1]}mm /{" "}
                      {sp.morphology3D.leafLengthCm[0]}–{sp.morphology3D.leafLengthCm[1]}cm
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Full Verified International Peer-Reviewed Journal Bibliography */}
        <section className="pointer-events-auto rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/95 p-5 shadow-sm backdrop-blur-md">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-widest text-[#2c5b46]">
                {locale === "id"
                  ? "Bibliografi Jurnal Internasional Terverifikasi"
                  : "Verified International Peer-Reviewed Bibliography"}
              </p>
              <h2 className="mt-1 font-serif text-xl font-medium text-[#1c1815] sm:text-2xl">
                {locale === "id"
                  ? "Sumber Primer Filogeni & Genomik Kopi"
                  : "Primary Sources on Coffee Phylogeny & Genomics"}
              </h2>
            </div>
            <span className="rounded-full bg-[#ede6da] px-3 py-1 font-mono text-[10px] font-medium text-[#5a5046] tabular-nums">
              {peerReviewedCount} DOI + {monographCount}{" "}
              {locale === "id" ? "Monograf DNA" : "DNA Monographs"}
            </span>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {VARIETY_CITATIONS.map((cit) => {
              const isMonograph = cit.sourceType === "dna-field-monograph";
              return (
                <article
                  key={cit.id}
                  className="rounded-xl border border-[#e3dacb] bg-[#f5f0e6]/65 p-3.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="inline-flex items-center gap-1.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[9px] font-semibold uppercase ${
                          isMonograph
                            ? "bg-[#f8e4c1] text-[#8a510c]"
                            : "bg-[#dcece3] text-[#2c5b46]"
                        }`}
                      >
                        {isMonograph
                          ? locale === "id"
                            ? "Monograf Lapangan & DNA"
                            : "DNA Field Monograph"
                          : "Peer-Reviewed"}
                      </span>
                      <span className="font-semibold text-[#1c1815]">{cit.journal}</span>
                    </span>
                    <span className="tabular-nums text-[#766a5e]">{cit.year}</span>
                  </div>
                  <h3 className="mt-1.5 font-serif text-sm font-medium leading-snug text-[#1c1815]">
                    {cit.title}
                  </h3>
                  <p className="mt-1 text-[11px] leading-relaxed text-[#5a5046]">
                    {cit.keyFinding[locale]}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[10px]">
                    <span className="truncate text-[#766a5e]">
                      {cit.authors.split(",")[0]}
                      {cit.authors.includes("&") ? " et al." : ""}
                    </span>
                    <a
                      href={cit.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 font-semibold text-[#9e4b2b] hover:underline"
                    >
                      {cit.doi ? `doi:${cit.doi}` : "christopherferan.com"} &nearr;
                    </a>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>

      {/* Polite screen-reader live announcement on node selection */}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {locale === "id"
          ? `Node dipilih: ${activeNode.name.id}, spesies ${activeSpecies.scientificName}`
          : `Selected node: ${activeNode.name.en}, species ${activeSpecies.scientificName}`}
      </span>
    </div>
  );
}
