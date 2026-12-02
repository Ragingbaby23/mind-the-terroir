# ADR-002: Persistent Single WebGL Canvas Across All Atlas Routes

> **Date:** `2026-12-02`  
> **Status:** `ACCEPTED`  
> **Owner / Author:** `Coordinator`  
> **Related Milestone / Spec:** `M1–M2 · docs/prd/SPEC-v1.md`

---

## 1. Context
PRD v1 mandates **Full-Web Continuous Animation** across Hero, 3D Terroir Globe, 3D Process Explorer, and Comparator without screen flashes or WebGL context re-initialization.

## 2. Decision
We mount a single `<PersistentStageCanvas />` inside `atlas/src/app/[locale]/layout.tsx` (`position: fixed; inset: 0; z-0`) driven by transient Zustand reads (`useStageStore.getState()`) inside `useFrame`, with `CameraDirector`, `ProcessScene`, and `GlobeScene` smoothly morphing via damped springs (`maath/easing`).

## 3. Alternatives Considered
| Option | Pros | Cons | Why Rejected / Chosen |
| :--- | :--- | :--- | :--- |
| **A: Single Persistent Canvas (Chosen)** | Zero unmount, smooth camera fly-to, 1 WebGL context | Shared scene coordination needed | **Chosen** — required by FR-1 & US-1 |
| **B: Per-page `<Canvas>`** | Simpler isolation | Context recreation flicker, hard cuts | Rejected — violates Continuous Motion |

## 4. Consequences & Invariants
- **Invariant 1:** Navigating Hero ↔ Globe ↔ Process must keep the exact same `<canvas>` DOM element.
- **Invariant 2:** High-frequency 60 FPS reads inside `useFrame` MUST use `useStageStore.getState()`, never React hooks that trigger 60 FPS re-renders.
- **Invariant 3:** Toggling `Explorer ↔ Lab Mode` must never reset `stageIndex` or `stageProgress`.
