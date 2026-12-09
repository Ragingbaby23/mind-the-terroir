import type { Metadata } from "next";
import type { Locale } from "@/domain/types";
import { VarietiesAtlasView } from "@/components/varieties/VarietiesAtlasView";

interface VarietiesPageProps {
  params: Promise<{ locale: string }>;
}

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export async function generateMetadata({
  params,
}: VarietiesPageProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "id" ? "id" : "en";

  return {
    title:
      locale === "id"
        ? "Pohon Varietas & Filogeni Kopi (Arabika, Robusta, Liberika, Ekselsa, Eugenioides, Racemosa) — Mind the Terroir"
        : "Coffee Variety & Phylogeny Tree (Arabica, Robusta, Liberica, Excelsa, Eugenioides, Racemosa) — Mind the Terroir",
    description:
      locale === "id"
        ? "Pohon filogenetik interaktif dan perbandingan morfologi 3D 6 spesies Coffea: arabica, canephora (Robusta), liberica, dewevrei (Ekselsa), eugenioides, dan racemosa—termasuk Sigarar Utang, Ateng Super (Gayo 3), Arusha, JARC, Libtukom Jambi, Kisansa, S.795 Jember, Coffea × libex, serta kontroversi SL09, Pink Bourbon, Chiroso & Sidra berbasis 24 jurnal peer-reviewed dan riset DNA Christopher Feran."
        : "Interactive phylogenetic tree and proportional 3D morphology comparison of 6 Coffea species: arabica, canephora (Robusta), liberica, dewevrei (Excelsa), eugenioides, and racemosa—including Sigarar Utang, Ateng Super (Gayo 3), Arusha, JARC selections, Libtukom Jambi, Kisansa, S.795 Jember, Coffea × libex, and SL09, Pink Bourbon, Chiroso & Sidra backed by 24 peer-reviewed journals and Christopher Feran DNA monographs.",
  };
}

export default async function VarietiesPage({ params }: VarietiesPageProps) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "id" ? "id" : "en";
  return <VarietiesAtlasView locale={locale} />;
}
