"use client";

import type { CoffeeProcess, Locale } from "@/domain/types";
import { interpolateProcessStage } from "@/domain/stageInterpolation";

interface LiteProcessViewProps {
  process: CoffeeProcess;
  locale: Locale;
  stageProgress: number;
}

const GAS_BADGE_LABELS: Record<string, { en: string; id: string }> = {
  "anoxic-sealed": { en: "Anoxic · 0% O₂", id: "Anoksik · 0% O₂" },
  "co2-flush": { en: "CO₂ Pressurized", id: "CO₂ Bertekanan" },
  "n2-flush": { en: "N₂ Purged · 0% O₂", id: "Bilas N₂ · 0% O₂" },
};

export function LiteProcessView({
  process,
  locale,
  stageProgress,
}: LiteProcessViewProps) {
  const interp = interpolateProcessStage(process, stageProgress);
  const activeStage = process.stages[interp.stageIndex];
  const darkSurface = interp.darkRoomFactor > 0.65;
  const isAnoxic = interp.anoxicFactor > 0.5;
  const gasMode = activeStage.visual.gasMode;
  const gasBadge = GAS_BADGE_LABELS[gasMode]?.[locale];

  const skinRadius = 112;
  const mucilageRadius = 86 + interp.mucilageCoverage * 10;
  const parchmentRadius = 74;

  const surfaceCard = darkSurface
    ? "border-white/15 bg-[#1a1926]/92 text-[#f4f2f8]"
    : "border-[#d9cfc0] bg-[#fbf9f5]/94 text-[#1c1815]";

  return (
    <div
      data-testid="lite-process-view"
      className={`pointer-events-auto mx-auto flex w-full max-w-md flex-col items-center rounded-3xl border p-4 shadow-sm backdrop-blur-md transition-colors sm:p-5 ${surfaceCard}`}
    >
      {/* Top Status Badges */}
      <div className="flex w-full flex-wrap items-center justify-between gap-2">
        <span className="rounded-full border border-current/15 px-2.5 py-0.5 font-mono text-[10px] uppercase tracking-wider opacity-80">
          {locale === "id"
            ? `Mode Lite 2D · Tahap ${interp.stageIndex + 1}/6`
            : `Lite 2D · Stage ${interp.stageIndex + 1}/6`}
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          {darkSurface && (
            <span
              data-testid="lite-uv-zero-badge"
              className="rounded-full bg-[#3a3656] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#d8d3f8]"
            >
              {locale === "id" ? "Ruang Gelap · UV 0%" : "Dark-Room · UV-Zero"}
            </span>
          )}
          {isAnoxic && gasBadge && (
            <span
              data-testid="lite-anoxic-badge"
              className="rounded-full bg-[#2c5b46] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#fbf9f5]"
            >
              {gasBadge}
            </span>
          )}
          <span
            data-testid="lite-moisture-badge"
            className={`rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
              darkSurface
                ? "bg-white/10 text-[#f4f2f8]"
                : "bg-[#ede6da] text-[#1c1815]"
            }`}
          >
            {locale === "id" ? "Air" : "H₂O"} {interp.moisturePct.toFixed(1)}%
          </span>
        </div>
      </div>

      {/* Anatomical Cross-Section SVG */}
      <div className="my-2 w-full max-w-[300px]">
        <svg
          viewBox="0 0 280 280"
          role="img"
          aria-label={
            locale === "id"
              ? `Diagram anatomi kopi 2D untuk ${process.name.id}, tahap ${activeStage.title.id}, kadar air ${interp.moisturePct}%`
              : `2D coffee anatomy diagram for ${process.name.en}, stage ${activeStage.title.en}, moisture ${interp.moisturePct}%`
          }
          className="h-auto w-full"
        >
          <defs>
            <radialGradient id="lite-mucilage-grad" cx="50%" cy="45%" r="55%">
              <stop offset="0%" stopColor="#f0c879" stopOpacity="0.95" />
              <stop offset="100%" stopColor="#c98b32" stopOpacity="0.85" />
            </radialGradient>
            <radialGradient id="lite-exocarp-grad" cx="38%" cy="32%" r="68%">
              <stop
                offset="0%"
                stopColor={darkSurface ? "#9a2a38" : "#c0353a"}
              />
              <stop
                offset="100%"
                stopColor={darkSurface ? "#5a131c" : "#7e1920"}
              />
            </radialGradient>
          </defs>

          {/* Vessel / Chamber Outer Frame */}
          <circle
            cx="140"
            cy="140"
            r="130"
            fill={darkSurface ? "#12111c" : "#f5f0e6"}
            stroke={isAnoxic ? "#2c5b46" : darkSurface ? "#3e3a57" : "#d9cfc0"}
            strokeWidth={isAnoxic ? "2.5" : "1.5"}
            strokeDasharray={isAnoxic ? "none" : "5 4"}
          />

          {/* Liquid medium subtle halo if submerged / mosto / water */}
          {interp.liquidMedium !== "none" && (
            <circle
              cx="140"
              cy="140"
              r="122"
              fill={
                interp.liquidMedium === "mosto"
                  ? "#9e4b2b"
                  : interp.liquidMedium === "osmotic-syrup"
                    ? "#c98b32"
                    : "#4d8299"
              }
              fillOpacity={darkSurface ? 0.24 : 0.14}
            />
          )}

          {/* Exocarp (Cherry Skin) Ring */}
          <circle
            cx="140"
            cy="140"
            r={skinRadius}
            fill="url(#lite-exocarp-grad)"
            fillOpacity={Math.max(0, Math.min(1, interp.skinOpacity))}
            stroke={darkSurface ? "#c96a74" : "#6e151b"}
            strokeOpacity={Math.max(0, Math.min(1, interp.skinOpacity * 0.75))}
            strokeWidth="2"
          />

          {/* Mucilage (Mesocarp) Layer */}
          <circle
            cx="140"
            cy="140"
            r={mucilageRadius}
            fill="url(#lite-mucilage-grad)"
            fillOpacity={Math.max(0, Math.min(0.92, interp.mucilageCoverage * 0.92))}
            stroke="#b57824"
            strokeOpacity={Math.max(0, Math.min(0.7, interp.mucilageCoverage))}
            strokeWidth="1.5"
            strokeDasharray="3 2"
          />

          {/* Parchment (Endocarp) Shell */}
          <circle
            cx="140"
            cy="140"
            r={parchmentRadius}
            fill="#e4d6bb"
            fillOpacity={Math.max(0, Math.min(0.95, interp.parchmentOpacity * 0.92))}
            stroke="#b49e78"
            strokeOpacity={Math.max(0, Math.min(1, interp.parchmentOpacity))}
            strokeWidth="2"
          />

          {/* Twin Green / Parchment Coffee Beans (Endosperm) */}
          <g transform="translate(140, 140)">
            {/* Left bean half */}
            <path
              d="M -6 -48 C -36 -48, -50 -24, -50 0 C -50 24, -36 48, -6 48 C -2 48, -2 -48, -6 -48 Z"
              fill={interp.beanColorHex}
              stroke="#2a241e"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            {/* Right bean half */}
            <path
              d="M 6 -48 C 36 -48, 50 -24, 50 0 C 50 24, 36 48, 6 48 C 2 48, 2 -48, 6 -48 Z"
              fill={interp.beanColorHex}
              stroke="#2a241e"
              strokeOpacity="0.35"
              strokeWidth="1.5"
            />
            {/* Center-cut fissure / silver-skin seam */}
            <path
              d="M -22 -28 C -28 -8, -18 8, -22 28"
              fill="none"
              stroke="#fbf9f5"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
            <path
              d="M 22 -28 C 28 -8, 18 8, 22 28"
              fill="none"
              stroke="#fbf9f5"
              strokeOpacity="0.45"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </g>

          {/* Subtle Microbial Activity Dots */}
          {interp.microbeOverlay !== "none" && (
            <g opacity={darkSurface ? 0.85 : 0.7}>
              {[
                [66, 78],
                [214, 86],
                [56, 178],
                [222, 184],
                [140, 36],
                [140, 244],
              ].map(([cx, cy], idx) => (
                <circle
                  key={idx}
                  cx={cx}
                  cy={cy}
                  r={idx % 2 === 0 ? 3.5 : 2.5}
                  fill={
                    interp.microbeOverlay === "koji-mycelium"
                      ? "#f5efe0"
                      : interp.microbeOverlay === "lab-lactic"
                        ? "#58a682"
                        : "#e09d4d"
                  }
                />
              ))}
            </g>
          )}
        </svg>
      </div>

      {/* Anatomical Layer Readout */}
      <div className="grid w-full grid-cols-2 gap-1.5 text-[11px] sm:grid-cols-4">
        <div
          className={`rounded-xl border px-2 py-1.5 text-center ${
            darkSurface ? "border-white/10 bg-white/5" : "border-[#e6ddd0] bg-[#f5f0e6]"
          }`}
        >
          <div className="font-mono text-[9px] uppercase opacity-70">
            {locale === "id" ? "Kulit" : "Exocarp"}
          </div>
          <div className="font-mono text-xs font-semibold">
            {Math.round(interp.skinOpacity * 100)}%
          </div>
        </div>
        <div
          className={`rounded-xl border px-2 py-1.5 text-center ${
            darkSurface ? "border-white/10 bg-white/5" : "border-[#e6ddd0] bg-[#f5f0e6]"
          }`}
        >
          <div className="font-mono text-[9px] uppercase opacity-70">
            {locale === "id" ? "Musilase" : "Mucilage"}
          </div>
          <div className="font-mono text-xs font-semibold">
            {Math.round(interp.mucilageCoverage * 100)}%
          </div>
        </div>
        <div
          className={`rounded-xl border px-2 py-1.5 text-center ${
            darkSurface ? "border-white/10 bg-white/5" : "border-[#e6ddd0] bg-[#f5f0e6]"
          }`}
        >
          <div className="font-mono text-[9px] uppercase opacity-70">
            {locale === "id" ? "Parchment" : "Parchment"}
          </div>
          <div className="font-mono text-xs font-semibold">
            {Math.round(interp.parchmentOpacity * 100)}%
          </div>
        </div>
        <div
          className={`rounded-xl border px-2 py-1.5 text-center ${
            darkSurface ? "border-white/10 bg-white/5" : "border-[#e6ddd0] bg-[#f5f0e6]"
          }`}
        >
          <div className="font-mono text-[9px] uppercase opacity-70">
            {locale === "id" ? "Kadar Air" : "Moisture"}
          </div>
          <div className="font-mono text-xs font-semibold">
            {interp.moisturePct.toFixed(1)}%
          </div>
        </div>
      </div>
    </div>
  );
}
