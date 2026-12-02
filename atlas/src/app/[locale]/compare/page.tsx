import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Locale } from "@/domain/types";
import { CompareView } from "@/components/compare/CompareView";

export function generateStaticParams() {
  return [{ locale: "en" }, { locale: "id" }];
}

export default async function ComparePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (locale !== "en" && locale !== "id") {
    notFound();
  }

  return (
    <Suspense fallback={null}>
      <CompareView locale={locale as Locale} />
    </Suspense>
  );
}
