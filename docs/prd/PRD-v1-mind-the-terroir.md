# PRD v1: Mind the Terroir — Global Coffee Process & Terroir 3D Atlas

> **Status:** Locked v1 (Disetujui — Masuk Tahap 1 `to-spec` & `to-tickets`)  
> **Brand / Project Name:** Mind the Terroir  
> **Author / Domain Lead:** Coffee Researcher (10 Tahun Riset Fermentasi Kopi)  
> **Arah Visual & Motion:** Hybrid Editorial-Botanical 3D + **Full-Web Continuous Animation** (*Persistent Single WebGL Canvas*)  
> **Bahasa Publikasi Produk:** Bilingual — English (EN) & Bahasa Indonesia (ID)  
> **Model Akses v1:** 100% Open-Access Curated Editorial Atlas (tanpa login/paywall)

---

## 1. Executive Summary (TL;DR)

Pengetahuan tentang proses pascapanen kopi—dari metode klasik (*washed, natural, honey*) hingga fermentasi eksperimental (*anaerobic, carbonic maceration, infused, co-ferment*)—serta keterkaitannya dengan **terroir** saat ini tersebar dalam artikel teks yang kaku, infografis statis, atau paper ilmiah yang sulit dicerna. Kami membangun **website 3D interaktif** berbasis riset fermentasi 10 tahun yang memadukan **3D Terroir Globe** (ala *wine atlas*) dan **3D Cherry-to-Green-Bean Process Explorer** dalam pengalaman *Dual-Layer* (visual intuitif di permukaan + **Lab / Researcher Mode** untuk detail biokimia). Target v1 adalah menjadi referensi visual global berbahasa Inggris & Indonesia yang memukau, membangun otoritas ilmiah di industri kopi spesialti, sekaligus memudahkan publik maupun profesional membandingkan proses kopi secara ilmiah dan interaktif.

---

## 2. Problem Statement & Evidence

### Masalah Utama
1. **Kesenjangan visual dalam memahami fermentasi kopi:** Transformasi dari *coffee cherry* → *mucilage* → fermentasi mikroba → *drying* → *green bean* terjadi di dalam lapisan anatomi buah dan tangki tertutup. Penjelasan teks/2D gagal memberi pemahaman intuitif atas apa yang benar-benar terjadi secara fisik dan biokimia.
2. **Kebingungan terminologi proses modern:** Ledakan tren *anaerobic, carbonic maceration, thermal shock, yeast-inoculated, co-ferment,* dan *infused* menciptakan tumpang tindih istilah (mis. publik dan bahkan sebagian pelaku industri sering menyamakan *co-ferment* dengan *infused*).
3. **Terroir masih jarang dipetakan setara dunia wine:** Di dunia *wine*, hubungan antara elevasi, jenis tanah, mikroklimat, varietas, dan profil sensori dipetakan secara sistematis (*terroir*). Di kopi, narasi terroir sering terpisah dari narasi proses pascapanen—padahal rasa akhir di cangkir adalah interaksi keduanya.
4. **Dilema kedalaman informasi:** Sumber edukasi populer terlalu dangkal bagi *roaster/Q-grader*, sedangkan jurnal ilmiah terlalu teknis dan tidak visual bagi pecinta kopi umum.

### Keunggulan Strategis (Unfair Advantage)
- **10 Tahun Riset Fermentasi Primer:** Taksonomi, parameter (Brix, pH, suhu, mikroba, durasi, kadar air), dan pemisahan tegas antara *classic*, *controlled fermentation*, *co-ferment*, dan *infused* bersumber dari pengalaman riset langsung, bukan kompilasi ulang artikel dangkal.
- **Representasi Terroir Global + Nusantara:** Memposisikan terroir Indonesia (Gayo, Kintamani, Flores, Toraja) sejajar dengan tolok ukur dunia (Ethiopia, Colombia, Panama, Kenya, Costa Rica) dengan standar ilmiah yang sama.

---

## 3. Target Personas & Pengalaman Dual-Layer

| Persona | Profil & Kebutuhan | Mode Utama | "Aha! Moment" yang Diharapkan |
| :--- | :--- | :--- | :--- |
| **A. Curious Coffee Enthusiast** *(Primary)* | Home brewer, penikmat specialty coffee, mahasiswa/publik yang sering melihat label *"Anaerobic Co-Ferment Peach"* atau *"Honey Process"* di kemasan kopi tapi tidak paham artinya. | **Explorer Mode** *(Default)* | Menggeser tahap 3D *cherry* → *green bean* dan langsung paham visual mengapa *Natural*, *Washed*, dan *Co-Ferment* menghasilkan rasa yang sangat berbeda. |
| **B. Specialty Coffee Professional** *(Primary)* | Roaster, barista, Q-grader, green bean buyer, dan edukator yang butuh taksonomi akurat, pembeda tegas antar metode, dan acuan terroir. | **Lab / Researcher Mode** | Mengaktifkan toggle Lab Mode lalu memakai **Side-by-Side Comparator** untuk membandingkan kurva pH, peran mikroba (LAB/yeast), substrat, dan profil sensori antara dua proses. |
| **C. Industry Partner / Organizer** *(Secondary)* | Penyelenggara coffee expo, akademi kopi, roastery, dan brand yang mencari kolaborator riset/konsultan fermentasi. | Explorer + Lab + About Researcher | Terkesan dengan kredibilitas riset 10 tahun dan kualitas presentasi visual, lalu menghubungi peneliti untuk kolaborasi/konsultasi. |

---

## 4. Goals, Success Metrics & Guardrails

| Kategori | Metrik | Baseline (v1 Launch) | Target (90 Hari Pasca-Launch) | Cara Pengukuran |
| :--- | :--- | :--- | :--- | :--- |
| **North Star Metric** | **Deep Exploration Rate** — % sesi yang menjelajahi minimal 1 proses 3D sampai tahap *green bean* **ATAU** menggunakan *Side-by-Side Comparator* | N/A (Produk baru) | **≥ 35%** dari total sesi unik | Event analytics (tanpa cookie invasif, mis. Plausible/PostHog) |
| **Engagement** | **Average Session Duration** pada halaman *3D Process Explorer* & *Globe* | N/A | **≥ 3 menit 30 detik** | Web analytics |
| **Dual-Layer Adoption** | **Lab Mode Activation Rate** — % pengunjung yang mencoba toggle *Lab / Researcher Mode* | N/A | **≥ 25%** dari sesi eksplorasi | Event toggle `lab_mode_on` |
| **Authority & Virality** | **Organic Share & Deep-Link Clicks** (share kartu proses/komparasi/terroir) + inbound inquiry kolaborasi | N/A | **≥ 500** share/backlink komunitas kopi & **≥ 10** inbound inquiry relevan | UTM / referral + form kontak |
| **Guardrail (Performa)** | **Initial Load (LCP) & 3D Frame Rate** | — | LCP **≤ 3,0 detik** (4G/desktop), **≥ 30 FPS** di mobile modern; **0% blank screen** di device non-WebGL (fallback aktif) | Real User Monitoring (RUM) + Lighthouse |
| **Guardrail (Kualitas)** | **Bilingual & Scientific Parity** | — | **100%** entri proses & terroir v1 tersedia utuh di EN & ID tanpa istilah terpotong/mistranslated | QA checklist sebelum rilis |

---

## 5. Explicit Non-Goals (Out of Scope untuk v1)

Untuk menjaga fokus kualitas visual 3D dan akurasi ilmiah di v1, hal-hal berikut **secara sadar TIDAK dibangun di v1**:
1. **Tidak ada akun pengguna, login, profil, atau *User-Generated Content* (UGC):** Seluruh konten v1 adalah *100% Curated Editorial Atlas*. (Form pengusulan proses oleh komunitas masuk kandidat v2).
2. **Tidak ada paywall, langganan berbayar, atau integrasi billing:** Seluruh fitur termasuk *Lab Mode* terbuka gratis di v1.
3. **Tidak ada "Terroir × Process Predictive Flavor Simulator" otomatis:** Memprediksi profil rasa dari sembarang kombinasi acak *Terroir + Varietas + Proses* membutuhkan matriks data eksperimen lintas kombinasi yang besar—dimasukkan ke **roadmap v2**.
4. **Tidak ada *Virtual Walk-Through* 3D fasilitas pabrik/washing station ala game:** Pengalaman 3D difokuskan pada **Globe Terroir** dan **Anatomi Cherry-to-Bean + Tahapan Fermentasi** agar ringan di browser & tajam secara edukatif.
5. **Tidak mengejar ensiklopedia seluruh micro-lot dunia di hari pertama:** v1 fokus pada **22 proses dalam 5 keluarga mekanisme** (dengan 12–14 proses hero 3D penuh + sisanya memakai *modular 3D stage templates*) dan **28+ negara / 45+ micro-terroir lintas 5 kawasan** (dengan 15–18 *flagship micro-terroir* ber-Lab Mode penuh di launch v1 dan sisanya *Terroir Summary Card* yang siap diperkaya bertahap).
6. **Tidak ada fitur e-commerce / marketplace jual-beli green bean atau roasted coffee.**

---

## 6. Cakupan Taksonomi & Data Awal v1 (Curated Seed)

> Rincian penuh mekanisme biokimia, parameter, dan tabel tiap micro-terroir per negara tersedia di dokumen pendamping: [mind-the-terroir-taxonomy-v1.md](./taxonomy-v1.md).

### A. 22 Proses Kopi dalam 5 Keluarga Mekanisme *(Modular 3D Pipeline)*
1. **Classic & Traditional Regional (7):** *Fully Washed, Kenyan Double Washed (72h Soak), Natural, Honey/Pulped Natural (White→Black), Precision Semi-Washed, Wet-Hulled (Giling Basah), Monsooned*.
2. **Atmosphere, Gas & Light-Controlled (7):** ***Anoxic Fermentation*** *(dibedakan secara ilmiah dari buzzword "Anaerobic")*, *Double Anoxic/Double Anaerobic, Carbonic Maceration ($CO_2$), Nitro ($N_2$-Flushed), **Dark Room Fermentation & Drying** (bebas UV + kontrol suhu), Extended/Oxidized, Hydro Honey/Hydrofermentation*.
3. **Physical Stress & Cellular Disruption (3):** *Thermal Shock, Cryo-Maceration, Osmotic Dehydration*.
4. **Microbiological & Inoculation-Driven (3):** *Lactic Fermentation (LAB), Yeast/Wine-Yeast Inoculated, Koji Fermentation (Aspergillus oryzae)*.
5. **Substrate, Liquid Medium & Flavor-Added (2+):** *Mosto Fermentation, Co-Fermentation* — **dipisahkan secara tegas dari *Infused Coffee*** berdasarkan ada/tidaknya metabolisme mikroba bersama.

### B. 5 Kawasan · 28+ Negara · 45+ Micro-Terroir Dunia *(Pendekatan Wine Appellation)*
- **Afrika (8 negara):** Ethiopia (*Yirgacheffe, Sidama, Guji, Harrar*), Kenya (*Nyeri & Kirinyaga*), Uganda (*Mount Elgon/Bugisu, Rwenzori*), Tanzania (*Kilimanjaro/Arusha, Mbeya*), Rwanda (*Nyamasheke, Gakenke*), Burundi (*Kayanza, Ngozi*), DR Congo (*North & South Kivu*), Malawi (*Misuku Hills*).
- **Amerika Utara, Tengah & Karibia (9 negara/wilayah — termasuk farm USA):** **USA** (*California — Santa Barbara/Goleta [34°N]; Hawaii — Kona & Kaʻū; Puerto Rico — Yauco*), Jamaica (*Blue Mountains*), Mexico (*Chiapas, Oaxaca, Veracruz*), Guatemala (*Antigua [vulkanik] vs Huehuetenango [limestone]*), Honduras (*Santa Bárbara, Marcala*), El Salvador (*Santa Ana*), Nicaragua (*Jinotega, Nueva Segovia*), Costa Rica (*Tarrazú, West Valley*), Panama (*Boquete, Volcán — kabut Bajareque*).
- **Amerika Selatan & Andes (5 negara):** Colombia (*Huila, Quindío & Cauca [episentrum eksperimental], Nariño*), Brazil (*Cerrado Mineiro/Sul de Minas, Mantiqueira de Minas*), Ecuador (*Pichincha/Loja*), Peru (*Cajamarca/Cusco*), Bolivia (*Caranavi*).
- **Asia-Pasifik & Nusantara (9 negara):** Indonesia (*Gayo, Kintamani, Flores Bajawa, Toraja/Enrekang, Java Highlands, Kerinci*), Taiwan (*Alishan*), China (*Yunnan*), Thailand (*Chiang Mai/Chiang Rai*), Vietnam (*Da Lat*), India (*Chikmagalur & Malabar*), Timor-Leste (*Ermera/Maubisse*), Papua New Guinea (*Wahgi Valley*), Australia (*Atherton Tablelands*).
- **Timur Tengah (1 negara):** Yemen (*Haraz & Bani Mattar — dry-farming ekstrem*).

**Atribut Standar Setiap Micro-Terroir:** **Elevasi × Garis Lintang (*Latitude × Elevation*)** (menjelaskan mengapa farm 150–365 mdpl di California 34°N tetap menghasilkan pematangan lambat layaknya 1.800 mdpl di ekuator), geologi tanah (*Andosol, Nitisol, Red Kikuyu, Lithosol, Oxisol, Pumice, Limestone*), mikroklimat, varietas dominan, karakter mikrobiota & tradisi proses lokal, serta *signature sensory profile*.

---

## 7. User Journeys & Functional Requirements

### Arsitektur Alur Pengguna (Hybrid Entry)

```mermaid
flowchart LR
    Landing["Landing Page 3D Hero"] --> Choice{"Pilih Pintu Masuk"}
    Choice --> Globe["3D Terroir Globe"]
    Choice --> Explorer["3D Process Explorer"]
    Choice --> Compare["Side-by-Side Comparator"]

    Globe --> RegionCard["Kartu Terroir (Wine-Style)"]
    RegionCard -->|"Klik Proses Khas Daerah"| Explorer

    Explorer --> Scrubber["3D Stage Scrubber (Cherry -> Green Bean)"]
    Scrubber <-->|"Toggle Tanpa Reset Posisi"| DualMode["Explorer Mode <-> Lab Mode"]
    Explorer -->|"Bandingkan Proses Ini"| Compare
    Explorer -->|"Lihat Terroir Terkait"| Globe
```

---

### `[P0 Must-Have]` Functional Requirements

#### FR-1 · Hybrid Landing, Estetika Visual 3D & Animasi Berkelanjutan (*Continuous Motion*)
- **Deskripsi:** Website dibangun sebagai **pengalaman 3D *full-viewport* dengan animasi berkelanjutan** berbasis satu *Persistent WebGL Canvas* (tidak ada perpindahan halaman patah/reload). Gaya visual menggunakan **Hybrid Editorial-Botanical** (proporsi anatomi *cherry/biji* & topografi globe akurat secara ilmiah, dengan pencahayaan editorial bersih, *shader* organik, dan kontras tinggi agar memukau sekaligus tetap ≥ 30 FPS di mobile). Pengguna bisa masuk dari 2 pintu utama yang setara (**Jelajahi Terroir 3D** atau **Jelajahi Proses 3D**) plus akses cepat ke **Bandingkan Proses**, dengan transisi kamera dan *morph* objek yang mengalir mulus antar-tampilan.
- **Acceptance Criteria:**
  - *Given* pengguna membuka beranda website, *When* halaman selesai dimuat, *Then* pengguna melihat panggung 3D *full-viewport* dengan animasi *ambient* halus (*floating cherry* / partikel aromatik) serta 2 CTA utama (*Explore Terroir Globe* & *Explore Coffee Processes*), navigasi *Comparator*, dan pengalih bahasa `EN | ID`.
  - *Given* pengguna berpindah dari Landing → *3D Terroir Globe* → detail satu terroir (mis. Huila, Colombia) → *3D Process Explorer* (mis. *Co-Fermentation*), *When* transisi terjadi, *Then* kanvas WebGL tetap aktif tanpa berkedip (*zero unmount*), kamera terbang dan objek bertransformasi secara berkelanjutan (*smooth damped transition*), dan konteks referensi terroir tetap tertaut.
  - *Given* perangkat pengguna mengaktifkan `prefers-reduced-motion`, *Then* transisi kamera otomatis disederhanakan menjadi perpindahan cepat/cross-fade tanpa gerakan berlebih.

#### FR-2 · 3D Interactive Terroir Globe
- **Deskripsi:** Bola dunia 3D interaktif yang menampilkan *Coffee Belt + Subtropical Edges*, mencakup **28+ negara penghasil dan 45+ *micro-terroir / appellation*** lintas 5 kawasan (Afrika, Amerika Utara/Tengah/Karibia termasuk USA, Amerika Selatan, Asia-Pasifik, Timur Tengah), lengkap dengan filter kawasan/karakter rasa dan kartu profil terroir bergaya *wine atlas*.
- **Acceptance Criteria:**
  - *Given* pengguna berada di *3D Terroir Globe*, *When* pengguna memutar/zoom globe dan mengklik satu negara atau pin *micro-terroir* (mis. Santa Barbara California, Mount Elgon Uganda, Huehuetenango Guatemala, atau Gayo Highlands), *Then* kamera 3D bergerak halus (*smooth focus*) ke koordinat tersebut dan membuka panel terroir berisi **Elevasi × Garis Lintang**, geologi tanah, mikroklimat, varietas utama, radar profil rasa khas, dan daftar proses yang berkembang di daerah tersebut.
  - *Given* pengguna berada di *Lab Mode* saat membuka kartu terroir, *Then* panel menampilkan catatan tambahan tentang dinamika mikrobiota lokal / tantangan kelembapan pascapanen daerah tersebut.

#### FR-3 · 3D Cherry-to-Green-Bean Process Explorer
- **Deskripsi:** Visualisasi 3D interaktif per tahapan transformasi kopi dari buah segar (*ripe cherry*) hingga biji hijau (*green bean*) untuk 22 proses dalam 5 keluarga mekanisme (12–14 proses hero 3D penuh + template modular 3D untuk variasinya).
- **Tahapan Standar yang Dapat Di-scrub/Di-scroll:**
  1. *Harvest & Cherry Selection* (tingkat kematangan / Brix)
  2. *Pre-Treatment / Depulping* (utuh vs kupas kulit vs *mechanical mucilage* vs *cryo-maceration*)
  3. *Fermentation / Infusion Phase* (aerobik, **anoksik** / tangki kedap $O_2$, *double anoxic*, $CO_2$ *carbonic maceration*, $N_2$ *nitro*, **dark room** bebas UV, inokulasi *LAB / yeast / koji*, *mosto*, atau substrat *co-ferment*)
  4. *Washing / Resting / Thermal Shock / Osmotic Phase* (jika berlaku pada proses terpilih)
  5. *Drying* (*raised bed / patio / dark room drying / mechanical*, perubahan warna & kadar air)
  6. *Hulling & Green Bean Output* (tampilan fisik *parchment*, *wet-hulled*, & *green bean* + profil sensori akhir)
- **Acceptance Criteria:**
  - *Given* pengguna memilih satu proses (mis. *Dark Room Fermentation* atau *Carbonic Maceration*), *When* pengguna menggeser *timeline scrubber* atau menggulir (*scrollytelling*) dari Tahap 1 ke Tahap 6, *Then* model 3D (irisan anatomi *cherry*/lapisan *mucilage*/lingkungan tangki/ruang gelap/biji) bertransisi secara halus sesuai tahap tersebut, disertai narasi singkat dan perubahan indikator profil sensori (*Acidity, Sweetness, Body, Clarity, Funk/Ferment Intensity*).
  - *Given* pengguna memutar atau memperbesar model 3D (*orbit/zoom*) di tahap mana pun, *Then* model merespons interaksi pointer/touch secara halus dengan batas zoom aman agar objek tidak keluar layar.

#### FR-4 · Dual-Layer Progressive Depth (`Explorer Mode` ↔ `Lab / Researcher Mode`)
- **Deskripsi:** Toggle global yang mengubah kedalaman konten secara instan tanpa memindahkan pengguna dari halaman atau tahap 3D yang sedang dilihat.
- **Isi Explorer Mode (Default):** Bahasa mudah dipahami, analogi visual, highlight profil rasa utama, dan poin pembeda kunci.
- **Isi Lab / Researcher Mode:**
  - Parameter kuantitatif tipikal: rentang Brix awal, kurva/target pH, suhu fermentasi (°C), durasi (jam/hari), kondisi atmosfer/cahaya (aerobik/anoksik/$CO_2$/$N_2$/bebas UV), target kadar air (*moisture %*) & aktivitas air ($a_w$).
  - Dinamika biokimia & mikroba: peran *yeast*, *Lactic Acid Bacteria (LAB)*, *Acetic Acid Bacteria (AAB)*, kapang *Aspergillus oryzae (Koji)*, pembentukan *esters/organic acids*, dan risiko *over-fermentation / defect*.
  - Catatan peneliti & sitasi/referensi riset (termasuk klarifikasi terminologi *Anoxic vs Anaerobic* dan *Co-Ferment vs Infused*).
- **Acceptance Criteria:**
  - *Given* pengguna berada di Tahap 3 (*Fermentation*) pada proses *Co-Fermentation* dalam *Explorer Mode*, *When* pengguna mengaktifkan toggle **Lab Mode**, *Then* halaman tetap berada di Tahap 3 tanpa reload, dan panel data ilmiah (pH, suhu, mikroba, jenis substrat, risiko defek, dan catatan riset) langsung muncul.
  - *Given* pengguna beralih ke proses lain atau ke *Comparator*, *Then* preferensi *Explorer/Lab Mode* tetap terjaga selama sesi berlangsung.

#### FR-5 · Side-by-Side Process Comparator
- **Deskripsi:** Fitur perbandingan berdampingan untuk 2 proses mana pun dari 22 proses v1 agar pengguna memahami perbedaan mendasarnya secara cepat (mis. *Anoxic vs Carbonic Maceration*, *Dark Room vs Sun-Dried Natural*, atau *Co-Fermentation vs Infused*).
- **Acceptance Criteria:**
  - *Given* pengguna membuka *Comparator* dan memilih Proses A (*Co-Fermentation*) dan Proses B (*Infused Coffee*), *When* perbandingan dimuat, *Then* sistem menampilkan:
    1. Perbandingan alur tahapan berdampingan (*stage-by-stage diff*) yang menyoroti titik perbedaannya.
    2. Overlay grafik radar profil sensori (*Acidity, Sweetness, Body, Clarity, Aromatic Intensity, Ferment Complexity*).
    3. Ringkasan "Perbedaan Kunci" (*Explorer Mode*) dan tabel perbandingan parameter fermentasi (*Lab Mode*).
  - *Given* pengguna menggunakan layar mobile (lebar < 768px), *Then* tampilan komparasi beradaptasi rapi (stacked/tabbed sync view) tanpa tabel terpotong horizontal.

#### FR-6 · Bilingual Full-Parity (English & Bahasa Indonesia)
- **Deskripsi:** Seluruh antarmuka, narasi proses, profil terroir, istilah glosarium, dan catatan *Lab Mode* tersedia dalam bahasa Inggris (`EN`) dan Bahasa Indonesia (`ID`).
- **Acceptance Criteria:**
  - *Given* pengguna mengklik pengalih bahasa `EN / ID` di halaman mana pun, *When* bahasa diubah, *Then* seluruh teks UI dan konten berubah ke bahasa target tanpa kehilangan halaman/tahap/komparasi yang sedang dibuka, dan URL mencerminkan locale (`/en/...` atau `/id/...`) agar ramah SEO dan bisa dibagikan.

---

### `[P1 Should-Have]` Functional Requirements

#### FR-7 · Graceful 3D Degradation & Mobile Optimization
- **Acceptance Criteria:**
  - *Given* pengguna membuka website dari perangkat dengan WebGL nonaktif atau GPU sangat lemah (FPS < 15 secara konsisten), *When* halaman mendeteksi keterbatasan rendering, *Then* sistem otomatis menawarkan/beralih ke **Lite Visual Mode** (ilustrasi 2D interaktif beresolusi tinggi + peta terroir 2D) sehingga 100% konten edukasi & *Lab Mode* tetap dapat diakses tanpa crash.

#### FR-8 · Deep-Link Sharing & Halaman Profil Peneliti
- **Acceptance Criteria:**
  - *Given* pengguna mengklik tombol "Share" saat berada di perbandingan *Anaerobic Washed vs Thermal Shock* dalam *Lab Mode*, *Then* sistem menyalin URL deep-link (mis. `/en/compare?a=anaerobic-washed&b=thermal-shock&mode=lab`) yang saat dibuka orang lain langsung menampilkan kondisi persis sama.
  - Website memiliki halaman **About & Methodology** yang menjelaskan latar belakang riset 10 tahun peneliti, kerangka taksonomi fermentasi yang dipakai, serta kontak untuk kolaborasi/konsultasi.

---

### `[P2 Nice-to-Have]` Functional Requirements

#### FR-9 · Interactive Coffee Science Glossary Tooltips
- Istilah kunci seperti *mucilage, Brix, anaerobic, carbonic maceration, mosto, water activity ($a_w$),* dan *esters* dapat diklik/di-hover untuk memunculkan definisi ringkas bilingual tanpa keluar dari layar 3D.

---

## 8. Edge Cases, Technical Risks & Open Questions

### Risiko & Mitigasi Utama
| Risiko | Dampak | Rencana Mitigasi |
| :--- | :--- | :--- |
| **Ukuran aset 3D terlalu berat** | Waktu muat lambat, pengguna mobile langsung keluar sebelum lihat 3D | Gunakan aset glTF terkompresi (Draco/Meshopt), *procedural/shader transitions* untuk lapisan *mucilage*/cairan, *lazy loading* per proses, dan **Lite Mode** fallback. |
| **Perdebatan terminologi di komunitas kopi** | Profesional kopi bisa memperdebatkan definisi *Thermal Shock*, *Infused*, atau *Co-Ferment* | Cantumkan **"Researcher's Taxonomy & Methodology Note"** secara transparan di *Lab Mode* & halaman *About*, menjelaskan dasar ilmiah klasifikasi yang digunakan. |
| **Keterbacaan istilah ilmiah dalam Bahasa Indonesia** | Terjemahan harfiah justru membingungkan barista/roaster Indonesia | Tetapkan panduan editorial bilingual: pertahankan istilah industri universal (*mucilage, washed, anaerobic, co-ferment, raised bed*) dengan penjelasan natural dalam Bahasa Indonesia. |
| **Skalabilitas penambahan proses/terroir pasca-v1** | Peneliti kesulitan menambah proses baru jika konten di-hardcode di kode 3D | Pisahkan data konten (skema JSON/CMS terstruktur untuk teks EN/ID, parameter Lab, profil sensori) dari mesin visualisasi 3D berbasis *reusable stage templates*. |

### Keputusan Estetika & Motion Terkunci (Tahap 0 Selesai)
- **Brand:** **Mind the Terroir**
- **Estetika 3D:** **Hybrid Editorial-Botanical** (anatomi ilmiah presisi + pencahayaan & *shader* editorial modern).
- **Arsitektur Motion:** **Full-Web Continuous Animation** (*Persistent Single WebGL Canvas*, *damped inertial scroll*, kamera *fly-to* & *stage morphing* tanpa putus antar-halaman, plus *guardrail* `prefers-reduced-motion` & *Lite Mode*).

---

## 9. Workflow & Tahap-Tahap Pembuatan Produk *(End-to-End Delivery)*

Agar pembuatan **Mind the Terroir** berjalan terstruktur dari riset ilmiah hingga rilis publik tanpa tersesat di kompleksitas 3D, berikut workflow tahap demi tahapnya:

```mermaid
flowchart LR
    T0["Tahap 0: Lock PRD & Taksonomi (DONE)"] --> T1["Tahap 1: Tech Spec & Tickets"]
    T1 --> T2["Tahap 2: 3D Vertical Slice Prototype"]
    T2 --> T3["Tahap 3: Core Platform & Comparator"]
    T3 --> T4["Tahap 4: Kurasi Konten Bilingual EN/ID"]
    T4 --> T5["Tahap 5: QA WebGL, Lite Mode & Launch"]
    T5 --> T6["Tahap 6: Iterasi v2 (Flavor Simulator & UGC)"]
```

| Tahap | Fokus Utama | Deliverable Utama | Kriteria Selesai (*Exit Gate*) |
| :--- | :--- | :--- | :--- |
| **Tahap 0 · PRD & Riset Taksonomi** *(Selesai)* | Mengunci ruang lingkup v1, 22 metode proses, peta terroir global 5 kawasan, dan arah estetika Hybrid + Continuous Animation. | PRD v1 disetujui + Dokumen Taksonomi & Terroir final. | Seluruh keputusan inti terkunci oleh Domain Lead. |
| **Tahap 1 · Spesifikasi Teknis & Skema Data (`to-spec` & `to-tickets`)** *(Selesai)* | Merancang arsitektur frontend/WebGL (Next.js + R3F *Persistent Canvas*), desain modular aset 3D, skema JSON bilingual (`processes.json` & `terroirs.json`), serta breakdown tiket kerja vertikal. | [mind-the-terroir-spec.md](./SPEC-v1.md) & [mind-the-terroir-tickets.md](./TICKETS-v1.md). | Skema data & kontrak test seam tervalidasi untuk *Explorer/Lab Mode* (EN & ID) dan animasi berkelanjutan. |
| **Tahap 2 · 3D Vertical Slice Prototype** | Membangun prototipe 3D end-to-end untuk **1 proses klasik (*Washed*) + 1 proses eksperimental (*Dark Room / Anoxic*) + 3D Globe awal** untuk menguji kualitas visual & FPS di desktop dan mobile. | Prototipe web interaktif yang bisa diuji klik/scrub/orbit di HP & laptop. | Visual disetujui peneliti; FPS mobile ≥ 30; ukuran aset 3D terkendali. |
| **Tahap 3 · Pengembangan Fitur Inti v1** | Membangun **3D Terroir Globe** (28+ negara / 45+ micro-terroir), **3D Process Explorer** (22 proses berbasis modul 3D), toggle **Dual-Layer Lab Mode**, **Side-by-Side Comparator**, routing bilingual `/en` & `/id`, dan *deep-link sharing*. | Aplikasi *staging* lengkap seluruh fitur `[P0]` & `[P1]`. | Semua *Acceptance Criteria* FR-1 s/d FR-8 lulus pengujian fungsional. |
| **Tahap 4 · Kurasi & Audit Ilmiah Konten (EN & ID)** | Pengisian penuh parameter fermentasi (*Brix, pH, suhu, durasi, mikroba, $a_w$*), catatan riset 10 tahun, profil terroir Tier-1 & Tier-2, serta *proofreading* istilah ilmiah EN & ID. | Database konten v1 terverifikasi 100% oleh Coffee Researcher. | 0 kontradiksi ilmiah (terutama *Anoxic vs Anaerobic* & *Co-Ferment vs Infused*); 100% paritas EN/ID. |
| **Tahap 5 · QA Performa, Lite Mode & Public Launch** | Uji performa (Lighthouse, 4G load, perangkat WebGL lemah → *Lite Mode* fallback), SEO bilingual, analytics tanpa cookie invasif, halaman *About & Methodology*, lalu rilis publik. | Website **Mind the Terroir** live di domain produksi. | LCP ≤ 3,0 dtk, 0% *blank screen* di fallback, seluruh deep-link & analytics terverifikasi. |
| **Tahap 6 · Post-Launch & Roadmap v2** | Evaluasi metrik 90 hari (*Deep Exploration Rate* & *Lab Mode Adoption*), lalu ekspansi ke *Terroir × Process Flavor Simulator*, *Verified Producer Submissions*, dan pendalaman *Lab Mode* untuk micro-terroir Tier-2. | Laporan evaluasi 90 hari & PRD v2. | Keputusan fitur v2 berbasis data perilaku pengguna nyata. |
