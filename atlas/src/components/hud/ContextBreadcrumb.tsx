"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { getTerroirById } from "@/data/catalog";
import type { Locale } from "@/domain/types";

interface ContextBreadcrumbProps {
  locale: Locale;
  darkSurface?: boolean;
}

export function ContextBreadcrumb({
  locale,
  darkSurface = false,
}: ContextBreadcrumbProps) {
  const searchParams = useSearchParams();
  const fromTerroirId = searchParams.get("fromTerroir");
  if (!fromTerroirId) return null;

  const terroir = getTerroirById(fromTerroirId);
  if (!terroir) return null;

  return (
    <div className="mb-3">
      <Link
        href={`/${locale}/terroir/${terroir.id}`}
        data-testid="context-terroir-breadcrumb"
        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-[11px] transition-colors ${
          darkSurface
            ? "border-white/20 bg-white/10 text-[#e4f1ea] hover:bg-white/20"
            : "border-[#bdd6c9] bg-[#e1eee7]/80 text-[#2c5b46] hover:bg-[#d1e5db]"
        }`}
      >
        &larr;{" "}
        {locale === "id" ? "Dari Terroir:" : "From Terroir:"}{" "}
        <strong>{terroir.regionName[locale]}</strong>
      </Link>
    </div>
  );
}
