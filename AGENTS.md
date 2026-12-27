# AGENTS.md — Mind the Terroir Operating Manual

This repository hosts **Mind the Terroir**, combining:
1. **Daily Specialty Coffee Catalog (`site/`, `data/`, `scripts/`)** — Python static generator (`site/generate.py` → `site/dist/`, see ADR-003) deployed daily to GitHub Pages via `scripts/update_all.sh`.
2. **AI Coffee Sommelier (`ai/`)** — LangChain Hybrid RAG (Okapi BM25 + Dense RRF) with prompt-injection & citation guardrails.
3. **3D Coffee Process & Terroir Atlas (`atlas/`)** — Next.js App Router + TypeScript + React Three Fiber (`PersistentStageCanvas`, Bilingual EN/ID, Dual-Layer Explorer/Lab Mode).
4. **Product & Governance Docs (`docs/prd/`, `docs/adr/`, `docs/templates/`)** — Locked PRD v1, SPEC v1, Taxonomy v1, Milestones (`M0`–`M5`), ADRs, and Progress Records.

---

## Non-Negotiable Engineering Invariants

1. **Protect `main` & Daily Pipeline:**
   - NEVER push or merge to `main` without explicit owner approval.
   - Work on feature branches (e.g., `feat/3d-atlas-t1-t2`).
   - Do not break `site/generate.py`, `scripts/deploy_pages.sh` or `scripts/update_all.sh`.
2. **Persistent WebGL Canvas (`ADR-002`):**
   - Keep exactly ONE `<Canvas>` mounted in `atlas/src/app/[locale]/layout.tsx`.
   - Read Zustand state via `useStageStore.getState()` inside `useFrame` (never trigger 60 FPS React re-renders).
3. **Dual-Layer & Bilingual Parity:**
   - Every user-facing string in `atlas/src/data/*.json` MUST provide non-empty `en` and `id` values validated by Zod (`atlas/src/domain/schemas.ts`).
   - Toggling `Explorer ↔ Lab Mode` MUST preserve `stageIndex` and `stageProgress`.
   - Maintain scientific rigor: distinguish **Anoxic** (zero molecular O2) from **Anaerobic**, and **Co-Fermentation** (co-metabolized in tank) from **Infused Coffee** (post-fermentation addition).
4. **Windows PowerShell Tooling:**
   - Run npm via `npm.cmd` (not `npm.ps1`) inside `atlas/`:
     - `npm.cmd run test:unit`
     - `npm.cmd run typecheck`
     - `npm.cmd run build`
5. **Records Discipline:**
   - Record every major architectural choice using `docs/templates/DECISION_RECORD.md` → `docs/adr/ADR-NNN-<slug>.md`.
   - Record every completed milestone using `docs/templates/PROGRESS_RECORD.md` → `docs/progress/YYYY-MM-DD-<milestone>.md`.

---

## Subagent Roles & File Ownership

To enable safe parallel execution without merge conflicts, each subagent owns a strict file boundary:

| Role (`TypeName`) | Focus | Owned Directories / Files |
| :--- | :--- | :--- |
| **`atlas-data-curator`** | Coffee fermentation science, 22-process & 45+ terroir datasets, pure domain logic, Zod schemas, unit tests | `atlas/src/data/**`, `atlas/src/domain/**`, `atlas/tests/unit/**` |
| **`atlas-3d-engineer`** | Three.js / R3F scenes, modular 3D rigs, GLSL shaders, `CameraDirector`, `PerfMonitor` | `atlas/src/scene/**` |
| **`atlas-ui-engineer`** | Editorial HUD, Process/Terroir/Comparator pages, SVG radars, Lite-2D fallback, responsive styling | `atlas/src/components/**`, `atlas/src/app/**` |
| **`atlas-qa-verifier`** | Read-only auditor for TDD coverage, scientific/bilingual parity, performance budgets, and regression review | Read-only across repo (reports findings to Coordinator) |

---

## Workflow Loop
1. **Check Milestone:** Read `docs/prd/MILESTONES-v1.md` and `docs/prd/TICKETS-v1.md`.
2. **TDD First:** Write failing unit tests in `atlas/tests/unit/` before implementation.
3. **Parallel Execution:** Dispatch `atlas-data-curator` and `atlas-3d-engineer` on disjoint files; follow with `atlas-ui-engineer` once domain contracts are ready.
4. **Independent Verification:** Run `atlas-qa-verifier` + `npm.cmd run test:unit && npm.cmd run typecheck && npm.cmd run build` + Playwright E2E.
5. **Log Progress:** Update `docs/prd/MILESTONES-v1.md` and write a Progress Record in `docs/progress/`.
