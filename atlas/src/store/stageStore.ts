import { create } from "zustand";
import type {
  ActiveScene,
  DepthMode,
  MacroRegion,
  RenderTier,
} from "@/domain/types";

export interface StageState {
  scene: ActiveScene;
  processId: string;
  stageProgress: number; // 0..1 continuous
  stageIndex: 0 | 1 | 2 | 3 | 4 | 5;
  terroirId: string | null;
  regionFilter: MacroRegion | "all";
  depthMode: DepthMode;
  reducedMotion: boolean;
  renderTier: RenderTier;
  setScene: (scene: ActiveScene) => void;
  setProcessId: (processId: string) => void;
  setStageProgress: (progress: number) => void;
  jumpToStage: (stageIndex: 0 | 1 | 2 | 3 | 4 | 5) => void;
  setTerroirId: (terroirId: string | null) => void;
  setRegionFilter: (region: MacroRegion | "all") => void;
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
  terroirId: null,
  regionFilter: "all",
  depthMode: "explorer",
  reducedMotion: false,
  renderTier: "3d-high",

  setScene: (scene) => set({ scene }),
  setProcessId: (processId) => set({ processId }),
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
    }),
  setTerroirId: (terroirId) => set({ terroirId }),
  setRegionFilter: (regionFilter) => set({ regionFilter }),
  // Deliberately preserves stageProgress & stageIndex (US-3 invariant)
  setDepthMode: (depthMode) => set({ depthMode }),
  toggleDepthMode: () =>
    set((state) => ({
      depthMode: state.depthMode === "explorer" ? "lab" : "explorer",
    })),
  setReducedMotion: (reducedMotion) => set({ reducedMotion }),
  setRenderTier: (renderTier) => set({ renderTier }),
}));
