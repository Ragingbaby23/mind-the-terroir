"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { getProcessById } from "@/data/catalog";
import type { Locale, MicroTerroir } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";
import { SensoryRadar } from "@/components/hud/SensoryRadar";

interface TerroirDrawerProps {
  terroir: MicroTerroir;
  locale: Locale;
  onClose: () => void;
}

export function TerroirDrawer({ terroir, locale, onClose }: TerroirDrawerProps) {
  const depthMode = useStageStore((s) => s.depthMode);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isSubtropical = terroir.latitudeBand === "subtropical-edge";
  const latLabel = `${Math.abs(terroir.coordinates.lat).toFixed(1)}°${
    terroir.coordinates.lat >= 0 ? "N" : "S"
  }`;

  useEffect(() => {
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      previousFocusRef.current?.focus?.();
    };
  }, [onClose]);

  return (
    <aside
      key={terroir.id}
      data-testid="terroir-drawer"
      aria-labelledby="terroir-drawer-title"
      className="atlas-scroll animate-panel-enter pointer-events-auto max-h-[calc(100vh-7.5rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-5 shadow-[0_14px_36px_-12px_rgba(28,24,21,0.16),0_2px_6px_-2px_rgba(28,24,21,0.06)] ring-1 ring-inset ring-white/55 backdrop-blur-md"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-[#9e4b2b]">
            {terroir.countryName[locale]} &middot; {terroir.countryCode}
          </p>
          <h2
            id="terroir-drawer-title"
            className="mt-0.5 font-serif text-2xl font-medium leading-tight text-[#1c1815]"
          >
            {terroir.regionName[locale]}
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={locale === "id" ? "Tutup panel terroir" : "Close terroir drawer"}
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#d9cfc0] text-base text-[#5a5046] transition-[background-color,transform] duration-150 ease-out hover:bg-[#ede6da] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b]"
        >
          <span aria-hidden="true">&times;</span>
        </button>
      </div>

      {/* Latitude x Elevation Scientific Badge */}
      <div
        className={`mt-3 rounded-xl border p-3 text-xs ${
          isSubtropical
            ? "border-[#bdd6c9] bg-[#e1eee7]/75 text-[#1c1815]"
            : "border-[#e3cec2] bg-[#f2e2da]/75 text-[#1c1815]"
        }`}
      >
        <div className="flex items-center justify-between gap-2 font-mono text-[11px] font-semibold tabular-nums">
          <span>
            {terroir.elevationMasl[0].toLocaleString()}–
            {terroir.elevationMasl[1].toLocaleString()} masl
          </span>
          <span>
            {latLabel} &middot;{" "}
            {isSubtropical
              ? locale === "id"
                ? "Tepi Subtropis"
                : "Subtropical Edge"
              : terroir.latitudeBand}
          </span>
        </div>
        <p className="mt-1.5 leading-relaxed text-[#5a5046]">
          {terroir.latitudeElevationNote[locale]}
        </p>
      </div>

      <p className="mt-3 text-sm leading-relaxed text-[#5a5046]">
        {terroir.explorerSummary[locale]}
      </p>

      {/* Wine-Atlas Specs */}
      <dl className="mt-4 grid grid-cols-1 gap-2.5 rounded-xl border border-[#ddd4c6] bg-[#f5f0e6]/75 p-3.5 text-xs">
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-[#766a5e]">
            {locale === "id" ? "Geologi Tanah" : "Soil Geology"}
          </dt>
          <dd className="mt-0.5 font-medium text-[#1c1815]">
            {terroir.soilGeology[locale]}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-[#766a5e]">
            {locale === "id" ? "Mikroklimat" : "Microclimate"}
          </dt>
          <dd className="mt-0.5 font-medium text-[#1c1815]">
            {terroir.microclimate[locale]}
          </dd>
        </div>
        <div>
          <dt className="font-mono text-[10px] uppercase tracking-wider text-[#766a5e]">
            {locale === "id" ? "Varietas Utama" : "Key Varietals"}
          </dt>
          <dd className="mt-1 flex flex-wrap gap-1">
            {terroir.keyVarietals.map((v) => (
              <span
                key={v}
                className="rounded-full border border-[#d9cfc0] bg-[#fbf9f5] px-2.5 py-0.5 text-[11px] text-[#1c1815]"
              >
                {v}
              </span>
            ))}
          </dd>
        </div>
      </dl>

      {/* Lab Mode Microbiota Note */}
      {depthMode === "lab" && terroir.labMicrobiotaNote && (
        <div
          data-testid="terroir-lab-note"
          className="mt-3 rounded-xl border border-[#bdd6c9] bg-[#e1eee7]/70 p-3.5 text-xs text-[#1c1815]"
        >
          <div className="font-mono text-[10px] font-semibold uppercase tracking-widest text-[#2c5b46]">
            {locale === "id"
              ? "Lab Mode · Mikrobiota & Pascapanen Lokal"
              : "Lab Mode · Local Microbiota & Post-Harvest"}
          </div>
          <p className="mt-1 leading-relaxed">
            {terroir.labMicrobiotaNote[locale]}
          </p>
        </div>
      )}

      {/* Sensory Radar */}
      <div className="mt-4 flex flex-col items-center rounded-xl border border-[#ddd4c6] bg-[#fbf9f5] py-2">
        <span className="font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
          {locale === "id" ? "Profil Sensori Khas" : "Signature Sensory Profile"}
        </span>
        <SensoryRadar sensory={terroir.sensoryProfile} locale={locale} />
      </div>

      {/* Signature Processes Deep Links (preserves ?fromTerroir=...) */}
      <div className="mt-4">
        <div className="mb-2 font-mono text-[10px] uppercase tracking-widest text-[#766a5e]">
          {locale === "id"
            ? "Jelajahi Proses 3D Khas Daerah Ini"
            : "Explore Signature 3D Processes"}
        </div>
        <div className="flex flex-wrap gap-2">
          {terroir.signatureProcessIds.map((pid) => {
            const proc = getProcessById(pid);
            if (!proc) return null;
            return (
              <Link
                key={pid}
                href={`/${locale}/process/${pid}?fromTerroir=${terroir.id}`}
                data-testid={`terroir-process-link-${pid}`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-[#1c1815] px-3.5 py-2 text-xs font-medium text-[#fbf9f5] transition-[background-color,transform] duration-150 ease-out hover:bg-[#9e4b2b] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b]"
              >
                {proc.name[locale]} &rarr;
              </Link>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
