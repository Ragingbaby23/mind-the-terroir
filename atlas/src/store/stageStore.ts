import { create } from "zustand";
import type {
  ActiveScene,
  CoffeeSpeciesId,
  DepthMode,
  MacroRegion,
  RenderTier,
} from "@/domain/types";

export interface StageState {
  scene: ActiveScene;
  processId: string;
  stageProgress: number; // 0..1 continuous
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5;
  isPlayingProcess: boolean;
  terroirId: string | null;
  previousTerroirId: string | null;
  regionFilter: MacroRegion | "all";
  globeAutoRotate: boolean;
  globeShowArcs: boolean;
  globeShowClouds: boolean;
  selectedSpeciesId: CoffeeSpeciesId;
  selectedVarietyNodeId: string;
  varietiesViewMode: "focus" | "compare-all";
  depthMode: DepthMode;
  reducedMotion: boolean;
  renderTier: RenderTier;
  setScene: (scene: ActiveScene) => void;
  setProcessId: (processId: string) => void;
  setStageProgress: (progress: number) => void;
  jumpToStage: (stageIndex: 0 | 1 | 2 | 3 | 4 | 5) => void;
  setIsPlayingProcess: (playing: boolean) => void;
  toggleProcessPlayback: () => void;
  setTerroirId: (terroirId: string | null) => void;
  setRegionFilter: (region: MacroRegion | "all") => void;
  setGlobeAutoRotate: (autoRotate: boolean) => void;
  setGlobeShowArcs: (showArcs: boolean) => void;
  setGlobeShowClouds: (showClouds: boolean) => void;
  setSelectedSpeciesId: (speciesId: CoffeeSpeciesId) => void;
  setSelectedVarietyNodeId: (nodeId: string, speciesId?: CoffeeSpeciesId) => void;
  setVarietiesViewMode: (mode: "focus" | "compare-all") => void;
  setDepthMode: (mode: DepthMode) => void;
  toggleDepthMode: () => void;
  setReducedMotion: (reduced: boolean) => void;
  setRenderTier: (tier: RenderTier) => void;
}

function clamp01(value: number): number {
  if (Number.isNaN(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function progressToStageIndex(progress: number): 0 | 1 | 2 | 3 | 4 | 5 {
  const scaled = Math.round(clamp01(progress) * 5);
  return Math.max(0, Math.min(5, scaled)) as 0 | 1 | 2 | 3 | 4 | 5;
}

export const useStageStore = create<StageState>((set) => ({
  scene: "hero",
  processId: "fully-washed",
  stageProgress: 0,
  stageIndex: 0,
  isPlayingProcess: false,
  terroirId: null,
  previousTerroirId: null,
  regionFilter: "all",
  globeAutoRotate: true,
  globeShowArcs: true,
  globeShowClouds: true,
  selectedSpeciesId: "coffea-arabica",
  selectedVarietyNodeId: "sp-arabica",
  varietiesViewMode: "compare-all",
  depthMode: "explorer",
  reducedMotion: false,
  renderTier: "3d-high",

  setScene: (scene) => set({ scene, isPlayingProcess: false }),
  setProcessId: (processId) => set({ processId, isPlayingProcess: false }),
  setStageProgress: (progress) => {
    const clamped = clamp01(progress);
    set({
      stageProgress: clamped,
      stageIndex: progressToStageIndex(clamped),
    });
  },
  jumpToStage: (stageIndex) =>
    set({
      stageIndex,
      stageProgress: stageIndex / 5,
      isPlayingProcess: false,
    }),
  setIsPlayingProcess: (isPlayingProcess) => set({ isPlayingProcess }),
  toggleProcessPlayback: () =>
    set((state) => {
      if (state.reducedMotion) return { isPlayingProcess: false };
      if (!state.isPlayingProcess && state.stageProgress >= 0.995) {
        return { isPlayingProcess: true, stageProgress: 0, stageIndex: 0 };
      }
      return { isPlayingProcess: !state.isPlayingProcess };
    }),
  setTerroirId: (terroirId) =>
    set((state) => ({
      previousTerroirId:
        terroirId && state.terroirId && terroirId !== state.terroirId
          ? state.terroirId
          : state.previousTerroirId,
      terroirId,
    })),
  setRegionFilter: (regionFilter) => set({ regionFilter }),
  setGlobeAutoRotate: (globeAutoRotate) => set({ globeAutoRotate }),
  setGlobeShowArcs: (globeShowArcs) => set({ globeShowArcs }),
  setGlobeShowClouds: (globeShowClouds) => set({ globeShowClouds }),
  setSelectedSpeciesId: (selectedSpeciesId) => set({ selectedSpeciesId }),
  setSelectedVarietyNodeId: (selectedVarietyNodeId, speciesId) =>
    set((state) => ({
      selectedVarietyNodeId,
      selectedSpeciesId: speciesId ?? state.selectedSpeciesId,
    })),
  setVarietiesViewMode: (varietiesViewMode) => set({ varietiesViewMode }),
  // Deliberately preserves stageProgress & stageIndex (US-3 invariant)
  setDepthMode: (depthMode) => set({ depthMode }),
  toggleDepthMode: () =>
    set((state) => ({
      depthMode: state.depthMode === "explorer" ? "lab" : "explorer",
    })),
  setReducedMotion: (reducedMotion) =>
    set((state) => ({
      reducedMotion,
      isPlayingProcess: reducedMotion ? false : state.isPlayingProcess,
    })),
  setRenderTier: (renderTier) => set({ renderTier }),
}));
