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
        ? "Pohon Varietas & Filogeni Kopi (Arabika, Robusta, Eugenioides, Racemosa) — Mind the Terroir"
        : "Coffee Variety & Phylogeny Tree (Arabica, Robusta, Eugenioides, Racemosa) — Mind the Terroir",
    description:
      locale === "id"
        ? "Pohon filogenetik interaktif dan perbandingan morfologi 3D Coffea arabica, C. canephora (Robusta), C. eugenioides, dan C. racemosa—termasuk seleksi JARC, kontroversi SL09, Pink Bourbon, Chiroso & Sidra berbasis 14 jurnal peer-reviewed dan riset DNA Christopher Feran."
        : "Interactive phylogenetic tree and proportional 3D morphology comparison of Coffea arabica, C. canephora (Robusta), C. eugenioides, and C. racemosa—including JARC selections, SL09 controversy, Pink Bourbon, Chiroso & Sidra backed by 14 peer-reviewed journals and Christopher Feran DNA monographs.",
  };
}

export default async function VarietiesPage({ params }: VarietiesPageProps) {
  const { locale: rawLocale } = await params;
  const locale: Locale = rawLocale === "id" ? "id" : "en";
  return <VarietiesAtlasView locale={locale} />;
}
