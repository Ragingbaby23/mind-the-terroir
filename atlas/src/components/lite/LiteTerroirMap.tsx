"use client";

import type { KeyboardEvent } from "react";
import type { Locale, MicroTerroir } from "@/domain/types";

interface LiteTerroirMapProps {
  terroirs: MicroTerroir[];
  locale: Locale;
  activeTerroirId: string | null;
  onSelectTerroir: (id: string) => void;
}

const MAP_WIDTH = 720;
const MAP_HEIGHT = 360;

function projectLng(lng: number): number {
  return ((lng + 180) / 360) * MAP_WIDTH;
}

function projectLat(lat: number): number {
  return ((90 - lat) / 180) * MAP_HEIGHT;
}

export function LiteTerroirMap({
  terroirs,
  locale,
  activeTerroirId,
  onSelectTerroir,
}: LiteTerroirMapProps) {
  const yNorthSubtrop = projectLat(35);
  const yNorthTropic = projectLat(23.5);
  const yEquator = projectLat(0);
  const ySouthTropic = projectLat(-23.5);
  const ySouthSubtrop = projectLat(-35);

  const handlePinKeyDown = (e: KeyboardEvent<SVGGElement>, id: string) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelectTerroir(id);
    }
  };

  return (
    <div
      data-testid="lite-terroir-map"
      className="pointer-events-auto w-full rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-4 shadow-sm backdrop-blur-md sm:p-5"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-mono text-[10px] uppercase tracking-widest text-[#9e4b2b]">
            {locale === "id"
              ? "Peta Terroir 2D Equirectangular (Mode Lite)"
              : "2D Equirectangular Terroir Map (Lite Mode)"}
          </p>
          <p className="text-xs text-[#5a5046]">
            {locale === "id"
              ? "Klik pin micro-terroir untuk membuka lembar atlas detail."
              : "Click any micro-terroir pin to open its editorial atlas sheet."}
          </p>
        </div>
        <span className="rounded-full bg-[#ede6da] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#5a5046]">
          {terroirs.length} {locale === "id" ? "pin aktif" : "active pins"}
        </span>
      </div>

      <div className="overflow-hidden rounded-2xl border border-[#ddd4c6] bg-[#f3ede2]">
        <svg
          viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}
          role="img"
          aria-label={
            locale === "id"
              ? "Peta dunia 2D menampilkan Sabuk Kopi dan Tepi Subtropis dengan pin micro-terroir interaktif"
              : "2D world map showing the Coffee Belt and Subtropical Edges with interactive micro-terroir pins"
          }
          className="block h-auto w-full"
        >
          {/* Ocean Backdrop */}
          <rect width={MAP_WIDTH} height={MAP_HEIGHT} fill="#f2ece0" />

          {/* Simplified Stylized Continental Silhouettes */}
          <g fill="#e3d9c7" stroke="#d1c4ae" strokeWidth="0.8">
            {/* North & Central America */}
            <path d="M 60 55 L 155 48 L 195 95 L 175 135 L 195 162 L 175 170 L 145 148 L 118 115 L 85 95 Z" />
            {/* South America */}
            <path d="M 192 168 L 245 176 L 280 218 L 258 272 L 228 310 L 208 265 L 196 210 Z" />
            {/* Europe */}
            <path d="M 332 58 L 415 52 L 425 92 L 385 104 L 340 96 Z" />
            {/* Africa */}
            <path d="M 334 112 L 418 110 L 456 155 L 442 224 L 408 258 L 382 248 L 368 188 L 328 164 Z" />
            {/* Middle East & Asia */}
            <path d="M 418 96 L 568 62 L 620 112 L 585 165 L 538 174 L 502 152 L 468 158 L 430 132 Z" />
            {/* Maritime SE Asia (Indonesia / PNG) */}
            <path d="M 548 180 L 615 186 L 628 200 L 552 198 Z" />
            {/* Australia */}
            <path d="M 578 214 L 648 216 L 656 266 L 598 268 L 574 242 Z" />
          </g>

          {/* Subtropical Edge Bands (23.5°..35° N & S) */}
          <rect
            x="0"
            y={yNorthSubtrop}
            width={MAP_WIDTH}
            height={yNorthTropic - yNorthSubtrop}
            fill="#2c5b46"
            fillOpacity="0.12"
          />
          <rect
            x="0"
            y={ySouthTropic}
            width={MAP_WIDTH}
            height={ySouthSubtrop - ySouthTropic}
            fill="#2c5b46"
            fillOpacity="0.12"
          />

          {/* Coffee Belt Band (-23.5°..23.5°) */}
          <rect
            x="0"
            y={yNorthTropic}
            width={MAP_WIDTH}
            height={ySouthTropic - yNorthTropic}
            fill="#9e4b2b"
            fillOpacity="0.11"
          />

          {/* Graticule Lines */}
          <g stroke="#b8ab96" strokeOpacity="0.45" strokeWidth="0.7">
            {[-120, -60, 0, 60, 120].map((lng) => {
              const x = projectLng(lng);
              return (
                <line
                  key={`lng-${lng}`}
                  x1={x}
                  y1={0}
                  x2={x}
                  y2={MAP_HEIGHT}
                  strokeDasharray="3 4"
                />
              );
            })}
            <line
              x1={0}
              y1={yNorthSubtrop}
              x2={MAP_WIDTH}
              y2={yNorthSubtrop}
              stroke="#2c5b46"
              strokeOpacity="0.45"
              strokeDasharray="4 3"
            />
            <line
              x1={0}
              y1={yNorthTropic}
              x2={MAP_WIDTH}
              y2={yNorthTropic}
              stroke="#9e4b2b"
              strokeOpacity="0.55"
              strokeDasharray="4 3"
            />
            <line
              x1={0}
              y1={yEquator}
              x2={MAP_WIDTH}
              y2={yEquator}
              stroke="#1c1815"
              strokeOpacity="0.35"
            />
            <line
              x1={0}
              y1={ySouthTropic}
              x2={MAP_WIDTH}
              y2={ySouthTropic}
              stroke="#9e4b2b"
              strokeOpacity="0.55"
              strokeDasharray="4 3"
            />
            <line
              x1={0}
              y1={ySouthSubtrop}
              x2={MAP_WIDTH}
              y2={ySouthSubtrop}
              stroke="#2c5b46"
              strokeOpacity="0.45"
              strokeDasharray="4 3"
            />
          </g>

          {/* Latitude Labels */}
          <g
            fontFamily="var(--font-mono), monospace"
            fontSize="8.5"
            fill="#5a5046"
          >
            <text x="8" y={yNorthSubtrop - 3}>
              35°N
            </text>
            <text x="8" y={yNorthTropic - 3} fill="#9e4b2b">
              23.5°N
            </text>
            <text x="8" y={yEquator - 3}>
              0° EQ
            </text>
            <text x="8" y={ySouthTropic + 10} fill="#9e4b2b">
              23.5°S
            </text>
            <text x="8" y={ySouthSubtrop + 10}>
              35°S
            </text>
          </g>

          {/* Interactive Micro-Terroir Pins */}
          {terroirs.map((t) => {
            const cx = projectLng(t.coordinates.lng);
            const cy = projectLat(t.coordinates.lat);
            const isSelected = activeTerroirId === t.id;
            const isSubtropical = t.latitudeBand === "subtropical-edge";
            const fill = isSubtropical ? "#2c5b46" : "#9e4b2b";

            return (
              <g
                key={t.id}
                role="button"
                tabIndex={0}
                data-testid={`lite-terroir-pin-${t.id}`}
                aria-label={`${t.regionName[locale]}, ${t.countryName[locale]}`}
                onClick={() => onSelectTerroir(t.id)}
                onKeyDown={(e) => handlePinKeyDown(e, t.id)}
                className="cursor-pointer focus:outline-none"
              >
                <title>
                  {`${t.regionName[locale]} (${t.countryName[locale]}) · ${t.elevationMasl[0]}–${t.elevationMasl[1]} masl`}
                </title>

                {isSelected && (
                  <circle
                    cx={cx}
                    cy={cy}
                    r={10}
                    fill={fill}
                    fillOpacity="0.24"
                    stroke={fill}
                    strokeWidth="1.5"
                  />
                )}

                <circle
                  cx={cx}
                  cy={cy}
                  r={isSelected ? 5.5 : 4}
                  fill={fill}
                  stroke="#fbf9f5"
                  strokeWidth={isSelected ? 2 : 1.2}
                />
              </g>
            );
          })}
        </svg>
      </div>

      {/* Band Legend */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-[#5a5046]">
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9e4b2b]" />
            {locale === "id"
              ? "Sabuk Kopi (-23.5°..23.5°)"
              : "Coffee Belt (-23.5°..23.5°)"}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-[#2c5b46]" />
            {locale === "id"
              ? "Tepi Subtropis (23.5°..35° N/S)"
              : "Subtropical Edge (23.5°..35° N/S)"}
          </span>
        </div>
        <span>
          {locale === "id" ? "Proyeksi Equirectangular" : "Equirectangular"}
        </span>
      </div>
    </div>
  );
}
