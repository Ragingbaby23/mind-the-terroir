import { notFound } from "next/navigation";
import { getProcessById, PROCESSES } from "@/data/catalog";
import type { Locale } from "@/domain/types";
import { ProcessExplorerView } from "@/components/process/ProcessExplorerView";

export function generateStaticParams() {
  const locales: Locale[] = ["en", "id"];
  return locales.flatMap((locale) =>
    PROCESSES.map((p) => ({ locale, id: p.id })),
  );
}

export default async function ProcessDetailPage({
  params,
}: {
  params: Promise<{ locale: string; id: string }>;
}) {
  const { locale, id } = await params;
  const process = getProcessById(id);
  if (!process) {
    notFound();
  }
  return <ProcessExplorerView process={process} locale={locale as Locale} />;
}
