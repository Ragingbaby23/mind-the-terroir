# Progress Record — 2026-12-03 · Milestone 4 (T7)

> **Author / Role:** `Coordinator + Subagents (atlas-data-curator, atlas-3d-engineer, atlas-qa-verifier)`  
> **Branch:** `feat/3d-atlas-t1-t2`  
> **Milestone / Tickets:** `M4 · T7 (Global Curated Terroir Dataset 28+ Countries / 45+ Micro-Terroirs & Bilingual Audit)`  
> **Status:** `DONE`

---

## 1. Objective
Expand the 3D Terroir Globe dataset to full v1 global coverage (≥ 28 countries, ≥ 45 micro-terroirs across all 5 macro-regions including USA & Nusantara), guarantee 100% bidirectional referential integrity and EN/ID bilingual parity, and upgrade `GlobeScene.tsx` + `TerroirGlobeView.tsx` for clean 45+ pin interaction.

## 2. Completed Work
- **M4.1 & M4.2 (`atlas-data-curator`)**
  - `atlas/src/data/terroirs.json` — **46 micro-terroirs** across **32 unique ISO-3166 alpha-2 countries** (`US, ID, ET, KE, UG, TZ, RW, BI, CD, MW, JM, MX, GT, HN, SV, NI, CR, PA, CO, BR, EC, PE, BO, TW, CN, TH, VN, IN, TL, PG, AU, YE`) and all **5 MacroRegions** (`africa: 11`, `north-central-caribbean: 12`, `south-america: 8`, `asia-pacific: 14`, `middle-east: 1`), including **19 `tier-1-deep`** flagship appellations with full EN/ID `labMicrobiotaNote` + **27 `tier-2-summary`**.
  - `atlas/src/data/processes.json` — Updated `notableTerroirIds` across all 23 processes for 100% bidirectional referential integrity.
  - `atlas/tests/unit/data-integrity.test.ts` — Full automated integrity & bilingual parity test suite (5 tests).
- **M4.3 (`atlas-3d-engineer` + Coordinator)**
  - `atlas/src/scene/GlobeScene.tsx` — Added deterministic angular micro-spread (`3.5°` min separation, `4.5°` bounded drift), shared geometry disposal, `tier-1-deep` vs `tier-2-summary` visual hierarchy, mobile-friendly hit targets, and zero-rerender `hoveredIdRef`.
  - `atlas/src/components/terroir/TerroirGlobeView.tsx` — Added live `32 Countries · 46 Terroirs` badge, bilingual search input (country/region/varietal), and bounded scrollable pin container (`max-h-52 overflow-y-auto`).

## 3. Verification Evidence (Empirical Only)

| Check | Command | Result |
| :--- | :--- | :--- |
| Unit Tests | `cd atlas; npm.cmd run test:unit` | `PASS (6 files, 18/18 tests)` |
| Typecheck | `cd atlas; npm.cmd run typecheck` | `PASS (0 errors)` |
| Build | `cd atlas; npm.cmd run build` | `PASS (148/148 static routes, First Load JS 197–208 kB)` |
| QA Audit | `atlas-qa-verifier` (read-only) | `PASS (0 blocking defects)` |

## 4. Decisions & Risks
- **New ADR(s) Created:** None
- **Cosmetic Note:** A few southern-hemisphere `latitudeElevationNote` strings display `-0.4°S` (non-blocking).

## 5. Next Handoff
- **Immediate Next Step:** `M5 (T8–T9)` — Performance Guardrails (`PerfMonitor.tsx`), auto Lite-2D Fallback (`LiteProcessView.tsx`, `LiteTerroirMap.tsx`), `deepLink.ts` + `ShareButton.tsx`, `glossary.json` + `GlossaryTerm.tsx`, `/[locale]/about`, bilingual SEO (`sitemap.ts`), and final Launch QA.
