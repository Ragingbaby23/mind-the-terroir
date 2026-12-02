# Technical Specification (SPEC v1): Mind the Terroir

> **Ref PRD:** [coffee-process-terroir-atlas-prd.md](./PRD-v1-mind-the-terroir.md)  
> **Ref Taksonomi & Terroir:** [mind-the-terroir-taxonomy-v1.md](./taxonomy-v1.md)  
> **Status:** Tahap 1 — Siap Review & Eksekusi Tiket (`mind-the-terroir-tickets.md`)

---

## 1. Overview, Goals & Explicit Non-Goals

### Overview
**Mind the Terroir** adalah aplikasi web 3D interaktif *full-viewport* dengan **animasi berkelanjutan** (*continuous persistent-canvas motion*) yang memetakan **22 metode proses fermentasi kopi** (5 keluarga mekanisme) dan **28+ negara / 45+ micro-terroir dunia** dalam pengalaman **Dual-Layer** (*Explorer Mode* ↔ *Lab / Researcher Mode*) berbahasa ganda (**English & Bahasa Indonesia**).

### Architectural Goals
1. **Zero-Cut Continuous Motion:** Satu *Persistent WebGL Canvas* terpasang di level layout akar (`/[locale]/layout.tsx`) sehingga transisi antar tampilan (**Hero ↔ 3D Terroir Globe ↔ 3D Process Explorer ↔ Side-by-Side Comparator**) terjadi melalui *camera flight* & *object morph* yang mengalir mulus tanpa *canvas unmount* atau *screen flash*.
2. **Hybrid Editorial-Botanical Visual Craft:** Proporsi anatomi *coffee cherry → mucilage → parchment → green bean* dan topografi bumi akurat secara ilmiah, dirender dengan pencahayaan studio editorial bersih, *custom GLSL shaders* (kilau *mucilage*, gelembung gas $O_2$/$CO_2$/$N_2$, perisai cahaya *dark room*, pergeseran warna pengeringan), dan performa **≥ 30 FPS di mobile modern** serta **LCP ≤ 3,0 detik**.
3. **Data-Driven Modular 3D Pipeline:** Semua 22 metode proses dan 45+ micro-terroir digerakkan oleh skema data tervalidasi (Zod/TypeScript JSON) sehingga penambahan proses atau pendalaman *Lab Mode* tidak pernah memerlukan *hardcoding* ulang adegan 3D.
4. **Resilient Accessibility & Fallback:** Dukungan penuh `prefers-reduced-motion` dan **Lite Visual Mode** (2D interaktif + peta terroir 2D) yang aktif otomatis jika WebGL tidak tersedia, terjadi *context loss*, atau FPS jatuh di bawah 15 FPS secara konsisten.

### Explicit Non-Goals (Out of Scope v1)
- Tidak ada autentikasi, akun pengguna, database transaksional, CMS login, atau UGC submission.
- Tidak ada paywall, billing, atau e-commerce.
- Tidak ada *predictive AI flavor simulator* kombinasi bebas *Terroir × Process* (kandidat v2).
- Tidak ada *virtual tour* 3D fasilitas pabrik/washing station ala game.

---

## 2. System & Continuous-Animation 3D Architecture

### Recommended Tech Stack
- **Framework:** Next.js (App Router, TypeScript strict, Static/ISR friendly untuk SEO bilingual `/en/...` dan `/id/...`)
- **Styling & UI Overlay:** Tailwind CSS + Framer Motion (untuk transisi HUD editorial, panel terroir, toggle *Lab Mode*, dan *Comparator*)
- **3D Engine & Continuous Motion:**
  - `three` + `@react-three/fiber` (R3F) + `@react-three/drei`
  - **Inertial Smooth Scroll:** `lenis` (terhubung langsung ke `scrollProgress` 0..1 pada *3D Process Explorer*)
  - **Camera & Morph Choreography:** Damped spring interpolation (`maath/easing` `damp3` / `dampE` / `damp` di dalam `useFrame`) sehingga setiap perubahan rute/tahap/pin selalu berinterpolasi halus secara berkelanjutan tanpa melompat (*zero hard cut*).
- **State Management:** `zustand` (ringan, mendukung *transient subscription* di `useFrame` tanpa memicu re-render React 60x/detik!)
- **Data Validation & Charts:** `zod` (validasi skema build-time & runtime) + lightweight SVG Radar Chart kustom (tanpa bloat library chart besar)
- **Testing:** `vitest` + `@testing-library/react` + `playwright`

### Arsitektur Persistent Single-Canvas & Scene Director

```mermaid
flowchart TD
    RootLayout["/[locale]/layout.tsx"] --> Store["Zustand StageStore (scene, processId, stageProgress 0..1, terroirId, depthMode, reducedMotion, renderTier)"]
    RootLayout --> PersistentCanvas["Persistent WebGL Canvas (position: fixed, inset: 0, z-0)"]
    RootLayout --> UIOverlay["Route Content & Editorial HUD Overlay (z-10, pointer-events selective)"]

    PersistentCanvas --> Director["Camera & Lighting Director (damped useFrame choreography)"]
    PersistentCanvas --> HeroRig["Hero Cherry & Ambient Particles Rig"]
    PersistentCanvas --> GlobeRig["3D Terroir Globe Rig (Coffee Belt + Latitude x Elevation + 45+ Pins)"]
    PersistentCanvas --> ProcessRig["Modular 3D Process Rig (Cherry Cross-Section + Vessel/Gas/UV/Drying Shaders)"]
    PersistentCanvas --> PerfMonitor["FPS & WebGL Context Guard (Auto Lite Mode Trigger)"]

    UIOverlay --> LandingHUD["Hero Landing Overlay"]
    UIOverlay --> GlobeHUD["Terroir Wine-Atlas Drawer"]
    UIOverlay --> ProcessHUD["6-Stage Scrollytelling Scrubber + Lab Mode Panel"]
    UIOverlay --> CompareHUD["Side-by-Side Comparator (Split Stage + Radar + Lab Diff)"]
```

### Desain Modular 3D Process Pipeline (22 Metode Tanpa Duplikasi Aset)
Setiap proses kopi direpresentasikan sebagai konfigurasi **6 Tahap Standar (`stageIndex: 0..5`)** yang menggerakkan *shader uniforms* dan *sub-meshes* modular berikut:

| Modul Visual 3D | Parameter Data yang Menggerakkan | Contoh Proses yang Memakai |
| :--- | :--- | :--- |
| **1. Cherry & Anatomy Cross-Section** | `skinState` (`intact` \| `depulped` \| `split`), `mucilageCoverage` (`0..1`), `mucilageColor`, `parchmentState` (`intact` \| `wet-hulled` \| `removed`), `beanMoistureColor` | Semua 22 proses (morph berkelanjutan dari merah matang → *mucilage* lengket → *parchment* → *green bean*) |
| **2. Atmosphere & Vessel Shell** | `vesselType` (`open-air` \| `concrete-tank` \| `sealed-steel` \| `barrel`), `gasMode` (`o2-ambient` \| `anoxic-sealed` \| `co2-flush` \| `n2-flush`), `pressurePulse` (`0..1`) | *Washed, Double Washed, Anoxic, Double Anoxic, Carbonic Maceration, Nitro* |
| **3. Light & Thermal Field** | `lightEnv` (`sunlight` \| `shaded` \| `dark-room-uv-zero`), `thermalState` (`ambient` \| `cryo-ice` \| `warm-ferment` \| `thermal-shock-cold`) | *Dark Room Fermentation & Drying, Cryo-Maceration, Thermal Shock* |
| **4. Microbial & Substrate Particles** | `microbeOverlay` (`wild` \| `lab-lactic` \| `yeast` \| `koji-mycelium`), `liquidMedium` (`none` \| `clean-water` \| `hydro-submerged` \| `mosto` \| `osmotic-syrup`), `adjunctType` (`none` \| `co-ferment-botanical` \| `post-infusion`) | *Lactic, Yeast, Koji, Hydro Honey, Mosto, Co-Ferment, Infused* |
| **5. Drying & Hulling Surface** | `dryingMethod` (`raised-bed` \| `patio` \| `dark-room-rack` \| `monsoon-warehouse` \| `osmotic`), `moisturePct` (`65% → 11%`), `hullTiming` (`dry-11pct` \| `wet-32pct`) | *Natural, Honey, Dark Room Drying, Wet-Hulled/Giling Basah, Monsooned* |

### Aturan Transisi Berkelanjutan (*Continuous Motion Invariants*)
1. **Damped Camera Transitions:** Perpindahan antar `scene` (`hero` → `globe` → `process` → `compare`) menginterpolasi `camera.position`, `camera.target`, `fov`, dan `lightingPreset` dengan *damping* ~0.12–0.18s (tidak pernah *instant snap* kecuali saat `reducedMotion === true`).
2. **Scrub-Driven Morphing (`0.00` → `1.00`):** Di *3D Process Explorer*, posisi scroll atau geseran *scrubber* menghasilkan nilai kontinu `stageProgress ∈ [0, 1]` yang dipetakan ke 6 tahap (`0..5`). Perubahan warna kulit, ketebalan *mucilage*, intensitas partikel gas/mikroba, dan penyusutan kadar air terjadi **kontinu di setiap frame**, bukan loncatan kaku per tombol.
3. **Subtle Ambient Life:** Bahkan saat pengguna diam membaca panel *Lab Mode*, objek 3D mempertahankan gerak organik lembut (rotasi lambat, gelembung $CO_2$/$N_2$ perlahan naik, kilau cahaya editorial lembut) agar web selalu terasa "hidup".

---

## 3. Domain Model & Canonical Contracts

Semua file data disimpan di `src/data/` (`processes.json`, `terroirs.json`, `glossary.json`) dan divalidasi oleh skema Zod di `src/domain/schemas.ts`.

```ts
// src/domain/types.ts

export type Locale = 'en' | 'id';
export type DepthMode = 'explorer' | 'lab';
export type ActiveScene = 'hero' | 'globe' | 'process' | 'compare' | 'about';
export type RenderTier = '3d-high' | '3d-balanced' | 'lite-2d';

export interface BilingualText {
  en: string;
  id: string;
}

export type ProcessFamily =
  | 'classic-regional'
  | 'atmosphere-light'
  | 'physical-stress'
  | 'microbiological'
  | 'substrate-flavor';

export type MacroRegion =
  | 'africa'
  | 'north-central-caribbean'
  | 'south-america'
  | 'asia-pacific'
  | 'middle-east';

export interface SensoryVector {
  acidity: number;          // 1..10
  sweetness: number;        // 1..10
  body: number;             // 1..10
  clarity: number;          // 1..10
  aromaticIntensity: number;// 1..10
  fermentComplexity: number;// 1..10
}

export interface StageVisualConfig {
  skinState: 'intact' | 'depulped' | 'split';
  mucilageCoverage: number; // 0..1
  parchmentState: 'intact' | 'wet-hulled' | 'removed';
  vesselType: 'open-air' | 'concrete-tank' | 'sealed-steel' | 'barrel' | 'dark-chamber';
  gasMode: 'o2-ambient' | 'anoxic-sealed' | 'co2-flush' | 'n2-flush';
  lightEnv: 'sunlight' | 'shaded' | 'dark-room-uv-zero';
  thermalState: 'ambient' | 'cryo-ice' | 'warm-ferment' | 'thermal-shock-cold';
  microbeOverlay: 'wild' | 'lab-lactic' | 'yeast' | 'koji-mycelium' | 'none';
  liquidMedium: 'none' | 'clean-water' | 'hydro-submerged' | 'mosto' | 'osmotic-syrup';
  adjunctType: 'none' | 'co-ferment-botanical' | 'post-infusion';
  dryingMethod: 'none' | 'raised-bed' | 'patio' | 'dark-room-rack' | 'monsoon-warehouse' | 'osmotic';
  targetMoisturePct: number; // e.g., 65 -> 32 -> 11
}

export interface ProcessStage {
  index: 0 | 1 | 2 | 3 | 4 | 5;
  key: 'harvest' | 'pretreatment' | 'fermentation' | 'post-ferment' | 'drying' | 'hulling';
  title: BilingualText;
  explorerSummary: BilingualText;
  labDetails: {
    biochemicalNote: BilingualText;
    tempCelsiusRange?: [number, number];
    durationHoursRange?: [number, number];
    phRange?: [number, number];
    brixRange?: [number, number];
    waterActivityRange?: [number, number]; // a_w
    dominantMicrobes?: string[];
    defectRisk: BilingualText;
  };
  sensoryDelta: Partial<SensoryVector>;
  visual: StageVisualConfig;
}

export interface CoffeeProcess {
  id: string; // slug, e.g., 'dark-room-fermentation', 'anoxic-natural', 'co-fermentation'
  family: ProcessFamily;
  tier: 'hero-3d' | 'modular-3d';
  name: BilingualText;
  aliases: string[]; // e.g. ['Anaerobic Natural'] for 'anoxic-natural'
  tagline: BilingualText;
  scientificClarification?: BilingualText; // e.g. Anoxic vs Anaerobic, Co-Ferment vs Infused
  sensoryProfile: SensoryVector;
  labOverview: {
    oxygenState: BilingualText;
    uvExposure: BilingualText;
    typicalDurationHours: [number, number];
    typicalTempCelsius: [number, number];
    targetMoisturePct: [number, number];
    targetWaterActivity: [number, number];
    keyMicrobes: string[];
    citations: string[];
  };
  stages: [ProcessStage, ProcessStage, ProcessStage, ProcessStage, ProcessStage, ProcessStage];
  notableTerroirIds: string[];
}

export interface MicroTerroir {
  id: string; // e.g., 'us-california-santa-barbara', 'id-aceh-gayo', 'co-quindio-cauca'
  countryCode: string; // ISO-3166 alpha-2
  countryName: BilingualText;
  regionName: BilingualText;
  macroRegion: MacroRegion;
  editorialTier: 'tier-1-deep' | 'tier-2-summary';
  coordinates: { lat: number; lng: number };
  elevationMasl: [number, number];
  latitudeBand: 'equatorial' | 'tropical' | 'subtropical-edge';
  latitudeElevationNote: BilingualText; // Explains Latitude x Elevation effect
  soilGeology: BilingualText;
  microclimate: BilingualText;
  keyVarietals: string[];
  sensoryProfile: SensoryVector;
  explorerSummary: BilingualText;
  labMicrobiotaNote?: BilingualText; // Required when editorialTier === 'tier-1-deep'
  signatureProcessIds: string[];
}
```

### Deep-Link URL & State Contract
- **Routes:**
  - `/[locale]` → Hero Landing (`scene: 'hero'`)
  - `/[locale]/terroir` & `/[locale]/terroir/[terroirId]` → 3D Terroir Globe (`scene: 'globe'`)
  - `/[locale]/process/[processId]` → 3D Process Explorer (`scene: 'process'`)
  - `/[locale]/compare` → Side-by-Side Comparator (`scene: 'compare'`)
  - `/[locale]/about` → Researcher & Methodology (`scene: 'about'`)
- **Query Params Contract:**
  - `?mode=lab|explorer` (mengaktifkan & menyinkronkan *Dual-Layer Depth*)
  - `?stage=0..5` (langsung membuka tahap spesifik pada Process Explorer)
  - `?fromTerroir=<terroirId>` (menjaga tautan balik kontekstual ke Terroir Globe)
  - `?a=<processId>&b=<processId>` (pada `/[locale]/compare`)

---

## 4. User Stories & Acceptance Criteria

### US-1 · Continuous Hybrid Exploration (Hero → Globe → Process)
- **Given** pengguna berada di `/id`, **When** pengguna mengklik *Jelajahi Terroir 3D* → memilih pin *Santa Barbara, California (34°N)* → mengklik proses *Anoxic Natural*, **Then** kanvas WebGL tidak pernah di-*unmount*, kamera bertransisi mulus dari Hero → koordinat California → *3D Process Explorer* dengan *badge* konteks asal *Santa Barbara, California* aktif.

### US-2 · Continuous 6-Stage Cherry-to-Green-Bean Scrubbing
- **Given** pengguna berada di `/en/process/dark-room-fermentation`, **When** pengguna menggulir halaman atau menggeser *timeline scrubber* dari 0% ke 100%, **Then** `stageProgress` berinterpolasi kontinu melewati 6 tahap (*Harvest → Pre-Treatment → Dark Room Anoxic Fermentation → Resting → Dark Room Drying → Hulling*), lingkungan 3D menggelap tanpa radiasi UV pada tahap fermentasi/pengeringan, dan radar profil sensori terbarui secara halus.

### US-3 · Context-Preserving Dual-Layer Toggle (`Explorer` ↔ `Lab Mode`)
- **Given** pengguna berada di Tahap 3 (*Fermentation*) pada `co-fermentation` di `Explorer Mode`, **When** pengguna mengklik toggle **Lab Mode**, **Then** tampilan tetap di Tahap 3 dan sudut kamera 3D tidak ter-reset, panel parameter ilmiah (*Brix, pH, suhu, durasi, mikroba, klarifikasi Co-Ferment vs Infused*) muncul, dan preferensi `lab` bertahan saat berpindah ke `compare` atau `terroir`.

### US-4 · Side-by-Side Process Comparator
- **Given** pengguna membuka `/en/compare?a=co-fermentation&b=infused-coffee&mode=lab`, **When** halaman selesai dimuat, **Then** sistem menampilkan *stage-by-stage diff* yang menyoroti perbedaan titik intervensi (di dalam tangki fermentasi vs pasca-fermentasi), overlay radar sensori dua warna, dan tabel selisih parameter *Lab Mode*. Jika kedua pilihan identik (`a === b`), UI menampilkan peringatan ringan dan menyarankan pasangan pembanding yang bermakna.

### US-5 · Bilingual Parity Without Context Loss
- **Given** pengguna berada di `/id/compare?a=anoxic-natural&b=carbonic-maceration&mode=lab`, **When** pengguna mengubah bahasa ke `EN`, **Then** URL berpindah ke `/en/compare?a=anoxic-natural&b=carbonic-maceration&mode=lab`, seluruh teks UI dan data ilmiah berubah ke Bahasa Inggris, dan tidak ada nilai `undefined` atau string kosong.

### US-6 · Performance Guardrail, Reduced Motion & Lite Visual Mode Fallback
- **Given** perangkat pengguna tidak mendukung WebGL, mengalami `webglcontextlost`, atau *rolling average FPS* < 15 selama 4 detik berturut-turut, **When** *PerfMonitor* mendeteksi kondisi tersebut, **Then** sistem otomatis beralih ke `renderTier = 'lite-2d'` (ilustrasi 2D 6-tahap interaktif + peta SVG *Coffee Belt* 2D) tanpa *blank screen*, sambil tetap menyediakan tombol manual bagi pengguna untuk mencoba kembali mode 3D.
- **Given** sistem operasi pengguna mengaktifkan `prefers-reduced-motion: reduce`, **Then** rotasi *ambient* dimatikan dan transisi kamera menggunakan *short cross-fade* non-vestibular.

---

## 5. Test Seams & Verification Strategy (TDD-Ready)

Setiap fitur dibangun dengan *test seams* yang jelas agar logika domain, integritas data ilmiah, dan transisi state bisa diuji cepat tanpa bergantung pada GPU fisik:

| Layer | Test Seam / Target | Tool | Fokus Verifikasi |
| :--- | :--- | :--- | :--- |
| **1. Data & Scientific Integrity** | `src/data/*.json` + `src/domain/schemas.ts` | Vitest | Validasi 100% skema Zod untuk 22 proses & 45+ micro-terroir; **uji paritas bilingual EN/ID** (zero empty string); uji integritas referensi (`notableTerroirIds` & `signatureProcessIds` valid, tidak ada *broken slug*); uji setiap `tier-1-deep` terroir wajib punya `labMicrobiotaNote`. |
| **2. Pure Domain & Motion Math** | `src/domain/comparator.ts`, `src/domain/stageInterpolation.ts`, `src/domain/deepLink.ts` | Vitest | Uji kalkulasi *stage diff* antar 2 proses, interpolasi kontinu `stageProgress (0..1)` ke indeks tahap & warna/moisture, serta round-trip *serialize/deserialize* query params deep-link. |
| **3. UI, Mode & Bilingual State** | `src/components/**`, `src/store/stageStore.ts` | Vitest + React Testing Library | Uji toggle `Explorer ↔ Lab Mode` tidak me-reset `stageIndex`; uji pergantian bahasa `EN ↔ ID` menjaga query params; uji fallback UI saat `renderTier === 'lite-2d'`. |
| **4. End-to-End & WebGL Guardrails** | `tests/e2e/*.spec.ts` | Playwright | Uji alur Hero → Globe → Process → Comparator (memastikan elemen `<canvas>` tetap 1 instance / *zero unmount* antar rute); uji simulasi `prefers-reduced-motion`; uji simulasi WebGL disabled → otomatis tampil **Lite Visual Mode** dengan 0 console error; uji responsivitas mobile (< 768px). |

---

## 6. Blast Radius, Folder Structure & Performance Budgets

Proyek ini adalah aplikasi *greenfield*. Struktur direktori yang direkomendasikan:

```text
src/
├── app/
│   ├── [locale]/
│   │   ├── layout.tsx          # Mounts PersistentStageCanvas + Header + Lenis
│   │   ├── page.tsx            # Hero Landing Overlay
│   │   ├── terroir/[[...slug]]/page.tsx
│   │   ├── process/[id]/page.tsx
│   │   ├── compare/page.tsx
│   │   └── about/page.tsx
├── domain/
│   ├── types.ts                # Canonical interfaces
│   ├── schemas.ts              # Zod validators
│   ├── stageInterpolation.ts   # Pure continuous morph math
│   ├── comparator.ts           # Pure 2-process diff logic
│   └── deepLink.ts             # URL state serializer/parser
├── data/
│   ├── processes.json          # 22 processes (5 families, EN/ID)
│   ├── terroirs.json           # 28+ countries, 45+ micro-terroirs (EN/ID)
│   └── glossary.json           # Interactive coffee science terms (EN/ID)
├── store/
│   └── stageStore.ts           # Zustand store (transient-safe for 3D useFrame)
├── scene/
│   ├── PersistentStageCanvas.tsx
│   ├── CameraDirector.tsx      # Damped continuous camera choreography
│   ├── GlobeScene.tsx          # 3D Terroir Globe + Coffee Belt + Pins
│   ├── ProcessScene.tsx        # Modular 6-stage Cherry-to-Bean 3D rig
│   ├── shaders/                # GLSL mucilage, anoxic gas, UV shield, drying
│   └── PerfMonitor.tsx         # FPS watchdog & WebGL context-loss fallback
└── components/
    ├── hud/                    # Mode toggle, locale switch, scrubber, share
    ├── terroir/                # Wine-atlas drawer & Latitude x Elevation badge
    ├── compare/                # Stage diff, SVG radar overlay, Lab diff table
    └── lite/                   # 2D Interactive SVG fallback (Lite Visual Mode)
```

### Performance & Asset Budgets
- **Initial JS + 3D Core Payload:** ≤ 350 KB gzipped (lazy-load modul Comparator & aset glTF per kebutuhan).
- **3D Geometry Assets:** Kompresi Draco/Meshopt, total aset awal (Hero Cherry + Globe) **≤ 1,5 MB**, gunakan *procedural geometry + custom shaders* untuk partikel gas/cairan/ruang gelap agar ultra-ringan.
- **Target Runtime:** LCP ≤ 3,0 dtk (4G), ≥ 60 FPS desktop / ≥ 30 FPS mobile modern, 0% *blank screen* lewat auto *Lite Mode*.
