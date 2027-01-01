"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import type { Locale } from "@/domain/types";
import { PROCESSES } from "@/data/catalog";
import { groupProcessesByFamily } from "@/components/process/processFamilies";

interface ProcessCatalogDrawerProps {
  currentProcessId: string;
  locale: Locale;
  darkSurface?: boolean;
}

export function ProcessCatalogDrawer({
  currentProcessId,
  locale,
  darkSurface = false,
}: ProcessCatalogDrawerProps) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  const grouped = groupProcessesByFamily(PROCESSES);
  const currentProcess = PROCESSES.find((p) => p.id === currentProcessId);

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => setOpen(true)}
          data-testid="process-catalog-toggle"
          aria-expanded={open}
          aria-controls="process-catalog-drawer"
          className={`inline-flex min-h-10 items-center gap-2 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
            darkSurface
              ? "border-white/20 bg-white/10 text-[#f4f2f8] hover:bg-white/20"
              : "border-[#c5b8a4] bg-[#f5f0e6] text-[#1c1815] hover:bg-[#e8dfd0]"
          }`}
        >
          <span aria-hidden="true">&#9776;</span>
          <span>
            {locale === "id"
              ? `Katalog Proses (${PROCESSES.length})`
              : `Process Catalog (${PROCESSES.length})`}
          </span>
        </button>

        {currentProcess && (
          <span
            className={`truncate font-mono text-[11px] ${
              darkSurface ? "text-white/65" : "text-[#766a5e]"
            }`}
          >
            {currentProcess.name[locale]}
          </span>
        )}
      </div>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-50 flex justify-start bg-[#1c1815]/45 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            role="presentation"
          >
            <div
              id="process-catalog-drawer"
              role="dialog"
              aria-modal="true"
              aria-label={
                locale === "id"
                  ? `Katalog ${PROCESSES.length} Proses Kopi`
                  : `${PROCESSES.length} Coffee Processes Catalog`
              }
            data-testid="process-catalog-drawer"
            className="flex h-full w-full max-w-md flex-col border-r border-[#d9cfc0] bg-[#fbf9f5] text-[#1c1815] shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#ddd4c6] px-5 py-4">
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#9e4b2b]">
                  {locale === "id"
                    ? `${PROCESSES.length} Proses • 5 Kategori`
                    : `${PROCESSES.length} Processes • 5 Families`}
                </p>
                <h2 className="mt-0.5 font-serif text-xl font-medium text-[#1c1815]">
                  {locale === "id" ? "Katalog Proses Kopi" : "Coffee Process Catalog"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={locale === "id" ? "Tutup katalog" : "Close catalog"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#d9cfc0] bg-[#f5f0e6] text-base font-medium text-[#1c1815] transition-[background-color,transform] duration-150 ease-out hover:bg-[#e8dfd0] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b]"
              >
                <span aria-hidden="true">&times;</span>
              </button>
            </div>

            <div className="atlas-scroll flex-1 space-y-5 overflow-y-auto px-5 py-4">
              {grouped.map(({ family, items }) => (
                <section key={family.id}>
                  <div className="mb-2 flex items-center justify-between border-b border-[#e8dfd0] pb-1.5">
                    <h3 className="font-mono text-[11px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                      {family.label[locale]}
                    </h3>
                    <span className="font-mono text-[10px] tabular-nums text-[#766a5e]">
                      {items.length}
                    </span>
                  </div>
                  <div className="space-y-1.5">
                    {items.map((item) => {
                      const isActive = item.id === currentProcessId;
                      return (
                        <Link
                          key={item.id}
                          href={`/${locale}/process/${item.id}`}
                          onClick={() => setOpen(false)}
                          className={`block rounded-xl border px-3.5 py-2.5 transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9e4b2b] ${
                            isActive
                              ? "border-[#9e4b2b] bg-[#9e4b2b] text-[#fbf9f5] shadow-[0_2px_8px_-2px_rgba(158,75,43,0.4)]"
                              : "border-[#e6ddd0] bg-[#f5f0e6]/70 text-[#1c1815] hover:border-[#c5b8a4] hover:bg-[#ede6da]"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold leading-snug">
                              {item.name[locale]}
                            </span>
                            {item.tier === "hero-3d" && (
                              <span
                                className={`shrink-0 rounded-full px-2 py-0.5 font-mono text-[9px] uppercase tracking-wider ${
                                  isActive
                                    ? "bg-white/20 text-white"
                                    : "bg-[#2c5b46]/12 text-[#2c5b46]"
                                }`}
                              >
                                Hero 3D
                              </span>
                            )}
                          </div>
                          <p
                            className={`mt-1 line-clamp-2 text-xs leading-relaxed ${
                              isActive ? "text-white/85" : "text-[#5a5046]"
                            }`}
                          >
                            {item.tagline[locale]}
                          </p>
                        </Link>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
