# Vertical Tracer-Bullet Tickets: Mind the Terroir (v1)

> **Ref SPEC:** [mind-the-terroir-spec.md](./SPEC-v1.md)  
> **Ref PRD & Workflow:** [coffee-process-terroir-atlas-prd.md](./PRD-v1-mind-the-terroir.md)

---

## Dependency Graph (DAG — Cycle-Free)

```mermaid
flowchart LR
    T1["T1: Walking Skeleton & Persistent Canvas"] --> T2["T2: 3D Vertical Slice (2 Processes)"]
    T1 --> T3["T3: 3D Terroir Globe (Latitude x Elevation)"]
    T2 --> T4["T4: Continuous Cross-View Choreography"]
    T3 --> T4
    T2 --> T5["T5: Lab Mode & 22-Process Modular 3D"]
    T5 --> T6["T6: Side-by-Side Comparator"]
    T3 --> T7["T7: Full Global Data (28+ Countries / 45+ Terroirs)"]
    T5 --> T7
    T4 --> T8["T8: Perf Guard, Reduced Motion, Lite Mode & Deep-Link"]
    T6 --> T8
    T7 --> T9["T9: About/Methodology, Glossary & Launch QA"]
    T8 --> T9
```

*(Cabang paralel yang bisa dikerjakan bersamaan setelah `T1`: **T2 ∥ T3**, kemudian **T4 ∥ T5**, kemudian **T6 ∥ T7**.)*

---

### T1: Walking Skeleton — Bilingual Routing, Schema Contracts & Persistent WebGL Stage
- **Tahap Workflow:** Tahap 2 (Fondasi)
- **Blocked by:** None
- **Blocks:** T2, T3
- **Goal:** Menyiapkan proyek Next.js TypeScript dengan routing bilingual `/en` & `/id`, *Persistent WebGL Canvas* tunggal di level layout, Zustand `stageStore`, dan validator skema Zod (`CoffeeProcess`, `MicroTerroir`) dengan 2 proses & 2 terroir *seed*.
- **Files / Seams Touched:**
  - `src/domain/types.ts`, `src/domain/schemas.ts`
  - `src/store/stageStore.ts`
  - `src/data/processes.json` (seed awal: `fully-washed`, `dark-room-fermentation`), `src/data/terroirs.json` (seed awal: `id-aceh-gayo`, `us-california-santa-barbara`)
  - `src/scene/PersistentStageCanvas.tsx`
  - `src/app/[locale]/layout.tsx`, `src/app/[locale]/page.tsx`
  - `src/components/hud/TopNav.tsx` (pengalih bahasa `EN | ID` + toggle `Explorer | Lab Mode`)
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/schemas.test.ts` — memvalidasi skema Zod untuk `processes.json` & `terroirs.json`, menolak string EN/ID kosong, dan memverifikasi toggle `Explorer ↔ Lab` di `stageStore` mempertahankan `stageIndex`.
  - [ ] Implementation requirement: Navigasi `/en` ↔ `/id` berjalan mulus tanpa me-remount `<PersistentStageCanvas>`; Hero 3D dasar tampil *full-viewport* dengan animasi *ambient* halus.
  - [ ] Verification command: `npm run test:unit && npm run typecheck && npm run build`

---

### T2: 3D Vertical Slice — Continuous 6-Stage Cherry-to-Green-Bean Morph (`Washed` & `Dark Room`)
- **Tahap Workflow:** Tahap 2 (*3D Vertical Slice Prototype*)
- **Blocked by:** T1
- **Blocks:** T4, T5
- **Goal:** Menghadirkan halaman `/[locale]/process/[id]` dengan *continuous scrollytelling* (Lenis + *timeline scrubber* `0..1`) yang mem-morph model 3D *cherry → mucilage → fermentation → drying → green bean* untuk `fully-washed` dan `dark-room-fermentation` bergaya Hybrid Editorial-Botanical.
- **Files / Seams Touched:**
  - `src/domain/stageInterpolation.ts` (fungsi murni interpolasi kontinu `stageProgress → stageIndex, color, mucilage, moisture, sensory`)
  - `src/scene/ProcessScene.tsx`, `src/scene/shaders/mucilageShader.ts`, `src/scene/shaders/darkRoomShader.ts`
  - `src/app/[locale]/process/[id]/page.tsx`
  - `src/components/hud/StageScrubber.tsx`, `src/components/hud/SensoryRadar.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/stageInterpolation.test.ts` — memastikan `progress = 0.0` memetakan ke Tahap 0 (*Harvest*, moisture ~65%), `progress = 0.5` berinterpolasi mulus di fase fermentasi (*Dark Room* `lightEnv === 'dark-room-uv-zero'`), dan `progress = 1.0` mencapai Tahap 5 (*Green Bean*, moisture ~11%).
  - [ ] Implementation requirement: Model 3D mendukung orbit/zoom dengan batas aman, *scrubber* tersinkronisasi dua arah dengan *inertial scroll*, dan radar sensori berubah kontinu per tahap.
  - [ ] Verification command: `npm run test:unit && npx playwright test tests/e2e/process-slice.spec.ts`

---

### T3: 3D Interactive Terroir Globe (`Coffee Belt + Subtropical Edges` & *Latitude × Elevation*)
- **Tahap Workflow:** Tahap 3 (Core Platform)
- **Blocked by:** T1
- **Blocks:** T4, T7
- **Goal:** Membangun *3D Terroir Globe* interaktif di `/[locale]/terroir` dengan lapisan sabuk kopi (*equatorial* + *subtropical edge*), pin terroir yang bisa diklik dengan kamera *smooth fly-to*, dan panel *Wine-Atlas Terroir* berisi **Elevasi × Garis Lintang**, geologi tanah, mikroklimat, varietas, dan tautan proses khas.
- **Files / Seams Touched:**
  - `src/domain/geo.ts` (konversi `lat/lng → Vector3` bola 3D + filter kawasan)
  - `src/scene/GlobeScene.tsx`
  - `src/app/[locale]/terroir/[[...slug]]/page.tsx`
  - `src/components/terroir/TerroirDrawer.tsx`, `src/components/terroir/RegionFilterBar.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/geo.test.ts` — memverifikasi konversi koordinat `lat/lng` ke titik permukaan sphere radius `R` (dengan toleransi `1e-5`) dan filter 5 `MacroRegion` bekerja akurat.
  - [ ] Implementation requirement: Klik pin mengarahkan kamera 3D halus ke lokasi, membuka `TerroirDrawer` lengkap dengan badge *Latitude × Elevation* serta catatan mikrobiota saat *Lab Mode* aktif.
  - [ ] Verification command: `npm run test:unit && npx playwright test tests/e2e/terroir-globe.spec.ts`

---

### T4: Continuous Cross-View Camera Choreography (Zero-Unmount Transitions)
- **Tahap Workflow:** Tahap 3 (Core Platform)
- **Blocked by:** T2, T3
- **Blocks:** T8
- **Goal:** Menghubungkan Hero ↔ 3D Terroir Globe ↔ 3D Process Explorer lewat `CameraDirector` yang melakukan *damped camera flight* dan *object cross-morph* berkelanjutan di atas 1 instance `<canvas>`, sambil menjaga konteks asal (`?fromTerroir=...`).
- **Files / Seams Touched:**
  - `src/scene/CameraDirector.tsx`
  - `src/scene/HeroRig.tsx`
  - `src/scene/PersistentStageCanvas.tsx`
  - `src/components/hud/ContextBreadcrumb.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/e2e/continuous-canvas.spec.ts` — menandai properti unik di DOM `<canvas>` pada `/en`, menavigasi Hero → Globe → Pin Terroir → Process Explorer, dan membuktikan `<canvas>` tetap instance DOM yang sama (*zero unmount/remount*) serta konteks `fromTerroir` tetap tertaut.
  - [ ] Implementation requirement: Transisi kamera & pencahayaan antar-scene menggunakan *damped easing* kontinu tanpa layar berkedip atau loncatan mendadak.
  - [ ] Verification command: `npx playwright test tests/e2e/continuous-canvas.spec.ts`

---

### T5: Dual-Layer Lab / Researcher Mode & Complete 22-Process Modular 3D Pipeline
- **Tahap Workflow:** Tahap 3 & 4 (Core Platform + Konten Proses)
- **Blocked by:** T2
- **Blocks:** T6, T7
- **Goal:** Melengkapi seluruh **22 proses dalam 5 keluarga mekanisme** (termasuk *Anoxic vs Anaerobic*, *Double Anoxic*, *Carbonic Maceration*, *Nitro*, *Dark Room*, *Hydro Honey*, *Thermal Shock*, *Cryo-Maceration*, *Osmotic Dehydration*, *Lactic*, *Yeast*, *Koji*, *Mosto*, *Co-Ferment*, dan *Infused*) ke dalam mesin modular 3D + panel **Lab / Researcher Mode** lengkap (Brix, pH, suhu, durasi, mikroba, $a_w$, sitasi).
- **Files / Seams Touched:**
  - `src/data/processes.json` (seluruh 22 proses EN/ID)
  - `src/scene/modules/VesselAndGasModule.tsx`, `src/scene/modules/MicrobialParticlesModule.tsx`, `src/scene/modules/ThermalFieldModule.tsx`
  - `src/components/process/ProcessCatalogDrawer.tsx` (navigasi 5 keluarga mekanisme)
  - `src/components/process/LabModePanel.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/process-catalog.test.ts` — memastikan terdapat 22 proses valid lintas 5 `ProcessFamily`, setiap proses memiliki 6 tahap lengkap EN/ID, dan proses kunci (*Anoxic*, *Co-Ferment*, *Infused*) menyertakan `scientificClarification` non-kosong.
  - [ ] Implementation requirement: Toggle `Lab Mode` memunculkan seluruh metrik biokimia tanpa menggeser `stageProgress` atau posisi kamera 3D; seluruh 5 modul visual 3D merespons konfigurasi tiap proses.
  - [ ] Verification command: `npm run test:unit && npx playwright test tests/e2e/lab-mode-processes.spec.ts`

---

### T6: Side-by-Side Process Comparator (Stage Diff, Radar Overlay & Lab Table)
- **Tahap Workflow:** Tahap 3 (Core Platform)
- **Blocked by:** T5
- **Blocks:** T8
- **Goal:** Membangun `/[locale]/compare` agar pengguna bisa membandingkan 2 proses mana pun dari 22 proses (mis. *Co-Fermentation vs Infused* atau *Anoxic vs Carbonic Maceration*) lengkap dengan *stage-by-stage diff*, overlay radar sensori, tabel selisih parameter *Lab Mode*, dan layout mobile responsif.
- **Files / Seams Touched:**
  - `src/domain/comparator.ts` (fungsi murni penghitung *stage diff* & selisih parameter Lab)
  - `src/app/[locale]/compare/page.tsx`
  - `src/components/compare/ProcessSelectorPair.tsx`, `src/components/compare/StageDiffTimeline.tsx`, `src/components/compare/DualSensoryRadar.tsx`, `src/components/compare/LabDiffTable.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/comparator.test.ts` — memverifikasi `compareProcesses('co-fermentation', 'infused-coffee')` menandai titik divergensi di Tahap 3 (*Fermentation*) vs Tahap 4/5 (*Post-Ferment/Drying*) dan mengembalikan flag `isIdentical: true` jika `a === b`.
  - [ ] Implementation requirement: Pada viewport mobile (< 768px), tampilan beralih ke layout *stacked/tabbed sync* tanpa *horizontal overflow*.
  - [ ] Verification command: `npm run test:unit && npx playwright test tests/e2e/comparator.spec.ts`

---

### T7: Full Global Curated Terroir Dataset (28+ Countries · 45+ Micro-Terroirs) & Bilingual Parity Audit
- **Tahap Workflow:** Tahap 4 (Kurasi & Audit Ilmiah Konten)
- **Blocked by:** T3, T5
- **Blocks:** T9
- **Goal:** Mengisi database terroir global lengkap (**5 kawasan, 28+ negara termasuk USA [California, Hawaii, Puerto Rico], 8 negara Afrika, Amerika Latin & Karibia, Asia-Pasifik, Yaman**) dengan paritas bilingual EN/ID 100% dan validasi tautan silang dua arah Terroir ↔ Proses.
- **Files / Seams Touched:**
  - `src/data/terroirs.json` (seluruh 45+ micro-terroir EN/ID)
  - `src/data/processes.json` (tautan balik `notableTerroirIds`)
  - `tests/unit/data-integrity.test.ts`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/data-integrity.test.ts` — memverifikasi ≥ 28 negara dan ≥ 45 micro-terroir lintas 5 `MacroRegion` (termasuk `US`), 100% *referential integrity* antara `signatureProcessIds` ↔ `processes.json` dan `notableTerroirIds` ↔ `terroirs.json`, 0 teks EN/ID kosong, dan setiap entri `tier-1-deep` wajib punya `labMicrobiotaNote`.
  - [ ] Implementation requirement: Seluruh pin tampil rapi di 3D Globe tanpa tumpang tindih ekstrem (*clustering/spread* saat zoom out).
  - [ ] Verification command: `npm run test:unit`

---

### T8: Performance Guardrails, `prefers-reduced-motion`, Auto Lite-2D Fallback & Deep-Link Sharing
- **Tahap Workflow:** Tahap 5 (QA Performa & Resilience)
- **Blocked by:** T4, T6
- **Blocks:** T9
- **Goal:** Menjamin keandalan lintas perangkat dengan detektor FPS/WebGL yang otomatis beralih ke **Lite Visual Mode** (2D interaktif) saat GPU lemah/WebGL mati, kepatuhan penuh `prefers-reduced-motion`, serta tombol *Share* berbasis URL deep-link.
- **Files / Seams Touched:**
  - `src/domain/deepLink.ts`
  - `src/scene/PerfMonitor.tsx`
  - `src/components/lite/LiteProcessView.tsx`, `src/components/lite/LiteTerroirMap.tsx`
  - `src/components/hud/ShareButton.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/deepLink.test.ts` (round-trip encode/decode `locale`, `mode`, `stage`, `fromTerroir`, `a`, `b`) + `tests/e2e/fallback-and-motion.spec.ts` (simulasi WebGL tidak tersedia → otomatis merender `LiteProcessView` / `LiteTerroirMap` dengan 0 console error).
  - [ ] Implementation requirement: Membuka URL deep-link langsung memulihkan bahasa, `Lab Mode`, tahap, dan pasangan komparasi secara presisi; pengguna selalu bisa men-toggle `3D / Lite Mode` secara manual.
  - [ ] Verification command: `npm run test:unit && npx playwright test tests/e2e/fallback-and-motion.spec.ts`

---

### T9: About & Methodology Page, Interactive Glossary Tooltips (`P2`), Bilingual SEO & Launch QA
- **Tahap Workflow:** Tahap 5 (Launch Readiness)
- **Blocked by:** T7, T8
- **Blocks:** None
- **Goal:** Menyelesaikan halaman kredibilitas peneliti (*About & 10-Year Fermentation Methodology*), *tooltip* glosarium ilmiah bilingual (`mucilage, Brix, anoxic, mosto, a_w, esters`), metadata SEO/OpenGraph bilingual, dan audit Lighthouse/performa akhir.
- **Files / Seams Touched:**
  - `src/data/glossary.json`
  - `src/components/hud/GlossaryTerm.tsx`
  - `src/app/[locale]/about/page.tsx`
  - `src/app/[locale]/sitemap.ts`, `src/app/[locale]/opengraph-image.tsx`
- **Acceptance & TDD Criteria:**
  - [ ] Failing test to write first: `tests/unit/glossary.test.ts` (validasi seluruh istilah glosarium EN/ID) + `tests/e2e/launch-smoke.spec.ts` (cek status 200 di semua rute utama `/en` & `/id`, tag `hreflang` valid, halaman *About* & glosarium berfungsi).
  - [ ] Implementation requirement: LCP ≤ 3,0 dtk pada build produksi, 0 error TypeScript/lint, dan seluruh `Given / When / Then` di SPEC v1 hijau.
  - [ ] Verification command: `npm run test:unit && npm run typecheck && npm run build && npx playwright test`
