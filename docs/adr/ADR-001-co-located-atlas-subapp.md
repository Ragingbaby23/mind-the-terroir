# ADR-001: Co-Locate 3D Atlas as Isolated `atlas/` Next.js Sub-App

> **Date:** `2026-12-02`  
> **Status:** `ACCEPTED`  
> **Owner / Author:** `Owner + Coordinator`  
> **Related Milestone / Spec:** `M1 · docs/prd/SPEC-v1.md`

---

## 1. Context
`mind-the-terroir` already runs a production daily static catalog (`site/generate.py` → `site/index.html` deployed to GitHub Pages via `scripts/update_all.sh`) and a Python AI Sommelier (`ai/`). The new **Mind the Terroir 3D Process & Terroir Atlas** requires Next.js App Router, TypeScript, Three.js / React Three Fiber, Tailwind CSS, and Vitest.

## 2. Decision
We will place the Next.js 3D Atlas in a self-contained `atlas/` sub-directory with its own `package.json`, `src/`, and `tests/`, leaving `site/`, `data/`, `scripts/`, and `ai/` untouched.

## 3. Alternatives Considered
| Option | Pros | Cons | Why Rejected / Chosen |
| :--- | :--- | :--- | :--- |
| **A: `atlas/` sub-app (Chosen)** | Zero risk to daily cron `update_all.sh`; clean Node/Python separation; independent Vercel deploy | Paths prefixed with `atlas/` | **Chosen** by owner for safety and modularity |
| **B: Next.js at repo root** | Matches `SPEC-v1.md` root paths literally | Mixes `node_modules` / `package.json` with Python root | Rejected to keep root clean |
| **C: Replace `site/` completely** | Single web app | Breaks existing GitHub Pages cron pipeline | Rejected for v1 |

## 4. Consequences & Invariants
- **Positive:** Daily roaster scraping & GitHub Pages deployment continue uninterrupted.
- **Invariant:** All 3D Atlas commands run from `atlas/`; agents must NOT modify `scripts/update_all.sh` or break `site/index.html` during Atlas work.
