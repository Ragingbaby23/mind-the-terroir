"use client";

import { useEffect } from "react";
import Link from "next/link";
import type { Locale } from "@/domain/types";
import { TERROIRS } from "@/data/catalog";
import { useStageStore } from "@/store/stageStore";

interface HeroOverlayProps {
  locale: Locale;
}

export function HeroOverlay({ locale }: HeroOverlayProps) {
  const setScene = useStageStore((s) => s.setScene);
  const depthMode = useStageStore((s) => s.depthMode);

  useEffect(() => {
    setScene("hero");
  }, [setScene]);

  return (
    <div className="pointer-events-none flex min-h-screen items-center px-4 pt-20 pb-12 sm:px-6">
      <div className="mx-auto w-full max-w-7xl">
        <div className="pointer-events-auto max-w-xl rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/86 p-7 shadow-sm backdrop-blur-md sm:p-9">
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#9e4b2b]">
            {locale === "id"
              ? "Atlas 3D Proses & Terroir Kopi Global"
              : "Global Coffee Process & Terroir 3D Atlas"}
          </p>
          <h1 className="mt-3 font-serif text-4xl font-normal leading-[1.08] tracking-tight text-[#1c1815] sm:text-5xl">
            {locale === "id" ? (
              <>
                Dari <em>cherry</em> ke biji hijau, dipetakan secara ilmiah.
              </>
            ) : (
              <>
                From <em>cherry</em> to green bean, mapped in 3D science.
              </>
            )}
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[#5a5046] sm:text-base">
            {locale === "id"
              ? "Eksplorasi interaktif 3D berbasis 10 tahun riset fermentasi kopi. Beralih mulus antara Explorer Mode dan Lab / Researcher Mode tanpa memutus visual."
              : "Interactive 3D exploration built on 10 years of coffee fermentation research. Toggle seamlessly between Explorer Mode and Lab / Researcher Mode without resetting the stage."}
          </p>

          <div className="mt-6 flex flex-wrap gap-3">
            <Link
              href={`/${locale}/terroir`}
              data-testid="cta-terroir-globe"
              className="inline-flex min-h-11 items-center rounded-xl bg-[#1c1815] px-5 text-sm font-medium text-[#fbf9f5] transition-colors hover:bg-[#9e4b2b]"
            >
              {locale === "id"
                ? "Jelajahi Terroir Globe 3D"
                : "Explore 3D Terroir Globe"}
            </Link>
            <Link
              href={`/${locale}/process/dark-room-fermentation`}
              data-testid="cta-process-explorer"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#c5b8a4] bg-[#fbf9f5] px-5 text-sm font-medium text-[#1c1815] transition-colors hover:bg-[#ede6da]"
            >
              {locale === "id"
                ? "Jelajahi Proses Kopi 3D"
                : "Explore 3D Coffee Processes"}
            </Link>
            <Link
              href={`/${locale}/varieties`}
              data-testid="cta-variety-tree"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#2c5b46]/40 bg-[#e6f1eb]/85 px-5 text-sm font-medium text-[#2c5b46] transition-colors hover:bg-[#2c5b46] hover:text-[#fbf9f5]"
            >
              {locale === "id" ? "Pohon Varietas" : "Variety Tree"}
            </Link>
            <Link
              href={`/${locale}/compare`}
              data-testid="cta-compare-processes"
              className="inline-flex min-h-11 items-center rounded-xl border border-[#9e4b2b]/40 bg-[#f9ece7]/85 px-5 text-sm font-medium text-[#9e4b2b] transition-colors hover:bg-[#9e4b2b] hover:text-[#fbf9f5]"
            >
              {locale === "id" ? "Bandingkan Proses" : "Compare Processes"}
            </Link>
          </div>

          <div className="mt-7 border-t border-[#ddd4c6] pt-5">
            <div className="mb-2.5 font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
              {locale === "id"
                ? "Seed Terroir (Latitude × Elevation)"
                : "Seed Terroirs (Latitude × Elevation)"}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {TERROIRS.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-[#ddd4c6] bg-[#f5f0e6]/70 p-3 text-xs"
                >
                  <div className="font-semibold text-[#1c1815]">
                    {t.regionName[locale]}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[#9e4b2b] tabular-nums">
                    {t.elevationMasl[0]}–{t.elevationMasl[1]} masl &middot;{" "}
                    {Math.abs(t.coordinates.lat).toFixed(1)}°
                    {t.coordinates.lat >= 0 ? "N" : "S"}
                  </div>
                  <p className="mt-1.5 leading-snug text-[#5a5046]">
                    {depthMode === "lab" && t.labMicrobiotaNote
                      ? t.labMicrobiotaNote[locale]
                      : t.latitudeElevationNote[locale]}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
