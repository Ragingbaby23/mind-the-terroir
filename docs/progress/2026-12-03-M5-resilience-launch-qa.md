# Progress Record — 2026-12-03 · Milestone 5 (T8–T9) — v1 Complete

> **Author / Role:** `Coordinator + 4 Subagents (atlas-data-curator, atlas-3d-engineer, atlas-ui-engineer, atlas-qa-verifier)`  
> **Branch:** `feat/3d-atlas-t1-t2`  
> **Milestone / Tickets:** `M5 · T8 (PerfMonitor, Lite-2D Fallback & Deep-Link Share), T9 (About/Methodology, Glossary Tooltips, Bilingual SEO & Launch QA)`  
> **Status:** `DONE`

---

## 1. Objective
Complete all v1 resilience, accessibility, sharing, credibility, and SEO requirements: automatic WebGL/FPS fallback to Lite-2D, full deep-link URL round-trip sharing, About & 10-Year Methodology page with interactive bilingual Glossary tooltips, bilingual SEO (`sitemap.ts` + `hreflang`), and independent Launch QA.

## 2. Completed Work
- **M5.1 (`atlas-data-curator` + `atlas-ui-engineer`)**
  - `atlas/src/domain/deepLink.ts` + `atlas/tests/unit/deepLink.test.ts` — Pure query serializer, parser, path builder, and query-preserving locale switcher (`switchLocalePreservingQuery`).
  - `atlas/src/components/hud/ShareButton.tsx` + `TopNav.tsx` — Deep-link copy button, query-preserving `EN ↔ ID` toggle, and `?mode=&stage=` hydration in `ProcessExplorerView` & `CompareView`.
- **M5.2 (`atlas-3d-engineer` + `atlas-ui-engineer`)**
  - `atlas/src/scene/PerfMonitor.tsx` & `PersistentStageCanvas.tsx` — Zero-allocation 4-second rolling FPS < 15 watchdog, safe WebGL capability probe (including safe re-probe on manual `Lite → 3D` retry), and `webglcontextlost` fallback.
  - `atlas/src/components/lite/LiteProcessView.tsx` & `LiteTerroirMap.tsx` — Editorial 2D SVG anatomical cherry-to-bean diagram & 46-pin equirectangular Coffee Belt map with manual `3D / Lite` toggle.
- **M5.3 & M5.4 (`atlas-data-curator` + `atlas-ui-engineer`)**
  - `atlas/src/data/glossary.json` (14 Zod-validated EN/ID terms) + `glossary.ts` + `glossary.test.ts` + `GlossaryTerm.tsx` + `AboutGlossarySection.tsx`.
  - `atlas/src/app/[locale]/about/page.tsx` — Researcher's 10-Year Fermentation Methodology page + cross-link to the daily *Mind the Terroir* catalog.
  - `atlas/src/app/sitemap.ts` + `hreflang` metadata in `atlas/src/app/[locale]/layout.tsx` & `layout.tsx`.
- **M5.5 (`atlas-qa-verifier` + Final Fixes)**
  - Independent Launch QA audit caught 3 concrete defects (WebGL retry guard, layout-level `canonical`/subpath base URL, and unlocalized glossary category badge) — all 3 fixed and re-verified.

## 3. Verification Evidence (Empirical Only)

| Check | Command | Result |
| :--- | :--- | :--- |
| Unit Tests | `cd atlas; npm.cmd run test:unit` | `PASS (8 files, 28/28 tests)` |
| Typecheck | `cd atlas; npm.cmd run typecheck` | `PASS (0 errors)` |
| Build | `cd atlas; npm.cmd run build` | `PASS (151/151 static routes, First Load JS 103–208 kB)` |
| Live Smoke | Playwright + HTTP 200 across `/en`, `/id`, `/compare`, `/about`, `/terroir`, `/process/*`, `/sitemap.xml` | `PASS (all HTTP 200, deep-link hydration & Lite-2D verified)` |
| QA Audit | `atlas-qa-verifier` (read-only) | `3 findings caught & resolved` |

## 4. Next Handoff
- **v1 Roadmap (`M0`–`M5` / `T1`–`T9`) is 100% COMPLETE** on branch `feat/3d-atlas-t1-t2`.
- Ready for owner review, branch commit, and deployment approval (Vercel / static export).
