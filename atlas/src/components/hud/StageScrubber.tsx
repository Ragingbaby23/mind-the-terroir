"use client";

import type { CoffeeProcess, Locale } from "@/domain/types";

interface StageScrubberProps {
  process: CoffeeProcess;
  locale: Locale;
  progress: number;
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5;
  moisturePct: number;
  darkSurface: boolean;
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
  onProgressChange,
  onStageSelect,
}: StageScrubberProps) {
  return (
    <div
      className={`rounded-2xl border p-4 backdrop-blur-md transition-colors ${
        darkSurface
          ? "border-white/15 bg-[#1a1926]/85 text-[#f4f2f8]"
          : "border-[#d9cfc0] bg-[#fbf9f5]/90 text-[#1c1815]"
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2 font-mono text-[11px] uppercase tracking-wider">
        <span>
          {locale === "id" ? `Tahap ${stageIndex + 1} / 6` : `Stage ${stageIndex + 1} / 6`}
        </span>
        <span>
          {locale === "id" ? "Kadar Air" : "Moisture"}: {moisturePct.toFixed(1)}%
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
          locale === "id" ? "Scrubber tahapan proses kopi" : "Coffee process stage scrubber"
        }
        data-testid="stage-scrubber"
        className="w-full accent-[#9e4b2b]"
      />

      <div className="mt-2 grid grid-cols-6 gap-1">
        {process.stages.map((stage) => {
          const active = stage.index === stageIndex;
          return (
            <button
              key={stage.key}
              type="button"
              onClick={() => onStageSelect(stage.index)}
              className={`rounded-lg px-1.5 py-1 text-center font-mono text-[10px] transition-colors ${
                active
                  ? "bg-[#9e4b2b] text-white"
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
    </div>
  );
}
