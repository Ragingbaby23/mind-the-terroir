"use client";

import { Suspense, useEffect } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import Lenis from "lenis";
import type { CoffeeProcess, Locale } from "@/domain/types";
import { parseDeepLinkParams } from "@/domain/deepLink";
import { interpolateProcessStage } from "@/domain/stageInterpolation";
import { useStageStore } from "@/store/stageStore";
import { ContextBreadcrumb } from "@/components/hud/ContextBreadcrumb";
import { SensoryRadar } from "@/components/hud/SensoryRadar";
import { StageScrubber } from "@/components/hud/StageScrubber";
import { LiteProcessView } from "@/components/lite/LiteProcessView";
import { LabModePanel } from "@/components/process/LabModePanel";
import { ProcessCatalogDrawer } from "@/components/process/ProcessCatalogDrawer";

interface ProcessExplorerViewProps {
  process: CoffeeProcess;
  locale: Locale;
}

function ProcessDeepLinkHydrator() {
  const searchParams = useSearchParams();
  const setDepthMode = useStageStore((s) => s.setDepthMode);
  const jumpToStage = useStageStore((s) => s.jumpToStage);

  useEffect(() => {
    const parsed = parseDeepLinkParams(searchParams);
    if (parsed.mode) {
      setDepthMode(parsed.mode);
    }
    if (parsed.stage !== undefined) {
      jumpToStage(parsed.stage);
    }
  }, [jumpToStage, searchParams, setDepthMode]);

  return null;
}

export function ProcessExplorerView({
  process,
  locale,
}: ProcessExplorerViewProps) {
  const stageProgress = useStageStore((s) => s.stageProgress);
  const stageIndex = useStageStore((s) => s.stageIndex);
  const isPlayingProcess = useStageStore((s) => s.isPlayingProcess);
  const depthMode = useStageStore((s) => s.depthMode);
  const renderTier = useStageStore((s) => s.renderTier);
  const reducedMotion = useStageStore((s) => s.reducedMotion);
  const setScene = useStageStore((s) => s.setScene);
  const setProcessId = useStageStore((s) => s.setProcessId);
  const setStageProgress = useStageStore((s) => s.setStageProgress);
  const setIsPlayingProcess = useStageStore((s) => s.setIsPlayingProcess);
  const toggleProcessPlayback = useStageStore((s) => s.toggleProcessPlayback);
  const jumpToStage = useStageStore((s) => s.jumpToStage);

  useEffect(() => {
    setScene("process");
    setProcessId(process.id);
  }, [process.id, setProcessId, setScene]);

  // Smooth interruptible auto-playback loop through all 6 stages (~24s full cycle)
  useEffect(() => {
    if (!isPlayingProcess || reducedMotion) return;
    let rafId = 0;
    let lastTime = performance.now();
    const PLAY_DURATION_MS = 24000;

    const tick = (now: number) => {
      const dt = Math.min(now - lastTime, 64);
      lastTime = now;
      const current = useStageStore.getState().stageProgress;
      const next = current + dt / PLAY_DURATION_MS;
      if (next >= 1) {
        setStageProgress(1);
        setIsPlayingProcess(false);
        return;
      }
      setStageProgress(next);
      rafId = requestAnimationFrame(tick);
    };

    const stopOnUserWheel = () => setIsPlayingProcess(false);
    window.addEventListener("wheel", stopOnUserWheel, { passive: true });
    window.addEventListener("touchstart", stopOnUserWheel, { passive: true });
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("wheel", stopOnUserWheel);
      window.removeEventListener("touchstart", stopOnUserWheel);
    };
  }, [isPlayingProcess, reducedMotion, setIsPlayingProcess, setStageProgress]);

  // Connect Lenis inertial scroll to continuous stageProgress (0..1)
  useEffect(() => {
    if (reducedMotion) return;
    const lenis = new Lenis({
      duration: 1.1,
      smoothWheel: true,
    });

    const onScroll = () => {
      if (useStageStore.getState().isPlayingProcess) return;
      const maxScroll =
        document.documentElement.scrollHeight - window.innerHeight;
      if (maxScroll > 0) {
        setStageProgress(window.scrollY / maxScroll);
      }
    };

    lenis.on("scroll", onScroll);
    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, [reducedMotion, setStageProgress]);

  const interp = interpolateProcessStage(process, stageProgress);
  const activeStage = process.stages[interp.stageIndex];
  const darkSurface = interp.darkRoomFactor > 0.65;

  const handleScrub = (val: number) => {
    setIsPlayingProcess(false);
    setStageProgress(val);
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 0) {
      window.scrollTo({ top: val * maxScroll, behavior: "auto" });
    }
  };

  const handleStageJump = (idx: 0 | 1 | 2 | 3 | 4 | 5) => {
    setIsPlayingProcess(false);
    jumpToStage(idx);
    const maxScroll =
      document.documentElement.scrollHeight - window.innerHeight;
    if (maxScroll > 0) {
      window.scrollTo({
        top: (idx / 5) * maxScroll,
        behavior: reducedMotion ? "auto" : "smooth",
      });
    }
  };

  const panelClass = darkSurface
    ? "border-white/15 bg-[#1a1926]/86 text-[#f4f2f8] shadow-[0_16px_40px_-14px_rgba(0,0,0,0.5)] ring-1 ring-inset ring-white/8"
    : "border-[#d9cfc0] bg-[#fbf9f5]/90 text-[#1c1815] shadow-[0_12px_32px_-12px_rgba(28,24,21,0.12),0_2px_6px_-2px_rgba(28,24,21,0.06)] ring-1 ring-inset ring-white/55";

  return (
    <div className="relative z-10 min-h-[320vh] pointer-events-none">
      <Suspense fallback={null}>
        <ProcessDeepLinkHydrator />
      </Suspense>
      {/* Sticky HUD Overlay */}
      <div className="sticky top-16 flex min-h-[calc(100vh-4rem)] flex-col justify-between px-4 py-6 sm:px-6">
        <div className="mx-auto flex w-full max-w-7xl flex-col justify-between gap-4 lg:flex-row lg:items-start">
          {/* Left Process Info & Stage Card */}
          <section
            className={`atlas-scroll pointer-events-auto max-h-[calc(100vh-11rem)] w-full max-w-md overflow-y-auto rounded-2xl border p-5 backdrop-blur-md transition-[background-color,border-color,color,box-shadow] duration-200 ease-out ${panelClass}`}
          >
            <Suspense fallback={null}>
              <ContextBreadcrumb locale={locale} darkSurface={darkSurface} />
            </Suspense>

            <ProcessCatalogDrawer
              currentProcessId={process.id}
              locale={locale}
              darkSurface={darkSurface}
            />

            <p
              className={`font-mono text-[11px] uppercase tracking-widest ${
                darkSurface ? "text-[#e59270]" : "text-[#9e4b2b]"
              }`}
            >
              {activeStage.key} &middot; {interp.lightEnv}
            </p>
            <h1 className="mt-1 font-serif text-2xl font-medium leading-tight sm:text-3xl">
              {activeStage.title[locale]}
            </h1>
            <p
              className={`mt-2 text-sm leading-relaxed ${
                darkSurface ? "text-white/80" : "text-[#5a5046]"
              }`}
            >
              {activeStage.explorerSummary[locale]}
            </p>

            <div className="mt-3.5">
              <Link
                href={`/${locale}/compare?a=${process.id}&b=${
                  process.id === "infused-coffee" ? "co-fermentation" : "infused-coffee"
                }`}
                data-testid="compare-this-process"
                className={`inline-flex min-h-10 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition-[background-color,border-color,color,transform] duration-150 ease-out active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9e4b2b] ${
                  darkSurface
                    ? "border-white/20 bg-white/10 text-[#f4f2f8] hover:bg-white/20"
                    : "border-[#c5b8a4] bg-[#f5f0e6] text-[#9e4b2b] hover:bg-[#ede6da]"
                }`}
              >
                <span>
                  {locale === "id"
                    ? "Bandingkan proses ini"
                    : "Compare this process"}
                </span>
                <span aria-hidden="true">&rarr;</span>
              </Link>
            </div>

            {depthMode === "lab" && (
              <LabModePanel
                process={process}
                activeStage={activeStage}
                locale={locale}
                darkSurface={darkSurface}
              />
            )}
          </section>

          {/* Center Lite-2D Anatomical Stage Diagram */}
          {renderTier === "lite-2d" && (
            <div className="flex flex-1 items-center justify-center lg:self-center">
              <LiteProcessView
                process={process}
                locale={locale}
                stageProgress={stageProgress}
              />
            </div>
          )}

          {/* Right Sensory Radar */}
          <aside
            className={`pointer-events-auto hidden w-64 flex-col items-center rounded-2xl border p-4 backdrop-blur-md transition-colors lg:flex ${panelClass}`}
          >
            <div className="mb-1 font-mono text-[10px] uppercase tracking-widest opacity-75">
              {locale === "id" ? "Profil Sensori Live" : "Live Sensory Profile"}
            </div>
            <SensoryRadar
              sensory={interp.sensory}
              locale={locale}
              darkSurface={darkSurface}
            />
          </aside>
        </div>

        {/* Bottom Scrubber */}
        <div className="pointer-events-auto mx-auto w-full max-w-xl">
          <StageScrubber
            process={process}
            locale={locale}
            progress={stageProgress}
            stageIndex={stageIndex}
            moisturePct={interp.moisturePct}
            darkSurface={darkSurface}
            isPlaying={isPlayingProcess}
            reducedMotion={reducedMotion}
            onTogglePlay={toggleProcessPlayback}
            onProgressChange={handleScrub}
            onStageSelect={handleStageJump}
          />
        </div>
      </div>
    </div>
  );
}
