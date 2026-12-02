# Mind the Terroir — PRD & Planning Package (v1)

Dokumen perencanaan produk untuk **Mind the Terroir** (*Global Coffee Process & Terroir 3D Atlas* — Bilingual EN/ID, Dual-Layer Explorer/Lab Mode, Full-Web Continuous Animation).

## Daftar Dokumen
1. **[PRD v1 — Mind the Terroir](./PRD-v1-mind-the-terroir.md)** — Visi produk, persona, metrik sukses & guardrail, Non-Goals v1, *functional requirements* (`P0`–`P2`), dan **Workflow Tahap-Tahap Pembuatan (Tahap 0–6)**.
2. **[Taksonomi Proses & Peta Terroir Global](./taxonomy-v1.md)** — 22 metode fermentasi kopi (5 keluarga mekanisme: *Classic, Anoxic/Dark Room/CM/Nitro, Physical Stress, LAB/Yeast/Koji, Mosto/Co-Ferment/Infused*) dan 28+ negara / 45+ *micro-terroir* lintas 5 kawasan (termasuk farm USA & prinsip *Latitude × Elevation*).
3. **[Technical Specification (`SPEC v1`)](./SPEC-v1.md)** — Arsitektur *Persistent Single WebGL Canvas*, *Modular 3D Process Pipeline*, kontrak TypeScript/Zod, `Given / When / Then` *acceptance criteria*, dan *Test Seams* untuk TDD.
4. **[Vertical Tracer-Bullet Tickets (`T1`–`T9`)](./TICKETS-v1.md)** — Breakdown 9 tiket vertikal dalam DAG bebas siklus lengkap dengan *failing test* pertama dan perintah verifikasi.
5. **[Milestones & Task Roadmap (`M0`–`M5`)](./MILESTONES-v1.md)** — Pembagian 6 milestone fase pembangunan lengkap dengan checklist task (`M0.1`–`M5.5`) dan *exit gate* verifikasi.

## Status Workflow
- **M0 (Tahap 0–1 · PRD, Taksonomi, SPEC & Tickets):** Selesai (`Locked v1`)
- **M1 (Tahap 2 · Walking Skeleton & 3D Vertical Slice `T1`–`T2`):** Selesai di `atlas/` pada branch `feat/3d-atlas-t1-t2`
- **M2 (Tahap 3A · 3D Terroir Globe & Continuous Camera `T3`–`T4`):** Siap dikerjakan berikutnya
