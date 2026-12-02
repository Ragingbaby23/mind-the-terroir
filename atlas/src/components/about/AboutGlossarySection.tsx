"use client";

import { useEffect, useMemo, useState } from "react";
import { GLOSSARY } from "@/data/glossary";
import type { GlossaryCategory, Locale } from "@/domain/types";
import { useStageStore } from "@/store/stageStore";
import { GlossaryTerm } from "@/components/hud/GlossaryTerm";

interface AboutGlossarySectionProps {
  locale: Locale;
}

const CATEGORIES: Array<{
  id: GlossaryCategory | "all";
  label: { en: string; id: string };
}> = [
  { id: "all", label: { en: "All Terms", id: "Semua Istilah" } },
  { id: "biochemistry", label: { en: "Biochemistry", id: "Biokimia" } },
  { id: "process", label: { en: "Process", id: "Proses" } },
  { id: "terroir", label: { en: "Terroir", id: "Terroir" } },
];

export function AboutGlossarySection({ locale }: AboutGlossarySectionProps) {
  const depthMode = useStageStore((s) => s.depthMode);
  const [category, setCategory] = useState<GlossaryCategory | "all">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    useStageStore.getState().setScene("about");
  }, []);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY.filter((entry) => {
      if (category !== "all" && entry.category !== category) {
        return false;
      }
      if (!q) return true;
      return (
        entry.term.en.toLowerCase().includes(q) ||
        entry.term.id.toLowerCase().includes(q) ||
        entry.shortDef.en.toLowerCase().includes(q) ||
        entry.shortDef.id.toLowerCase().includes(q) ||
        entry.labNote.en.toLowerCase().includes(q) ||
        entry.labNote.id.toLowerCase().includes(q)
      );
    });
  }, [category, query]);

  return (
    <section
      id="glossary"
      data-testid="about-glossary-section"
      className="rounded-3xl border border-[#d9cfc0] bg-[#fbf9f5]/94 p-6 shadow-sm backdrop-blur-md sm:p-8"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#9e4b2b]">
            {locale === "id"
              ? "Glosarium Ilmiah Interaktif"
              : "Interactive Scientific Glossary"}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-normal text-[#1c1815] sm:text-3xl">
            {locale === "id"
              ? "Kamus Fermentasi, Proses & Terroir"
              : "Fermentation, Process & Terroir Index"}
          </h2>
        </div>
        <span className="rounded-full bg-[#ede6da] px-3 py-1 font-mono text-[11px] text-[#5a5046]">
          {filtered.length} / {GLOSSARY.length}{" "}
          {locale === "id" ? "istilah" : "terms"}
        </span>
      </div>

      {/* Search & Category Controls */}
      <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                data-testid={`glossary-filter-${cat.id}`}
                className={`min-h-9 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                  active
                    ? "border-[#1c1815] bg-[#1c1815] text-[#fbf9f5]"
                    : "border-[#d9cfc0] bg-[#f5f0e6] text-[#5a5046] hover:bg-[#ede6da] hover:text-[#1c1815]"
                }`}
              >
                {cat.label[locale]}
              </button>
            );
          })}
        </div>

        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="glossary-search-input"
          placeholder={
            locale === "id"
              ? "Cari istilah, biokimia, atau proses..."
              : "Search term, biochemistry, or process..."
          }
          aria-label={
            locale === "id" ? "Cari glosarium" : "Search glossary"
          }
          className="min-h-10 w-full rounded-xl border border-[#d9cfc0] bg-[#f5f0e6]/80 px-3.5 text-xs text-[#1c1815] placeholder:text-[#766a5e] focus:border-[#9e4b2b] focus:outline-none sm:max-w-xs"
        />
      </div>

      {/* Glossary Cards */}
      {filtered.length === 0 ? (
        <p className="mt-6 rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/60 p-6 text-center text-sm text-[#766a5e]">
          {locale === "id"
            ? "Tidak ada istilah glosarium yang cocok dengan pencarian Anda."
            : "No glossary terms match your current filter."}
        </p>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-3.5 md:grid-cols-2">
          {filtered.map((entry) => (
            <article
              key={entry.id}
              data-testid={`glossary-card-${entry.id}`}
              className="rounded-2xl border border-[#e6ddd0] bg-[#f5f0e6]/65 p-4 transition-colors hover:border-[#c5b8a4]"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-serif text-lg font-medium text-[#1c1815]">
                  <GlossaryTerm id={entry.id} locale={locale} />
                </h3>
                <span className="shrink-0 rounded-full border border-[#d9cfc0] bg-[#fbf9f5] px-2 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#5a5046]">
                  {CATEGORIES.find((c) => c.id === entry.category)?.label[locale] ??
                    entry.category}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[#5a5046]">
                {entry.shortDef[locale]}
              </p>

              {depthMode === "lab" && (
                <div className="mt-3 rounded-xl border border-[#2c5b46]/25 bg-[#e1eee7]/65 p-3 text-xs leading-relaxed text-[#1c1815]">
                  <div className="mb-1 font-mono text-[10px] font-semibold uppercase tracking-widest text-[#2c5b46]">
                    {locale === "id" ? "Catatan Laboratorium" : "Lab Note"}
                  </div>
                  {entry.labNote[locale]}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
