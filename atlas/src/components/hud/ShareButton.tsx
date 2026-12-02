"use client";

import { Suspense, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/domain/types";
import { buildDeepLinkPath } from "@/domain/deepLink";
import { useStageStore } from "@/store/stageStore";

interface ShareButtonProps {
  locale: Locale;
}

function ShareButtonInner({ locale }: ShareButtonProps) {
  const pathname = usePathname() || `/${locale}`;
  const searchParams = useSearchParams();
  const depthMode = useStageStore((s) => s.depthMode);
  const stageIndex = useStageStore((s) => s.stageIndex);
  const [copied, setCopied] = useState(false);

  const handleShare = async () => {
    const routePath = pathname.replace(/^\/(?:en|id)(?=\/|$)/, "");
    const isProcessRoute = routePath.startsWith("/process/");

    const deepPath = buildDeepLinkPath(locale, routePath, {
      mode: depthMode,
      stage: isProcessRoute ? stageIndex : undefined,
      fromTerroir: searchParams.get("fromTerroir") ?? undefined,
      a: searchParams.get("a") ?? undefined,
      b: searchParams.get("b") ?? undefined,
    });

    const fullUrl =
      typeof window !== "undefined"
        ? `${window.location.origin}${deepPath}`
        : deepPath;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(fullUrl);
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <button
      type="button"
      onClick={handleShare}
      data-testid="share-button"
      aria-live="polite"
      aria-label={
        locale === "id" ? "Salin tautan deep-link" : "Copy deep-link URL"
      }
      className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors sm:px-3 ${
        copied
          ? "border-[#2c5b46] bg-[#2c5b46] text-[#fbf9f5]"
          : "border-[#c5b8a4] bg-[#fbf9f5] text-[#1c1815] hover:bg-[#ede6da]"
      }`}
    >
      <span aria-hidden="true">{copied ? "✓" : "↗"}</span>
      <span className={copied ? "inline" : "hidden sm:inline"}>
        {copied
          ? locale === "id"
            ? "Tersalin!"
            : "Copied!"
          : locale === "id"
            ? "Bagikan"
            : "Share"}
      </span>
    </button>
  );
}

export function ShareButton({ locale }: ShareButtonProps) {
  return (
    <Suspense
      fallback={
        <span className="inline-flex min-h-9 items-center rounded-full border border-[#c5b8a4] bg-[#fbf9f5] px-2.5 text-xs text-[#766a5e] sm:px-3">
          {locale === "id" ? "Bagikan" : "Share"}
        </span>
      }
    >
      <ShareButtonInner locale={locale} />
    </Suspense>
  );
}
