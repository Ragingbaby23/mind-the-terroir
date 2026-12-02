# Progress Record — 2026-12-02 · Milestone 3 (T5–T6)

> **Author / Role:** `Coordinator + 4 Subagents (atlas-data-curator, atlas-3d-engineer, atlas-ui-engineer, atlas-qa-verifier)`  
> **Branch:** `feat/3d-atlas-t1-t2`  
> **Milestone / Tickets:** `M3 · T5 (22+ Processes Modular 3D & Lab Mode), T6 (Side-by-Side Process Comparator)`  
> **Status:** `DONE`

---

## 1. Objective
Establish governance templates (`PROGRESS_RECORD.md`, `DECISION_RECORD.md`, `AGENTS.md`, ADRs), define 4 specialized subagent roles, and execute Milestone 3 (`T5` + `T6`) end-to-end with independent QA verification.

## 2. Completed Work
- **Governance & Templates** — `docs/templates/PROGRESS_RECORD.md`, `docs/templates/DECISION_RECORD.md`, `docs/adr/ADR-001-co-located-atlas-subapp.md`, `docs/adr/ADR-002-persistent-single-webgl-canvas.md`, `AGENTS.md`
- **M3.1 & M3.4 (`atlas-data-curator`)** — `atlas/src/data/processes.json` (23 processes across 5 `ProcessFamily` categories, full EN/ID parity, explicit *Anoxic vs Anaerobic* & *Co-Ferment vs Infused* separation), `atlas/src/domain/comparator.ts`, `atlas/tests/unit/process-catalog.test.ts`, `atlas/tests/unit/comparator.test.ts`
- **M3.2 (`atlas-3d-engineer`)** — `atlas/src/scene/modules/VesselAndGasModule.tsx`, `MicrobialParticlesModule.tsx`, `ThermalFieldModule.tsx`, wired into `atlas/src/scene/ProcessScene.tsx`
- **M3.3 & M3.5 (`atlas-ui-engineer`)** — `ProcessCatalogDrawer.tsx` (portal-mounted), `LabModePanel.tsx`, `DualSensoryRadar.tsx`, `CompareView.tsx`, `atlas/src/app/[locale]/compare/page.tsx`, updated `TopNav.tsx` & `HeroOverlay.tsx`
- **M3.6 (`atlas-qa-verifier` + Fixes)** — Independent read-only audit caught a `backdrop-filter` containing-block trap on `ProcessCatalogDrawer` + 2 minor nits; all 3 fixed (`createPortal` to `document.body`, dynamic `PROCESSES.length`, localized `"Lab Mode Aktif"`).

## 3. Verification Evidence (Empirical Only)

| Check | Command | Result |
| :--- | :--- | :--- |
| Unit Tests | `cd atlas; npm.cmd run test:unit` | `PASS (5 files, 13/13 tests)` |
| Typecheck | `cd atlas; npm.cmd run typecheck` | `PASS (0 errors)` |
| Build | `cd atlas; npm.cmd run build` | `PASS (66/66 static routes, First Load JS 183–189 kB)` |
| QA Audit | `atlas-qa-verifier` (read-only) | `3 findings caught & resolved` |

## 4. Decisions & Risks
- **New ADR(s) Created:** `docs/adr/ADR-001-co-located-atlas-subapp.md`, `docs/adr/ADR-002-persistent-single-webgl-canvas.md`
- **Tracked Note for M5 (`T8`):** `TopNav.tsx` locale switch currently drops query params (e.g. `?a=&b=`); scheduled for `deepLink.ts` in `T8`.

## 5. Next Handoff
- **Immediate Next Step:** `M4 (T7)` — Expand `atlas/src/data/terroirs.json` to 28+ countries / 45+ micro-terroirs with `data-integrity.test.ts` & pin clustering on `GlobeScene.tsx`.
- **Files / Seams Ready:** `atlas/src/data/terroirs.json`, `atlas/src/scene/GlobeScene.tsx`, `docs/prd/taxonomy-v1.md`.
