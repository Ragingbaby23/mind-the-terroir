"use client";

import type { CoffeeProcess, Locale } from "@/domain/types";

interface StageScrubberProps {
  process: CoffeeProcess;
  locale: Locale;
  progress: number;
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5;
  moisturePct: number;
  darkSurface: boolean;
  isPlaying: boolean;
  reducedMotion: boolean;
  onTogglePlay: () => void;
  onProgressChange: (value: number) => void;
  onStageSelect: (index: 0 | 1 | 2 | 3 | 4 | 5) => void;
}

export function StageScrubber({
  process,
  locale,
  progress,
  stageIndex,
  moisturePct,
  darkSurface,
  isPlaying,
  reducedMotion,
  onTogglePlay,
  onProgressChange,
  onStageSelect,
}: StageScrubberProps) {
  const activeStage = process.stages[stageIndex];

  return (
    <div
      className={`rounded-2xl border p-3.5 shadow-sm backdrop-blur-md transition-[background-color,border-color,color] duration-200 ease-out sm:p-4 ${
        darkSurface
          ? "border-white/15 bg-[#1a1926]/86 text-[#f4f2f8]"
          : "border-[#d9cfc0] bg-[#fbf9f5]/92 text-[#1c1815]"
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Accessible 44x44px Guided 3D Playback Button */}
        <button
          type="button"
          onClick={onTogglePlay}
          disabled={reducedMotion}
          aria-pressed={isPlaying}
          data-testid="stage-play-toggle"
          aria-label={
            isPlaying
              ? locale === "id"
                ? "Jeda animasi 3D tahapan proses"
                : "Pause 3D process animation"
              : locale === "id"
                ? "Putar animasi 3D tahapan proses"
                : "Play 3D process animation"
          }
          title={
            reducedMotion
              ? locale === "id"
                ? "Dinonaktifkan saat Reduced Motion aktif"
                : "Disabled under Reduced Motion"
              : isPlaying
                ? locale === "id"
                  ? "Jeda animasi"
                  : "Pause animation"
                : locale === "id"
                  ? "Putar otomatis tahapan 1–6"
                  : "Auto-play stages 1–6"
          }
          className={`inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] disabled:cursor-not-allowed disabled:opacity-45 ${
            isPlaying
              ? "border-[#9e4b2b] bg-[#9e4b2b] text-white"
              : darkSurface
                ? "border-white/20 bg-white/10 text-[#f4f2f8] hover:bg-white/18"
                : "border-[#c5b8a4] bg-[#f5f0e6] text-[#1c1815] hover:bg-[#ede6da]"
          }`}
        >
          {isPlaying ? (
            <svg
              viewBox="0 0 16 16"
              className="h-4 w-4 fill-current"
              aria-hidden="true"
            >
              <rect x="3.5" y="2.75" width="3.25" height="10.5" rx="0.75" />
              <rect x="9.25" y="2.75" width="3.25" height="10.5" rx="0.75" />
            </svg>
          ) : (
            <svg
              viewBox="0 0 16 16"
              className="ml-0.5 h-4 w-4 fill-current"
              aria-hidden="true"
            >
              <path d="M4.25 2.9a.75.75 0 0 1 1.13-.65l7.9 4.6a.75.75 0 0 1 0 1.3l-7.9 4.6a.75.75 0 0 1-1.13-.65V2.9Z" />
            </svg>
          )}
        </button>

        <div className="min-w-0 flex-1">
          <div className="mb-1.5 flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider tabular-nums">
            <span className="truncate">
              {locale === "id"
                ? `Tahap ${stageIndex + 1} / 6`
                : `Stage ${stageIndex + 1} / 6`}
              <span
                className={`ml-1.5 hidden font-sans normal-case tracking-normal sm:inline ${
                  darkSurface ? "text-white/65" : "text-[#6e6154]"
                }`}
              >
                &middot; {activeStage.title[locale]}
              </span>
            </span>
            <span className="shrink-0">
              {locale === "id" ? "Air" : "H₂O"}: {moisturePct.toFixed(1)}%
            </span>
          </div>

          <input
            type="range"
            min={0}
            max={1}
            step={0.005}
            value={progress}
            onChange={(e) => onProgressChange(parseFloat(e.target.value))}
            aria-label={
              locale === "id"
                ? "Scrubber tahapan proses kopi"
                : "Coffee process stage scrubber"
            }
            data-testid="stage-scrubber"
            className="h-2 w-full cursor-pointer accent-[#9e4b2b]"
          />
        </div>
      </div>

      {/* Tactile 6-stage step buttons */}
      <div className="mt-2.5 grid grid-cols-6 gap-1.5">
        {process.stages.map((stage) => {
          const active = stage.index === stageIndex;
          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => onStageSelect(stage.index)}
              aria-current={active ? "step" : undefined}
              className={`min-h-8 rounded-lg px-1.5 py-1 text-center font-mono text-[10px] tabular-nums transition-[background-color,color,transform] duration-150 ease-out active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9e4b2b] ${
                active
                  ? "bg-[#9e4b2b] font-semibold text-white"
                  : darkSurface
                    ? "bg-white/10 text-white/75 hover:bg-white/20"
                    : "bg-[#ede6da] text-[#5a5046] hover:bg-[#e1d7c6]"
              }`}
            >
              {stage.index + 1}
            </button>
          );
        })}
      </div>

      {/* Screen-reader live stage announcement */}
      <span className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {locale === "id"
          ? `Tahap ${stageIndex + 1} dari 6: ${activeStage.title.id}, kadar air ${moisturePct.toFixed(1)} persen`
          : `Stage ${stageIndex + 1} of 6: ${activeStage.title.en}, moisture ${moisturePct.toFixed(1)} percent`}
      </span>
    </div>
  );
}
