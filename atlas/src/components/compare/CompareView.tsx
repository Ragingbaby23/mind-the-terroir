"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { CoffeeProcess, Locale, SensoryVector } from "@/domain/types";
import { PROCESSES, getProcessById } from "@/data/catalog";
import { compareProcesses, type RangeLabDiff } from "@/domain/comparator";
import { buildDeepLinkPath, parseDeepLinkParams } from "@/domain/deepLink";
import { useStageStore } from "@/store/stageStore";
import { groupProcessesByFamily } from "@/components/process/processFamilies";
import { DualSensoryRadar } from "@/components/compare/DualSensoryRadar";

interface CompareViewProps {
  locale: Locale;
}

const DEFAULT_A = "co-fermentation";
const DEFAULT_B = "infused-coffee";

const PRESET_PAIRS: Array<{
  a: string;
  b: string;
  label: { en: string; id: string };
}> = [
  {
    a: "co-fermentation",
    b: "infused-coffee",
    label: { en: "Co-Ferment vs Infused", id: "Co-Ferment vs Infused" },
  },
  {
    a: "anoxic-fermentation",
    b: "carbonic-maceration",
    label: {
      en: "Anoxic vs Carbonic Maceration",
      id: "Anoxic vs Carbonic Maceration",
    },
  },
  {
    a: "dark-room-fermentation",
    b: "natural",
    label: { en: "Dark Room vs Natural", id: "Dark Room vs Natural" },
  },
];

const SENSORY_LABELS: Array<{
  key: keyof SensoryVector;
  label: { en: string; id: string };
}> = [
  { key: "acidity", label: { en: "Acidity", id: "Asam" } },
  { key: "sweetness", label: { en: "Sweetness", id: "Manis" } },
  { key: "body", label: { en: "Body", id: "Body" } },
  { key: "clarity", label: { en: "Clarity", id: "Clarity" } },
  { key: "aromaticIntensity", label: { en: "Aroma", id: "Aroma" } },
  { key: "fermentComplexity", label: { en: "Ferment", id: "Ferment" } },
];

const VISUAL_KEY_LABELS: Record<string, { en: string; id: string }> = {
  skinState: { en: "Skin State", id: "Kondisi Kulit" },
  mucilageCoverage: { en: "Mucilage", id: "Musilago" },
  parchmentState: { en: "Parchment", id: "Parchment" },
  vesselType: { en: "Vessel", id: "Wadah" },
  gasMode: { en: "Atmosphere", id: "Atmosfer Gas" },
  lightEnv: { en: "Light / UV", id: "Cahaya / UV" },
  thermalState: { en: "Thermal", id: "Termal" },
  microbeOverlay: { en: "Microbes", id: "Mikroba" },
  liquidMedium: { en: "Liquid Medium", id: "Media Cair" },
  adjunctType: { en: "Adjunct", id: "Adjungsi" },
  dryingMethod: { en: "Drying", id: "Pengeringan" },
  targetMoisturePct: { en: "Target Moisture", id: "Target Kadar Air" },
};

function formatRange(range: [number, number], unit: string): string {
  return `${range[0]}–${range[1]}${unit}`;
}

function formatRangeDelta(diff: RangeLabDiff, unit: string): string {
  if (!diff.differs) return "0";
  const signMin = diff.deltaMin > 0 ? "+" : "";
  const signMax = diff.deltaMax > 0 ? "+" : "";
  return `${signMin}${diff.deltaMin} / ${signMax}${diff.deltaMax}${unit}`;
}

export function CompareView({ locale }: CompareViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const depthMode = useStageStore((s) => s.depthMode);
  const setDepthMode = useStageStore((s) => s.setDepthMode);

  useEffect(() => {
    useStageStore.getState().setScene("compare");
  }, []);

  const parsedParams = parseDeepLinkParams(searchParams);

  useEffect(() => {
    if (parsedParams.mode) {
      setDepthMode(parsedParams.mode);
    }
  }, [parsedParams.mode, setDepthMode]);

  const paramA = parsedParams.a ?? DEFAULT_A;
  const paramB = parsedParams.b ?? DEFAULT_B;

  const processA: CoffeeProcess =
    getProcessById(paramA) ?? getProcessById(DEFAULT_A) ?? PROCESSES[0];
  const processB: CoffeeProcess =
    getProcessById(paramB) ?? getProcessById(DEFAULT_B) ?? PROCESSES[1];

  const comparison = compareProcesses(processA, processB);
  const grouped = groupProcessesByFamily(PROCESSES);
  const divergentCount = comparison.stageDiffs.filter((s) => s.diverges).length;

  const updatePair = (nextA: string, nextB: string) => {
    const nextHref = buildDeepLinkPath(locale, "compare", {
      a: nextA,
      b: nextB,
      mode: parsedParams.mode,
    });
    router.replace(nextHref, {
      scroll: false,
    });
  };

  const handleSwap = () => {
    updatePair(processB.id, processA.id);
  };

  const handleApplySuggested = () => {
    if (!comparison.suggestedPair) return;
    updatePair(comparison.suggestedPair[0], comparison.suggestedPair[1]);
  };

  const labRows: Array<{
    key: string;
    label: string;
    valueA: string;
    valueB: string;
    differs: boolean;
    deltaNote?: string;
  }> = [
    {
      key: "oxygenState",
      label: locale === "id" ? "Status Oksigen" : "Oxygen State",
      valueA: comparison.labDiff.oxygenState.a[locale],
      valueB: comparison.labDiff.oxygenState.b[locale],
      differs: comparison.labDiff.oxygenState.differs,
    },
    {
      key: "uvExposure",
      label: locale === "id" ? "Paparan UV / Cahaya" : "UV / Light Exposure",
      valueA: comparison.labDiff.uvExposure.a[locale],
      valueB: comparison.labDiff.uvExposure.b[locale],
      differs: comparison.labDiff.uvExposure.differs,
    },
    {
      key: "typicalDurationHours",
      label: locale === "id" ? "Durasi Fermentasi" : "Typical Duration",
      valueA: formatRange(comparison.labDiff.typicalDurationHours.a, " h"),
      valueB: formatRange(comparison.labDiff.typicalDurationHours.b, " h"),
      differs: comparison.labDiff.typicalDurationHours.differs,
      deltaNote: formatRangeDelta(comparison.labDiff.typicalDurationHours, " h"),
    },
    {
      key: "typicalTempCelsius",
      label: locale === "id" ? "Rentang Suhu" : "Temperature Range",
      valueA: formatRange(comparison.labDiff.typicalTempCelsius.a, " °C"),
      valueB: formatRange(comparison.labDiff.typicalTempCelsius.b, " °C"),
      differs: comparison.labDiff.typicalTempCelsius.differs,
      deltaNote: formatRangeDelta(comparison.labDiff.typicalTempCelsius, " °C"),
    },
    {
      key: "targetMoisturePct",
      label: locale === "id" ? "Target Kadar Air" : "Target Moisture",
      valueA: formatRange(comparison.labDiff.targetMoisturePct.a, "%"),
      valueB: formatRange(comparison.labDiff.targetMoisturePct.b, "%"),
      differs: comparison.labDiff.targetMoisturePct.differs,
      deltaNote: formatRangeDelta(comparison.labDiff.targetMoisturePct, "%"),
    },
    {
      key: "targetWaterActivity",
      label: locale === "id" ? "Aktivitas Air (a_w)" : "Water Activity (a_w)",
      valueA: formatRange(comparison.labDiff.targetWaterActivity.a, ""),
      valueB: formatRange(comparison.labDiff.targetWaterActivity.b, ""),
      differs: comparison.labDiff.targetWaterActivity.differs,
      deltaNote: formatRangeDelta(comparison.labDiff.targetWaterActivity, ""),
    },
  ];

  return (
    <div className="min-h-screen overflow-x-hidden px-4 pt-24 pb-16 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header & Picker Card */}
        <section className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/92 p-5 shadow-sm backdrop-blur-md sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9e4b2b]">
                {locale === "id"
                  ? "Komparator Proses Berdampingan"
                  : "Side-by-Side Process Comparator"}
              </p>
              <h1 className="mt-1.5 font-serif text-3xl font-normal tracking-tight text-[#1c1815] sm:text-4xl">
                {locale === "id"
                  ? "Bandingkan Biokimia & Sensori Proses"
                  : "Compare Process Biochemistry & Sensory"}
              </h1>
            </div>
            <div className="font-mono text-xs text-[#5a5046]">
              {locale === "id"
                ? `${divergentCount}/6 tahap berbeda`
                : `${divergentCount}/6 stages diverge`}
            </div>
          </div>

          {/* Pickers + Swap */}
          <div className="mt-5 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_1fr] md:items-end">
            <div className="min-w-0">
              <label
                htmlFor="select-process-a"
                className="mb-1.5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#9e4b2b]"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#9e4b2b]" />
                {locale === "id" ? "Proses A" : "Process A"}
              </label>
              <select
                id="select-process-a"
                data-testid="select-process-a"
                value={processA.id}
                onChange={(e) => updatePair(e.target.value, processB.id)}
                className="min-h-11 w-full rounded-xl border border-[#c5b8a4] bg-[#f5f0e6] px-3.5 text-sm font-medium text-[#1c1815] focus:border-[#9e4b2b] focus:outline-none"
              >
                {grouped.map(({ family, items }) => (
                  <optgroup key={family.id} label={family.label[locale]}>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name[locale]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSwap}
              data-testid="swap-processes"
              aria-label={locale === "id" ? "Tukar Proses A dan B" : "Swap Process A and B"}
              className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-xl border border-[#c5b8a4] bg-[#fbf9f5] px-4 text-xs font-semibold text-[#1c1815] transition-colors hover:bg-[#ede6da]"
            >
              <span aria-hidden="true">&#8644;</span>
              <span>{locale === "id" ? "Tukar" : "Swap"}</span>
            </button>

            <div className="min-w-0">
              <label
                htmlFor="select-process-b"
                className="mb-1.5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#2c5b46]"
              >
                <span className="h-2.5 w-2.5 rounded-full bg-[#2c5b46]" />
                {locale === "id" ? "Proses B" : "Process B"}
              </label>
              <select
                id="select-process-b"
                data-testid="select-process-b"
                value={processB.id}
                onChange={(e) => updatePair(processA.id, e.target.value)}
                className="min-h-11 w-full rounded-xl border border-[#c5b8a4] bg-[#f5f0e6] px-3.5 text-sm font-medium text-[#1c1815] focus:border-[#2c5b46] focus:outline-none"
              >
                {grouped.map(({ family, items }) => (
                  <optgroup key={family.id} label={family.label[locale]}>
                    {items.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name[locale]}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>
          </div>

          {/* Quick Presets */}
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <span className="font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
              {locale === "id" ? "Pasangan Cepat:" : "Quick Presets:"}
            </span>
            {PRESET_PAIRS.map((preset) => {
              const isActive =
                processA.id === preset.a && processB.id === preset.b;
              return (
                <button
                  key={`${preset.a}-${preset.b}`}
                  type="button"
                  onClick={() => updatePair(preset.a, preset.b)}
                  className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? "border-[#1c1815] bg-[#1c1815] text-[#fbf9f5]"
                      : "border-[#d9cfc0] bg-[#f5f0e6] text-[#5a5046] hover:bg-[#ede6da] hover:text-[#1c1815]"
                  }`}
                >
                  {preset.label[locale]}
                </button>
              );
            })}
          </div>
        </section>

        {/* Identical Pair Warning */}
        {comparison.isIdentical && (
          <section
            data-testid="identical-pair-warning"
            role="alert"
            className="flex flex-col justify-between gap-3 rounded-2xl border border-[#d69c82] bg-[#f9ece7]/95 p-4 text-[#5e2713] sm:flex-row sm:items-center sm:p-5"
          >
            <div className="min-w-0">
              <p className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#9e4b2b]">
                {locale === "id" ? "Pasangan Identik" : "Identical Pair Selected"}
              </p>
              <p className="mt-1 text-sm leading-relaxed">
                {locale === "id"
                  ? `Anda sedang membandingkan ${processA.name.id} dengan dirinya sendiri. Pilih pasangan kontras untuk melihat perbedaan tahap dan parameter lab.`
                  : `You are comparing ${processA.name.en} against itself. Apply a contrast pair to inspect stage and lab divergences.`}
              </p>
            </div>
            {comparison.suggestedPair && (
              <button
                type="button"
                onClick={handleApplySuggested}
                data-testid="apply-suggested-pair"
                className="inline-flex min-h-10 shrink-0 items-center justify-center rounded-xl bg-[#9e4b2b] px-4 text-xs font-semibold text-[#fbf9f5] transition-colors hover:bg-[#7f3b20]"
              >
                {locale === "id"
                  ? `Terapkan: ${getProcessById(comparison.suggestedPair[1])?.name.id ?? comparison.suggestedPair[1]}`
                  : `Compare with ${getProcessById(comparison.suggestedPair[1])?.name.en ?? comparison.suggestedPair[1]}`}
              </button>
            )}
          </section>
        )}

        {/* Dual Sensory Radar + Key Differences Summary */}
        <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/92 p-5 backdrop-blur-md sm:p-6 lg:col-span-5">
            <h2 className="font-mono text-[11px] uppercase tracking-widest text-[#766a5e]">
              {locale === "id"
                ? "Overlay Radar Sensori (A vs B)"
                : "Dual Sensory Radar (A vs B)"}
            </h2>
            <div className="mt-3">
              <DualSensoryRadar
                processA={processA}
                processB={processB}
                locale={locale}
              />
            </div>

            {/* Sensory Delta Pills */}
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {SENSORY_LABELS.map(({ key, label }) => {
                const delta = comparison.sensoryDiff[key];
                const sign = delta > 0 ? "+" : "";
                return (
                  <div
                    key={key}
                    className="rounded-xl border border-[#e6ddd0] bg-[#f5f0e6]/75 px-2.5 py-2 text-center"
                  >
                    <div className="font-mono text-[10px] uppercase text-[#766a5e]">
                      {label[locale]}
                    </div>
                    <div
                      className={`mt-0.5 font-mono text-xs font-semibold ${
                        delta > 0
                          ? "text-[#9e4b2b]"
                          : delta < 0
                            ? "text-[#2c5b46]"
                            : "text-[#5a5046]"
                      }`}
                    >
                      {sign}
                      {delta}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col justify-between gap-4 rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/92 p-5 backdrop-blur-md sm:p-6 lg:col-span-7">
            <div>
              <h2 className="font-mono text-[11px] uppercase tracking-widest text-[#766a5e]">
                {locale === "id"
                  ? "Ringkasan Perbedaan Utama"
                  : "Key Differences Summary"}
              </h2>

              <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-2xl border border-[#e0b8a8] bg-[#f9ece7]/60 p-4">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#9e4b2b]">
                    {locale === "id" ? "Proses A" : "Process A"}
                  </div>
                  <h3 className="mt-1 font-serif text-lg font-medium text-[#1c1815]">
                    {processA.name[locale]}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
                    {processA.tagline[locale]}
                  </p>
                  <Link
                    href={`/${locale}/process/${processA.id}`}
                    className="mt-3 inline-block font-mono text-[11px] font-semibold text-[#9e4b2b] hover:underline"
                  >
                    {locale === "id" ? "Buka di 3D →" : "Open in 3D →"}
                  </Link>
                </div>

                <div className="rounded-2xl border border-[#bdd6c9] bg-[#e1eee7]/55 p-4">
                  <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                    {locale === "id" ? "Proses B" : "Process B"}
                  </div>
                  <h3 className="mt-1 font-serif text-lg font-medium text-[#1c1815]">
                    {processB.name[locale]}
                  </h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#5a5046]">
                    {processB.tagline[locale]}
                  </p>
                  <Link
                    href={`/${locale}/process/${processB.id}`}
                    className="mt-3 inline-block font-mono text-[11px] font-semibold text-[#2c5b46] hover:underline"
                  >
                    {locale === "id" ? "Buka di 3D →" : "Open in 3D →"}
                  </Link>
                </div>
              </div>
            </div>

            {(processA.scientificClarification ||
              processB.scientificClarification) && (
              <div className="space-y-2.5 rounded-2xl border border-[#d9cfc0] bg-[#f5f0e6]/80 p-4 text-xs">
                <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#9e4b2b]">
                  {locale === "id"
                    ? "Klarifikasi Ilmiah"
                    : "Scientific Clarifications"}
                </div>
                {processA.scientificClarification && (
                  <p className="leading-relaxed text-[#1c1815]">
                    <strong className="text-[#9e4b2b]">
                      {processA.name[locale]}:
                    </strong>{" "}
                    {processA.scientificClarification[locale]}
                  </p>
                )}
                {processB.scientificClarification &&
                  processB.id !== processA.id && (
                    <p className="leading-relaxed text-[#1c1815]">
                      <strong className="text-[#2c5b46]">
                        {processB.name[locale]}:
                      </strong>{" "}
                      {processB.scientificClarification[locale]}
                    </p>
                  )}
              </div>
            )}
          </div>
        </section>

        {/* Stage-by-Stage 6-Step Diff Timeline */}
        <section
          data-testid="stage-diff-timeline"
          className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/92 p-5 backdrop-blur-md sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#9e4b2b]">
                {locale === "id"
                  ? "Linimasa 6 Tahap"
                  : "6-Stage Process Diff Timeline"}
              </p>
              <h2 className="mt-1 font-serif text-2xl font-normal text-[#1c1815]">
                {locale === "id"
                  ? "Titik Divergensi Tahap demi Tahap"
                  : "Stage-by-Stage Divergence Points"}
              </h2>
            </div>
            <span className="rounded-full border border-[#d9cfc0] bg-[#f5f0e6] px-3 py-1 font-mono text-[11px] text-[#5a5046]">
              {locale === "id"
                ? `${divergentCount} tahap berbeda`
                : `${divergentCount} divergent stages`}
            </span>
          </div>

          <div className="mt-5 space-y-3">
            {comparison.stageDiffs.map((stageDiff) => {
              const stageA = processA.stages[stageDiff.index];
              const stageB = processB.stages[stageDiff.index];
              return (
                <article
                  key={stageDiff.key}
                  data-diverges={stageDiff.diverges ? "true" : "false"}
                  className={`rounded-2xl border p-4 transition-colors ${
                    stageDiff.diverges
                      ? "border-[#d69c82] bg-[#f9ece7]/45"
                      : "border-[#e6ddd0] bg-[#f5f0e6]/55"
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1c1815] font-mono text-[11px] font-semibold text-[#fbf9f5]">
                        {stageDiff.index + 1}
                      </span>
                      <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#1c1815]">
                        {stageDiff.key}
                      </span>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                        stageDiff.diverges
                          ? "bg-[#9e4b2b] text-[#fbf9f5]"
                          : "bg-[#2c5b46]/15 text-[#2c5b46]"
                      }`}
                    >
                      {stageDiff.diverges
                        ? locale === "id"
                          ? "Berbeda"
                          : "Diverges"
                        : locale === "id"
                          ? "Selaras"
                          : "Aligned"}
                    </span>
                  </div>

                  {stageDiff.visualDiffKeys.length > 0 && (
                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {stageDiff.visualDiffKeys.map((diffKey) => (
                        <span
                          key={diffKey}
                          className="rounded-full border border-[#e0b8a8] bg-[#fbf9f5] px-2 py-0.5 font-mono text-[10px] text-[#9e4b2b]"
                        >
                          {VISUAL_KEY_LABELS[diffKey]?.[locale] ?? diffKey}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="min-w-0 rounded-xl border border-[#e6ddd0] bg-[#fbf9f5]/90 p-3">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#9e4b2b]">
                        A &middot; {stageDiff.titleA[locale]}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5a5046]">
                        {stageDiff.summaryA[locale]}
                      </p>
                      {depthMode === "lab" && (
                        <p className="mt-2 border-t border-[#ede6da] pt-2 text-[11px] leading-relaxed text-[#1c1815]">
                          {stageA.labDetails.biochemicalNote[locale]}
                        </p>
                      )}
                    </div>

                    <div className="min-w-0 rounded-xl border border-[#e6ddd0] bg-[#fbf9f5]/90 p-3">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#2c5b46]">
                        B &middot; {stageDiff.titleB[locale]}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-[#5a5046]">
                        {stageDiff.summaryB[locale]}
                      </p>
                      {depthMode === "lab" && (
                        <p className="mt-2 border-t border-[#ede6da] pt-2 text-[11px] leading-relaxed text-[#1c1815]">
                          {stageB.labDetails.biochemicalNote[locale]}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Lab Parameter Diff Table */}
        <section
          data-testid="lab-diff-table"
          className={`rounded-3xl border p-5 backdrop-blur-md sm:p-6 ${
            depthMode === "lab"
              ? "border-[#2c5b46]/45 bg-[#e1eee7]/75"
              : "border-[#d9cfc0] bg-[#fbf9f5]/92"
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-[#2c5b46]">
                {locale === "id"
                  ? "Parameter Lab & Biokimia"
                  : "Lab & Biochemical Parameter Diff"}
              </p>
              <h2 className="mt-1 font-serif text-2xl font-normal text-[#1c1815]">
                {locale === "id"
                  ? "Perbandingan Spesifikasi Laboratorium"
                  : "Laboratory Specification Comparison"}
              </h2>
            </div>
            {depthMode === "lab" && (
              <span className="rounded-full bg-[#2c5b46] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#fbf9f5]">
                {locale === "id" ? "Lab Mode Aktif" : "Lab Mode Active"}
              </span>
            )}
          </div>

          {/* Desktop Table (md+) */}
          <div className="mt-4 hidden overflow-hidden rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5] md:block">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-[#d9cfc0] bg-[#f5f0e6] font-mono text-[10px] uppercase tracking-wider text-[#5a5046]">
                  <th className="px-4 py-3">
                    {locale === "id" ? "Parameter" : "Parameter"}
                  </th>
                  <th className="px-4 py-3 text-[#9e4b2b]">
                    A: {processA.name[locale]}
                  </th>
                  <th className="px-4 py-3 text-[#2c5b46]">
                    B: {processB.name[locale]}
                  </th>
                  <th className="px-4 py-3 text-right">
                    {locale === "id" ? "Status / Delta" : "Status / Delta"}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#ede6da]">
                {labRows.map((row) => (
                  <tr
                    key={row.key}
                    className={row.differs ? "bg-[#f9ece7]/30" : ""}
                  >
                    <td className="px-4 py-3 font-semibold text-[#1c1815]">
                      {row.label}
                    </td>
                    <td className="px-4 py-3 text-[#5a5046]">{row.valueA}</td>
                    <td className="px-4 py-3 text-[#5a5046]">{row.valueB}</td>
                    <td className="px-4 py-3 text-right font-mono text-[11px]">
                      {row.differs ? (
                        <span className="text-[#9e4b2b]">
                          {row.deltaNote ??
                            (locale === "id" ? "Berbeda" : "Differs")}
                        </span>
                      ) : (
                        <span className="text-[#2c5b46]">
                          {locale === "id" ? "Sama" : "Match"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Cards (<768px, zero horizontal overflow) */}
          <div className="mt-4 space-y-2.5 md:hidden">
            {labRows.map((row) => (
              <div
                key={row.key}
                className={`rounded-2xl border p-3.5 text-xs ${
                  row.differs
                    ? "border-[#d69c82] bg-[#fbf9f5]"
                    : "border-[#e6ddd0] bg-[#fbf9f5]/90"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-[#1c1815]">
                    {row.label}
                  </span>
                  <span
                    className={`font-mono text-[10px] ${
                      row.differs ? "text-[#9e4b2b]" : "text-[#2c5b46]"
                    }`}
                  >
                    {row.differs
                      ? row.deltaNote ??
                        (locale === "id" ? "Berbeda" : "Differs")
                      : locale === "id"
                        ? "Sama"
                        : "Match"}
                  </span>
                </div>
                <div className="mt-2 space-y-1.5">
                  <div className="rounded-lg bg-[#f9ece7]/60 px-2.5 py-1.5">
                    <span className="font-mono text-[10px] font-semibold text-[#9e4b2b]">
                      A:{" "}
                    </span>
                    <span className="text-[#1c1815]">{row.valueA}</span>
                  </div>
                  <div className="rounded-lg bg-[#e1eee7]/60 px-2.5 py-1.5">
                    <span className="font-mono text-[10px] font-semibold text-[#2c5b46]">
                      B:{" "}
                    </span>
                    <span className="text-[#1c1815]">{row.valueB}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Key Microbes Comparison */}
          <div className="mt-4 rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5] p-4 text-xs">
            <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#766a5e]">
              {locale === "id"
                ? "Perbandingan Mikroba Utama"
                : "Key Microbiota Comparison"}
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase text-[#5a5046]">
                  {locale === "id" ? "Bersama (A & B)" : "Shared (A & B)"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {comparison.labDiff.keyMicrobes.shared.length > 0 ? (
                    comparison.labDiff.keyMicrobes.shared.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-[#ede6da] px-2.5 py-0.5 font-mono text-[10px] italic text-[#1c1815]"
                      >
                        {m}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-[#766a5e]">
                      {locale === "id" ? "Tidak ada" : "None"}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase text-[#9e4b2b]">
                  {locale === "id" ? "Hanya Proses A" : "Only Process A"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {comparison.labDiff.keyMicrobes.onlyA.length > 0 ? (
                    comparison.labDiff.keyMicrobes.onlyA.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-[#9e4b2b]/12 px-2.5 py-0.5 font-mono text-[10px] italic text-[#9e4b2b]"
                      >
                        {m}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-[#766a5e]">
                      {locale === "id" ? "Tidak ada" : "None"}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="mb-1.5 font-mono text-[10px] uppercase text-[#2c5b46]">
                  {locale === "id" ? "Hanya Proses B" : "Only Process B"}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {comparison.labDiff.keyMicrobes.onlyB.length > 0 ? (
                    comparison.labDiff.keyMicrobes.onlyB.map((m) => (
                      <span
                        key={m}
                        className="rounded-full bg-[#2c5b46]/12 px-2.5 py-0.5 font-mono text-[10px] italic text-[#2c5b46]"
                      >
                        {m}
                      </span>
                    ))
                  ) : (
                    <span className="text-[11px] text-[#766a5e]">
                      {locale === "id" ? "Tidak ada" : "None"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
