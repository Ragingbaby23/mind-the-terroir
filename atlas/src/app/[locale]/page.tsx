import type { Locale } from "@/domain/types";
import { HeroOverlay } from "@/components/hero/HeroOverlay";

export default async function LocaleHomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  return <HeroOverlay locale={locale as Locale} />;
}
