"use client";

import type { CoffeeProcess, Locale, SensoryVector } from "@/domain/types";

interface DualSensoryRadarProps {
  processA: CoffeeProcess;
  processB: CoffeeProcess;
  locale: Locale;
}

const AXES: Array<{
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

export function DualSensoryRadar({
  processA,
  processB,
  locale,
}: DualSensoryRadarProps) {
  const cx = 130;
  const cy = 120;
  const maxR = 80;

  const pointAt = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / AXES.length - Math.PI / 2;
    const r = (Math.max(1, Math.min(10, val)) / 10) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const toPolygon = (sensory: SensoryVector) =>
    AXES.map((axis, i) => {
      const [x, y] = pointAt(i, sensory[axis.key]);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");

  const polyA = toPolygon(processA.sensoryProfile);
  const polyB = toPolygon(processB.sensoryProfile);

  return (
    <div
      data-testid="dual-sensory-radar"
      className="flex flex-col items-center gap-3"
    >
      <svg
        viewBox="0 0 260 240"
        className="h-56 w-full max-w-[260px]"
        role="img"
        aria-label={
          locale === "id"
            ? `Perbandingan radar sensori ${processA.name.id} dan ${processB.name.id}`
            : `Sensory radar comparison of ${processA.name.en} and ${processB.name.en}`
        }
      >
        {[0.33, 0.66, 1].map((scale) => (
          <polygon
            key={scale}
            points={AXES.map((_, i) => {
              const [x, y] = pointAt(i, scale * 10);
              return `${x.toFixed(1)},${y.toFixed(1)}`;
            }).join(" ")}
            fill="none"
            stroke="rgba(90,80,70,0.22)"
            strokeWidth="1"
          />
        ))}

        {AXES.map((axis, i) => {
          const [x, y] = pointAt(i, 10);
          const [lx, ly] = pointAt(i, 12.6);
          return (
            <g key={axis.key}>
              <line
                x1={cx}
                y1={cy}
                x2={x}
                y2={y}
                stroke="rgba(90,80,70,0.22)"
                strokeWidth="1"
              />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9.5"
                fill="#5a5046"
                className="font-mono uppercase"
              >
                {axis.label[locale]}
              </text>
            </g>
          );
        })}

        {/* Process A — Terracotta */}
        <polygon
          points={polyA}
          fill="rgba(158, 75, 43, 0.22)"
          stroke="#9e4b2b"
          strokeWidth="2.2"
        />
        {AXES.map((axis, i) => {
          const [x, y] = pointAt(i, processA.sensoryProfile[axis.key]);
          return (
            <circle
              key={`a-${axis.key}`}
              cx={x}
              cy={y}
              r="3"
              fill="#9e4b2b"
            />
          );
        })}

        {/* Process B — Botanical Green */}
        <polygon
          points={polyB}
          fill="rgba(44, 91, 70, 0.22)"
          stroke="#2c5b46"
          strokeWidth="2.2"
          strokeDasharray="4 2"
        />
        {AXES.map((axis, i) => {
          const [x, y] = pointAt(i, processB.sensoryProfile[axis.key]);
          return (
            <circle
              key={`b-${axis.key}`}
              cx={x}
              cy={y}
              r="3"
              fill="#2c5b46"
            />
          );
        })}
      </svg>

      {/* Legend */}
      <div className="flex w-full flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs">
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-4 rounded-sm bg-[#9e4b2b]"
            aria-hidden="true"
          />
          <span className="font-medium text-[#1c1815]">
            A: {processA.name[locale]}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span
            className="inline-block h-2.5 w-4 rounded-sm border border-dashed border-[#2c5b46] bg-[#2c5b46]/40"
            aria-hidden="true"
          />
          <span className="font-medium text-[#1c1815]">
            B: {processB.name[locale]}
          </span>
        </div>
      </div>
    </div>
  );
}
