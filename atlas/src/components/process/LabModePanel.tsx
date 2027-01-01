"use client";

import type { CoffeeProcess, Locale, ProcessStage } from "@/domain/types";

interface LabModePanelProps {
  process: CoffeeProcess;
  activeStage: ProcessStage;
  locale: Locale;
  darkSurface?: boolean;
}

export function LabModePanel({
  process,
  activeStage,
  locale,
  darkSurface = false,
}: LabModePanelProps) {
  const { labDetails } = activeStage;
  const microbes = labDetails.dominantMicrobes ?? [];
  const citations = process.labOverview.citations ?? [];

  const metrics: Array<{ label: string; value: string }> = [];
  if (labDetails.tempCelsiusRange) {
    metrics.push({
      label: locale === "id" ? "Suhu" : "Temp",
      value: `${labDetails.tempCelsiusRange[0]}–${labDetails.tempCelsiusRange[1]} °C`,
    });
  }
  if (labDetails.durationHoursRange) {
    metrics.push({
      label: locale === "id" ? "Durasi" : "Duration",
      value: `${labDetails.durationHoursRange[0]}–${labDetails.durationHoursRange[1]} h`,
    });
  }
  if (labDetails.phRange) {
    metrics.push({
      label: "pH",
      value: `${labDetails.phRange[0]}–${labDetails.phRange[1]}`,
    });
  }
  if (labDetails.brixRange) {
    metrics.push({
      label: "Brix",
      value: `${labDetails.brixRange[0]}–${labDetails.brixRange[1]} °Bx`,
    });
  }
  if (labDetails.waterActivityRange) {
    metrics.push({
      label: "a_w",
      value: `${labDetails.waterActivityRange[0]}–${labDetails.waterActivityRange[1]}`,
    });
  }

  return (
    <div
      data-testid="lab-mode-panel"
      className={`mt-4 space-y-3 rounded-xl border p-3.5 text-xs ${
        darkSurface
          ? "border-[#6e9e86]/40 bg-[#2c5b46]/20 text-[#e4f1ea]"
          : "border-[#bdd6c9] bg-[#e1eee7]/75 text-[#1c1815]"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span
          className={`font-mono text-[10px] font-semibold uppercase tracking-widest ${
            darkSurface ? "text-[#9fd9be]" : "text-[#2c5b46]"
          }`}
        >
          Lab / Researcher Mode
        </span>
        <span className="font-mono text-[10px] tabular-nums opacity-75">
          {locale === "id"
            ? `Tahap ${activeStage.index + 1}/6`
            : `Stage ${activeStage.index + 1}/6`}
        </span>
      </div>

      <p className="leading-relaxed">{labDetails.biochemicalNote[locale]}</p>

      {metrics.length > 0 && (
        <div className="grid grid-cols-2 gap-2 font-mono text-[11px] tabular-nums">
          {metrics.map((metric) => (
            <div
              key={metric.label}
              className={`rounded-lg border px-2.5 py-1.5 ${
                darkSurface
                  ? "border-white/10 bg-black/20"
                  : "border-[#bdd6c9]/80 bg-[#fbf9f5]/80"
              }`}
            >
              <span className="block text-[9px] uppercase tracking-wider opacity-70">
                {metric.label}
              </span>
              <span className="font-semibold">{metric.value}</span>
            </div>
          ))}
        </div>
      )}

      {microbes.length > 0 && (
        <div>
          <div className="mb-1 font-mono text-[10px] uppercase tracking-wider opacity-75">
            {locale === "id" ? "Mikroba Dominan" : "Dominant Microbes"}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {microbes.map((microbe) => (
              <span
                key={microbe}
                className={`rounded-full px-2 py-0.5 font-mono text-[10px] italic ${
                  darkSurface
                    ? "bg-white/12 text-[#e4f1ea]"
                    : "bg-[#2c5b46]/12 text-[#1d4030]"
                }`}
              >
                {microbe}
              </span>
            ))}
          </div>
        </div>
      )}

      <div
        className={`rounded-lg border p-2.5 text-[11px] leading-relaxed ${
          darkSurface
            ? "border-[#e08b69]/35 bg-[#9e4b2b]/18 text-[#fbe5dc]"
            : "border-[#e0b8a8] bg-[#f9ece7] text-[#5e2713]"
        }`}
      >
        <strong className="font-semibold">
          {locale === "id" ? "Risiko Defek:" : "Defect Risk:"}
        </strong>{" "}
        {labDetails.defectRisk[locale]}
      </div>

      {process.scientificClarification && (
        <div
          data-testid="scientific-clarification"
          className={`rounded-lg border p-2.5 text-[11px] leading-relaxed ${
            darkSurface
              ? "border-white/15 bg-white/8 text-[#f4f2f8]"
              : "border-[#c5b8a4] bg-[#fbf9f5]/90 text-[#1c1815]"
          }`}
        >
          <div
            className={`mb-0.5 font-mono text-[9px] font-semibold uppercase tracking-widest ${
              darkSurface ? "text-[#e59270]" : "text-[#9e4b2b]"
            }`}
          >
            {locale === "id" ? "Klarifikasi Ilmiah" : "Scientific Clarification"}
          </div>
          <p>{process.scientificClarification[locale]}</p>
        </div>
      )}

      {citations.length > 0 && (
        <div className="border-t border-current/15 pt-2">
          <div className="mb-1 font-mono text-[9px] uppercase tracking-widest opacity-75">
            {locale === "id" ? "Referensi & Sitasi" : "Citations"}
          </div>
          <ul className="space-y-1 text-[10px] leading-snug opacity-80">
            {citations.map((citation) => (
              <li key={citation}>&bull; {citation}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
