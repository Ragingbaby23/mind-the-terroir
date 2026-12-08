"use client";

import type { Locale, SensoryVector } from "@/domain/types";

interface SensoryRadarProps {
  sensory: SensoryVector;
  locale: Locale;
  darkSurface?: boolean;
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

export function SensoryRadar({
  sensory,
  locale,
  darkSurface = false,
}: SensoryRadarProps) {
  const cx = 122;
  const cy = 107;
  const maxR = 64;

  const pointAt = (idx: number, val: number) => {
    const angle = (Math.PI * 2 * idx) / AXES.length - Math.PI / 2;
    const r = (Math.max(1, Math.min(10, val)) / 10) * maxR;
    return [cx + Math.cos(angle) * r, cy + Math.sin(angle) * r] as const;
  };

  const polygonPoints = AXES.map((axis, i) => {
    const [x, y] = pointAt(i, sensory[axis.key]);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(" ");

  const gridStroke = darkSurface ? "rgba(255,255,255,0.16)" : "rgba(90,80,70,0.2)";
  const labelColor = darkSurface ? "#d6d3df" : "#5a5046";

  return (
    <svg
      viewBox="0 0 244 214"
      className="h-44 w-full max-w-[244px]"
      role="img"
      aria-label={
        locale === "id" ? "Radar profil sensori kopi" : "Coffee sensory profile radar"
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
          stroke={gridStroke}
          strokeWidth="1"
        />
      ))}

      {AXES.map((axis, i) => {
        const [x, y] = pointAt(i, 10);
        const [lx, ly] = pointAt(i, 13.4);
        return (
          <g key={axis.key}>
            <line
              x1={cx}
              y1={cy}
              x2={x}
              y2={y}
              stroke={gridStroke}
              strokeWidth="1"
            />
            <text
              x={lx}
              y={ly}
              textAnchor="middle"
              dominantBaseline="middle"
              fontSize="9"
              fill={labelColor}
              className="font-mono uppercase"
            >
              {axis.label[locale]}
            </text>
          </g>
        );
      })}

      <polygon
        points={polygonPoints}
        fill={darkSurface ? "rgba(110, 158, 134, 0.34)" : "rgba(158, 75, 43, 0.24)"}
        stroke={darkSurface ? "#85c7a7" : "#9e4b2b"}
        strokeWidth="2"
      />
    </svg>
  );
}
