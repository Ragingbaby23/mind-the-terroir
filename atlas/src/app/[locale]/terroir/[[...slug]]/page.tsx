import { notFound } from "next/navigation";
import { getTerroirById, TERROIRS } from "@/data/catalog";
import type { Locale } from "@/domain/types";
import { TerroirGlobeView } from "@/components/terroir/TerroirGlobeView";

export function generateStaticParams() {
  const locales: Locale[] = ["en", "id"];
  const params: Array<{ locale: Locale; slug?: string[] }> = [];
  for (const locale of locales) {
    params.push({ locale, slug: [] });
    for (const t of TERROIRS) {
      params.push({ locale, slug: [t.id] });
    }
  }
  return params;
}

export default async function TerroirGlobePage({
  params,
}: {
  params: Promise<{ locale: string; slug?: string[] }>;
}) {
  const { locale, slug } = await params;
  const terroirSlug = slug?.[0] ?? null;

  if (terroirSlug && !getTerroirById(terroirSlug)) {
    notFound();
  }

  return (
    <TerroirGlobeView
      locale={locale as Locale}
      initialTerroirId={terroirSlug}
    />
  );
}
