# Mind the Terroir (3D Atlas) — Milestones & Task Roadmap (v1)

> **Ref:** [PRD v1](./PRD-v1-mind-the-terroir.md) · [SPEC v1](./SPEC-v1.md) · [Taxonomy v1](./taxonomy-v1.md) · [Tickets T1–T9](./TICKETS-v1.md)  
> **App Root:** `atlas/` (Next.js App Router + R3F, terpisah dari katalog harian `site/`)  
> **Branch Aktif:** `feat/3d-atlas-t1-t2`

---

## Ringkasan Fase & Status

```mermaid
flowchart LR
    M0["M0: PRD, Spec & Taxonomy (DONE)"] --> M1["M1: 3D Vertical Slice T1-T2 (DONE)"]
    M1 --> M2["M2: 3D Terroir Globe & Camera T3-T4 (DONE)"]
    M2 --> M3["M3: 22 Processes & Comparator T5-T6 (DONE)"]
    M3 --> M4["M4: Global Terroir 45+ & Audit T7 (DONE)"]
    M4 --> M5["M5: Lite-2D, Glossary & Launch QA T8-T9 (DONE)"]
```

| Milestone | Fase Workflow | Tiket | Status | Target Deliverable |
| :--- | :--- | :---: | :---: | :--- |
| **M0** | Tahap 0–1 · Perencanaan & Kontrak | — | **DONE** | PRD v1 terkunci, Taksonomi 22 proses & 45+ terroir, SPEC v1, DAG `T1`–`T9` |
| **M1** | Tahap 2 · Walking Skeleton & 3D Vertical Slice | `T1`, `T2` | **DONE** | Sub-app `atlas/`, Persistent WebGL Canvas, 6-stage morph (`Washed` & `Dark Room`), Lab Mode, EN/ID |
| **M2** | Tahap 3A · 3D Terroir Globe & Cross-View Motion | `T3`, `T4` | **DONE** | Globe 3D *Coffee Belt + Subtropical Edges*, pin interaktif *Latitude × Elevation*, kamera *fly-to* lintas tampilan |
| **M3** | Tahap 3B · 22 Proses Modular & Comparator | `T5`, `T6` | **DONE** | Seluruh 23 proses (5 keluarga) + modul 3D gas/mikroba/termal + *Side-by-Side Process Comparator* |
| **M4** | Tahap 4 · Kurasi Data Global & Audit Bilingual | `T7` | **DONE** | 32 negara / 46 micro-terroir (termasuk USA & Nusantara), paritas EN/ID 100%, uji integritas relasi |
| **M5** | Tahap 5 · Resilience, Lite-2D, About & Launch QA | `T8`, `T9` | **DONE** | Auto *Lite-2D Fallback*, `prefers-reduced-motion`, Deep-Link Share, *About & Glossary*, SEO & Launch QA |

---

## Detail Task per Milestone

### Milestone 0 (M0) · PRD, Taksonomi & Spesifikasi Teknis — `DONE`
- [x] **M0.1** Kunci PRD v1 (*Brand, Dual-Layer Explorer/Lab, Hybrid 3D, Continuous Motion, Bilingual EN/ID*).
- [x] **M0.2** Finalisasi taksonomi 22 metode fermentasi (5 keluarga) & 28+ negara / 45+ micro-terroir di [taxonomy-v1.md](./taxonomy-v1.md).
- [x] **M0.3** Susun [SPEC-v1.md](./SPEC-v1.md) (kontrak TypeScript/Zod, arsitektur Persistent Canvas, Test Seams).
- [x] **M0.4** Pecah implementasi menjadi 9 vertical tracer-bullet tickets (`T1`–`T9`) di [TICKETS-v1.md](./TICKETS-v1.md).

---

### Milestone 1 (M1) · Walking Skeleton & 3D Vertical Slice (`T1`–`T2`) — `DONE`
- [x] **M1.1 (`T1`)** Scaffold sub-app Next.js TypeScript + Tailwind + R3F + Drei + Zustand + Zod + Vitest di `atlas/`.
- [x] **M1.2 (`T1`)** Implementasi kontrak domain (`types.ts`, `schemas.ts`), `stageStore.ts`, dan seed EN/ID (`fully-washed`, `dark-room-fermentation`, `id-aceh-gayo`, `us-california-santa-barbara`).
- [x] **M1.3 (`T1`)** Bangun `PersistentStageCanvas` tunggal di `app/[locale]/layout.tsx` + `TopNav` (`EN ↔ ID` & `Explorer ↔ Lab Mode` tanpa reset `stageIndex`).
- [x] **M1.4 (`T2`)** Implementasi `stageInterpolation.ts` + custom GLSL shaders (`mucilageShader.ts`, `darkRoomShader.ts`) & anatomi 3D *cherry → mucilage → parchment → green bean*.
- [x] **M1.5 (`T2`)** Bangun `ProcessExplorerView` dengan Lenis *scrollytelling*, `StageScrubber`, `SensoryRadar`, dan panel *Lab Mode*.
- [x] **M1.6 (Exit Gate M1)** Verifikasi `vitest run` (`5/5`), `tsc --noEmit` (0 error), `next build` (10/10 static routes, First Load JS `130–139 kB`), dan Playwright (*zero canvas unmount*).

---

### Milestone 2 (M2) · 3D Terroir Globe & Continuous Camera Choreography (`T3`–`T4`) — `DONE`
- [x] **M2.1 (`T3`)** Tulis failing unit test `tests/unit/geo.test.ts` + implementasi `src/domain/geo.ts` (konversi `lat/lng → Vector3` sphere radius `R` + filter 5 `MacroRegion`).
- [x] **M2.2 (`T3`)** Bangun `src/scene/GlobeScene.tsx` (3D Earth *editorial-botanical*, band *Coffee Belt + Subtropical Edges*, pin terroir interaktif + *smooth fly-to*).
- [x] **M2.3 (`T3`)** Bangun route `/[locale]/terroir/[[...slug]]/page.tsx`, `TerroirDrawer.tsx` (badge *Latitude × Elevation*, geologi tanah, mikroklimat, varietas, *Lab Microbiota Note*, tautan proses khas), dan `RegionFilterBar.tsx`.
- [x] **M2.4 (`T4`)** Bangun `src/scene/CameraDirector.tsx` & `HeroRig.tsx` untuk transisi kamera & pencahayaan kontinu lintas Hero ↔ Globe ↔ Process tanpa *canvas unmount*.
- [x] **M2.5 (`T4`)** Tambahkan `ContextBreadcrumb.tsx` + sinkronisasi query `?fromTerroir=<id>` agar tautan balik Terroir ↔ Proses terjaga.
- [x] **M2.6 (Exit Gate M2)** Lulus `vitest run`, `tsc --noEmit`, `next build`, dan Playwright E2E `continuous-canvas.spec.ts` (membuktikan `<canvas>` tetap 1 instance dari Hero → Globe → Pin → Process).

---

### Milestone 3 (M3) · 22-Process Modular 3D Pipeline, Lab Mode & Comparator (`T5`–`T6`) — `DONE`
- [x] **M3.1 (`T5`)** Tulis `tests/unit/process-catalog.test.ts` lalu lengkapi seluruh **23 proses (5 keluarga mekanisme)** di `src/data/processes.json` (termasuk `scientificClarification` untuk *Anoxic vs Anaerobic* & *Co-Ferment vs Infused*).
- [x] **M3.2 (`T5`)** Bangun 3 modul visual 3D modular: `VesselAndGasModule.tsx` ($O_2$/$CO_2$/$N_2$/anoxic), `MicrobialParticlesModule.tsx` (LAB/yeast/koji), dan `ThermalFieldModule.tsx` (cryo/thermal shock/dark room).
- [x] **M3.3 (`T5`)** Bangun `ProcessCatalogDrawer.tsx` (navigasi 5 keluarga proses) dan `LabModePanel.tsx` lengkap (Brix, pH, suhu, durasi, mikroba, $a_w$, sitasi riset).
- [x] **M3.4 (`T6`)** Tulis `tests/unit/comparator.test.ts` + implementasi `src/domain/comparator.ts` (*stage-by-stage diff*, selisih parameter Lab, deteksi `a === b`).
- [x] **M3.5 (`T6`)** Bangun `/[locale]/compare/page.tsx` + `ProcessSelectorPair`, `StageDiffTimeline`, `DualSensoryRadar` (2-warna overlay), dan `LabDiffTable` (responsif mobile `< 768px`).
- [x] **M3.6 (Exit Gate M3)** Seluruh 23 proses valid Zod EN/ID, toggle Lab Mode tidak mereset tahap 3D, Comparator lolos uji desktop & mobile, dan seluruh temuan audit `atlas-qa-verifier` diperbaiki.

---

### Milestone 4 (M4) · Global Curated Terroir Dataset & Bilingual Audit (`T7`) — `DONE`
- [x] **M4.1 (`T7`)** Tulis `tests/unit/data-integrity.test.ts` (cek ≥ 28 negara, ≥ 45 micro-terroir lintas 5 kawasan termasuk USA, 100% *referential integrity* Terroir ↔ Proses, 0 string EN/ID kosong).
- [x] **M4.2 (`T7`)** Lengkapi `src/data/terroirs.json` (19 *tier-1-deep* ber-Lab Mode penuh + 27 *tier-2-summary* = 46 micro-terroir di 32 negara) dan tautan balik `notableTerroirIds` di `processes.json`.
- [x] **M4.3 (`T7`)** Implementasi *pin clustering / spread* di `GlobeScene.tsx` + searchable scrollable list di `TerroirGlobeView.tsx` agar 46 pin rapi saat *zoom out* dan mudah diklik di mobile.
- [x] **M4.4 (Exit Gate M4)** Audit ilmiah & paritas bilingual 100% lulus (`data-integrity.test.ts` hijau, `atlas-qa-verifier` PASS, `148/148` static routes).

---

### Milestone 5 (M5) · Resilience, Lite-2D Fallback, About/Glossary & Launch QA (`T8`–`T9`) — `DONE`
- [x] **M5.1 (`T8`)** Tulis `tests/unit/deepLink.test.ts` + implementasi `src/domain/deepLink.ts` dan `ShareButton.tsx` (deep-link penuh: `locale`, `mode`, `stage`, `fromTerroir`, `a`, `b`, plus *query-preserving locale switch*).
- [x] **M5.2 (`T8`)** Bangun `src/scene/PerfMonitor.tsx` (rolling FPS watchdog < 15 FPS & `webglcontextlost` & WebGL probe) + fallback **Lite Visual Mode** (`LiteProcessView.tsx` & `LiteTerroirMap.tsx` 2D SVG interaktif + toggle manual `3D / Lite`).
- [x] **M5.3 (`T9`)** Buat `src/data/glossary.json` (14 istilah EN/ID) + `GlossaryTerm.tsx` & halaman `/[locale]/about/page.tsx` (*10-Year Fermentation Methodology*).
- [x] **M5.4 (`T9`)** Tambahkan SEO bilingual (`sitemap.ts`, `hreflang`) dan tautan navigasi silang dengan katalog harian *Mind the Terroir*.
- [x] **M5.5 (Exit Gate M5 / Launch Readiness)** `28/28` unit tests, `0` error TypeScript, `151/151` static routes (`103–208 kB` First Load JS), Playwright smoke & audit `atlas-qa-verifier` lulus. Siap review & merge ke `main` atas persetujuan pemilik.

---

### Tahap Pasca-Launch (Roadmap v2 — Out of Scope v1)
- Evaluasi metrik 90 hari (*Deep Exploration Rate ≥ 35%*, *Lab Mode Adoption ≥ 25%*).
- *Terroir × Process Predictive Flavor Simulator* berbasis matriks eksperimen.
- *Verified Producer Submissions* & pendalaman *Lab Mode* untuk micro-terroir Tier-2.
