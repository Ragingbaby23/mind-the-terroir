"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { Locale } from "@/domain/types";
import { switchLocalePreservingQuery } from "@/domain/deepLink";
import { useStageStore } from "@/store/stageStore";
import { ShareButton } from "@/components/hud/ShareButton";

interface TopNavProps {
  locale: Locale;
}

function LocaleSwitcherInner({ locale }: { locale: Locale }) {
  const pathname = usePathname() || `/${locale}`;
  const searchParams = useSearchParams();
  const otherLocale: Locale = locale === "en" ? "id" : "en";
  const switchedHref = switchLocalePreservingQuery(
    pathname,
    searchParams.toString(),
    otherLocale,
  );

  return (
    <Link
      href={switchedHref}
      data-testid="locale-switch"
      className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-[#c5b8a4] bg-[#fbf9f5] px-2.5 font-mono text-xs font-medium text-[#1c1815] transition-colors hover:bg-[#ede6da] sm:px-3"
    >
      {locale.toUpperCase()} &rarr; {otherLocale.toUpperCase()}
    </Link>
  );
}

export function TopNav({ locale }: TopNavProps) {
  const depthMode = useStageStore((s) => s.depthMode);
  const toggleDepthMode = useStageStore((s) => s.toggleDepthMode);
  const renderTier = useStageStore((s) => s.renderTier);
  const setRenderTier = useStageStore((s) => s.setRenderTier);

  const otherLocale: Locale = locale === "en" ? "id" : "en";
  const isLite = renderTier === "lite-2d";

  const handleToggleRenderTier = () => {
    setRenderTier(isLite ? "3d-high" : "lite-2d");
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-30 border-b border-[#d9cfc0]/80 bg-[#f5f0e6]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:gap-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-4 lg:gap-6">
          <Link
            href={`/${locale}`}
            className="shrink-0 font-serif text-lg tracking-tight text-[#1c1815] sm:text-xl"
          >
            Mind the <em className="italic text-[#9e4b2b]">Terroir</em>
          </Link>
          <nav className="hidden items-center gap-4 text-sm text-[#5a5046] md:flex lg:gap-5">
            <Link
              href={`/${locale}/terroir`}
              className="transition-colors hover:text-[#1c1815]"
            >
              {locale === "id" ? "Terroir Globe 3D" : "3D Terroir Globe"}
            </Link>
            <Link
              href={`/${locale}/process/fully-washed`}
              className="transition-colors hover:text-[#1c1815]"
            >
              {locale === "id" ? "Proses 3D" : "3D Processes"}
            </Link>
            <Link
              href={`/${locale}/varieties`}
              data-testid="nav-varieties"
              className="transition-colors hover:text-[#1c1815]"
            >
              {locale === "id" ? "Pohon Varietas" : "Variety Tree"}
            </Link>
            <Link
              href={`/${locale}/compare`}
              data-testid="nav-compare-processes"
              className="font-medium text-[#9e4b2b] transition-colors hover:text-[#1c1815]"
            >
              {locale === "id" ? "Bandingkan Proses" : "Compare Processes"}
            </Link>
            <Link
              href={`/${locale}/about`}
              data-testid="nav-about"
              className="transition-colors hover:text-[#1c1815]"
            >
              {locale === "id" ? "Tentang" : "About"}
            </Link>
          </nav>
        </div>

        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={toggleDepthMode}
            data-testid="depth-mode-toggle"
            aria-pressed={depthMode === "lab"}
            className={`inline-flex min-h-9 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold tracking-wide transition-colors sm:px-3.5 ${
              depthMode === "lab"
                ? "border-[#2c5b46] bg-[#2c5b46] text-[#fbf9f5]"
                : "border-[#c5b8a4] bg-[#fbf9f5] text-[#1c1815] hover:bg-[#ede6da]"
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                depthMode === "lab" ? "bg-[#9fd9be]" : "bg-[#9e4b2b]"
              }`}
            />
            <span className="hidden sm:inline">
              {depthMode === "lab"
                ? locale === "id"
                  ? "Lab Mode: AKTIF"
                  : "Lab Mode: ON"
                : "Explorer Mode"}
            </span>
            <span className="sm:hidden">
              {depthMode === "lab" ? "Lab" : "Exp"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleToggleRenderTier}
            data-testid="render-tier-toggle"
            aria-pressed={isLite}
            aria-label={
              isLite
                ? locale === "id"
                  ? "Beralih ke tampilan 3D"
                  : "Switch to 3D view"
                : locale === "id"
                  ? "Beralih ke Mode Lite 2D"
                  : "Switch to Lite 2D mode"
            }
            className={`inline-flex min-h-9 items-center rounded-full border px-2.5 font-mono text-xs font-medium transition-colors sm:px-3 ${
              isLite
                ? "border-[#9e4b2b] bg-[#9e4b2b] text-[#fbf9f5]"
                : "border-[#c5b8a4] bg-[#fbf9f5] text-[#1c1815] hover:bg-[#ede6da]"
            }`}
          >
            {isLite ? "Lite" : "3D"}
          </button>

          <ShareButton locale={locale} />

          <Suspense
            fallback={
              <Link
                href={`/${otherLocale}`}
                data-testid="locale-switch"
                className="inline-flex min-h-9 shrink-0 items-center rounded-full border border-[#c5b8a4] bg-[#fbf9f5] px-2.5 font-mono text-xs font-medium text-[#1c1815] transition-colors hover:bg-[#ede6da] sm:px-3"
              >
                {locale.toUpperCase()} &rarr; {otherLocale.toUpperCase()}
              </Link>
            }
          >
            <LocaleSwitcherInner locale={locale} />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
