"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { getGlossaryEntry } from "@/data/glossary";
import type { GlossaryCategory, Locale } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";

interface GlossaryTermProps {
  id: string;
  locale: Locale;
  children?: ReactNode;
  darkSurface?: boolean;
}

const CATEGORY_LABELS: Record<GlossaryCategory, { en: string; id: string }> = {
  biochemistry: { en: "Biochemistry", id: "Biokimia" },
  process: { en: "Process", id: "Proses" },
  terroir: { en: "Terroir", id: "Terroir" },
};

export function GlossaryTerm({
  id,
  locale,
  children,
  darkSurface = false,
}: GlossaryTermProps) {
  const entry = getGlossaryEntry(id);
  const depthMode = useStageStore((s) => s.depthMode);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLSpanElement>(null);
  const popoverId = useId();

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  if (!entry) {
    return <span>{children ?? id}</span>;
  }

  return (
    <span ref={containerRef} className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-controls={popoverId}
        data-testid={`glossary-term-${id}`}
        className={`inline cursor-pointer border-b border-dotted font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#9e4b2b] ${
          darkSurface
            ? "border-[#d8d3f8]/60 text-[#f4f2f8] hover:border-[#f4f2f8]"
            : "border-[#9e4b2b]/70 text-[#9e4b2b] hover:border-[#9e4b2b] hover:text-[#7a371e]"
        }`}
      >
        {children ?? entry.term[locale]}
      </button>

      {open && (
        <span
          id={popoverId}
          role="dialog"
          aria-label={entry.term[locale]}
          data-testid={`glossary-popover-${id}`}
          className="absolute left-0 top-full z-40 mt-2 block w-72 max-w-[85vw] rounded-2xl border border-[#d9cfc0] bg-[#fbf9f5] p-3.5 text-left text-xs text-[#1c1815] shadow-lg sm:w-80"
        >
          <span className="flex items-start justify-between gap-2">
            <span>
              <span className="block font-mono text-[10px] uppercase tracking-wider text-[#9e4b2b]">
                {CATEGORY_LABELS[entry.category][locale]}
              </span>
              <span className="mt-0.5 block font-serif text-sm font-medium text-[#1c1815]">
                {entry.term[locale]}
              </span>
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label={locale === "id" ? "Tutup definisi" : "Close definition"}
              className="rounded-md px-1.5 py-0.5 font-mono text-[11px] text-[#766a5e] hover:bg-[#ede6da] hover:text-[#1c1815]"
            >
              ×
            </button>
          </span>

          <span className="mt-2 block leading-relaxed text-[#5a5046]">
            {entry.shortDef[locale]}
          </span>

          {depthMode === "lab" && (
            <span className="mt-2.5 block rounded-xl border border-[#2c5b46]/25 bg-[#e1eee7]/70 p-2.5 text-[11px] leading-relaxed text-[#1c1815]">
              <span className="mb-1 block font-mono text-[9px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                {locale === "id" ? "Catatan Lab" : "Lab Note"}
              </span>
              {entry.labNote[locale]}
            </span>
          )}
        </span>
      )}
    </span>
  );
}
