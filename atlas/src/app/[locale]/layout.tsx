import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { Locale } from "@/domain/types";
import { PersistentStageCanvas } from "@/scene/PersistentStageCanvas";
import { TopNav } from "@/components/hud/TopNav";

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const isId = locale === "id";

  return {
    title: isId
      ? "Mind the Terroir — Atlas 3D Proses & Terroir Kopi Global"
      : "Mind the Terroir — Global Coffee Process & Terroir 3D Atlas",
    description: isId
      ? "Atlas 3D interaktif fermentasi kopi dan terroir global berbasis 10 tahun riset fermentasi, dengan Explorer & Lab Mode dwibahasa."
      : "Interactive 3D coffee fermentation & global terroir atlas built on 10 years of fermentation research, featuring bilingual Explorer & Lab Mode.",
    alternates: {
      languages: {
        en: "en",
        id: "id",
      },
    },
  };
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "en" && locale !== "id") {
    notFound();
  }
  const typedLocale = locale as Locale;

  return (
    <>
      <PersistentStageCanvas />
      <TopNav locale={typedLocale} />
      <main className="relative z-10">{children}</main>
    </>
  );
}
