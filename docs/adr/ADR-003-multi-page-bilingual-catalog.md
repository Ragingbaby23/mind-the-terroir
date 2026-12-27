# ADR-003: Multi-page bilingual catalogue

> **Date:** `2026-12-27`  
> **Status:** `PROPOSED` (the owner approved the design; the merge to `main` is not approved yet)  
> **Owner / Author:** `Owner / Claude`  
> **Related Milestone / Spec:** `Catalogue redesign`

## 1. Context
The catalogue was one HTML file holding roasted and green coffee. The owner asked for a new design with a terroir globe, a separate green coffee page, one page per roastery with an analysis, English and Indonesian, and more roasteries.

## 2. Decision
1. `site/generate.py` writes a folder, `site/dist/`, which is ignored by git. English is at the root and Indonesian under `id/`. All links are relative.
2. Rows are rendered on the server. `site/assets/catalog.js` only filters, sorts and pages them, so the list works without JavaScript.
3. `data/roaster_profiles.json` holds hand-written facts. A machine always has a source and a status: `official`, `founder`, `reported`, `past` or `unknown`. The build stops if a roastery in `beans.json` has no profile.
4. The analysis is counted from listed coffees. Luna also uses its archive (`data/roaster_history.json`) because its menu is small.
5. Terraform and The Espresso Lab have no product API we can use, so their public pages are parsed. A failed run keeps the previous data.
6. `scripts/deploy_pages.sh` publishes the folder to `gh-pages` without changing the checkout. The workflow and `update_all.sh` share it.

## 3. Alternatives Considered
| Option | Pros | Cons | Why Rejected / Chosen |
| :--- | :--- | :--- | :--- |
| **Static Python pages (chosen)** | Keeps the current build and hosting, works without JavaScript | Generator owns the layout | Smallest change that meets the request |
| **Move the catalogue to Next.js with the Atlas** | One codebase | Large rewrite, Atlas is not public yet | Can be revisited when the Atlas opens |

## 4. Consequences & Invariants
- `site/index.html`, `site/app.js` and `site/styles.css` are removed. The last two were not used by the old build.
- The dark theme of the old page is not part of the new design.
- Product photos load from each shop, lazily and without a referrer. If one fails, the first letter of the coffee is shown. The Espresso Lab refuses automated browsers (HTTP 403), so its photos still need a check on a real phone. The green coffee data has no photos.
- HTML parsing can break when a shop changes its page. The log then shows a warning and the old data stays.
- Captain George and Mobydick are profiles only, until a readable shop page is found.
- `site/assets/globe.js` is a build of `site/src/globe.js`.
- Invariant: never name a roasting machine without a source and a status.
