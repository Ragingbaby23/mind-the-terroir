/* Mind the Terroir — Client Application */
(() => {
  "use strict";

  const PAGE_SIZE = 24;
  const MAX_COMPARE = 4;
  const SAVED_KEY = "mtt_saved_v1";

  const dataEl = document.getElementById("catalog-data");
  if (!dataEl) return;
  const DATA = JSON.parse(dataEl.textContent);
  const ITEMS = DATA.items || [];
  const ROASTERS_META = DATA.roasters || {};
  const ITEM_BY_ID = new Map(ITEMS.map((it) => [it.id, it]));

  const FLAVORS = [
    "Floral",
    "Citrus",
    "Stone Fruit",
    "Berry",
    "Tropical",
    "Chocolate & Nut",
    "Tea & Spice",
  ];

  // ---------- Persistent State ----------
  function loadSaved() {
    try {
      const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || "[]");
      return new Set(Array.isArray(raw) ? raw.filter((id) => ITEM_BY_ID.has(id)) : []);
    } catch {
      return new Set();
    }
  }

  function persistSaved() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...state.saved]));
    } catch {
      // ignore storage quota errors
    }
  }

  const state = {
    sec: "all", // all | roasted | green
    roaster: "all",
    origin: "all",
    process: "all",
    price: "all", // all | u15 | 15-30 | 30-60 | 60p
    status: "all", // all | new | in_stock | scored
    flavor: "",
    q: "",
    sort: "default",
    view: "grid", // grid | table
    limit: PAGE_SIZE,
    saved: loadSaved(),
    compare: [],
    activeDetailId: null,
  };

  // ---------- DOM Refs ----------
  const el = {
    rosterRail: document.getElementById("roster-rail"),
    secBtns: [...document.querySelectorAll("[data-sec-btn]")],
    viewBtns: [...document.querySelectorAll("[data-view-btn]")],
    statBtns: [...document.querySelectorAll("[data-stat-action]")],
    search: document.getElementById("q"),
    searchClear: document.getElementById("q-clear"),
    searchKbd: document.getElementById("q-kbd"),
    origin: document.getElementById("f-origin"),
    process: document.getElementById("f-process"),
    price: document.getElementById("f-price"),
    status: document.getElementById("f-status"),
    sort: document.getElementById("f-sort"),
    flavorRail: document.getElementById("flavor-rail"),
    resultsCount: document.getElementById("results-count"),
    activeTags: document.getElementById("active-tags"),
    stage: document.getElementById("catalog-output"),
    pager: document.getElementById("pager"),
    btnSaved: document.getElementById("btn-saved"),
    savedCount: document.getElementById("saved-count"),
    btnCompareTop: document.getElementById("btn-compare-top"),
    compareCountTop: document.getElementById("compare-count-top"),
    compareTray: document.getElementById("compare-tray"),
    compareTrayCount: document.getElementById("compare-tray-count"),
    btnOpenCompare: document.getElementById("btn-open-compare"),
    btnClearCompare: document.getElementById("btn-clear-compare"),
    backdrop: document.getElementById("backdrop"),
    detailDrawer: document.getElementById("detail-drawer"),
    detailBody: document.getElementById("detail-body"),
    detailFoot: document.getElementById("detail-foot"),
    savedDrawer: document.getElementById("saved-drawer"),
    savedBody: document.getElementById("saved-body"),
    btnCopySaved: document.getElementById("btn-copy-saved"),
    btnClearSaved: document.getElementById("btn-clear-saved"),
    compareModal: document.getElementById("compare-modal"),
    compareBody: document.getElementById("compare-body"),
  };

  // ---------- Helpers ----------
  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function iconBookmark(filled) {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="${
      filled ? "currentColor" : "none"
    }" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>`;
  }

  function iconCompare() {
    return `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>`;
  }

  function iconExternal() {
    return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path><polyline points="15 3 21 3 21 9"></polyline><line x1="10" y1="14" x2="21" y2="3"></line></svg>`;
  }

  // ---------- URL Query Sync ----------
  function hydrateFromUrl() {
    const p = new URLSearchParams(window.location.search);
    if (["all", "roasted", "green"].includes(p.get("sec"))) state.sec = p.get("sec");
    if (p.get("roaster")) state.roaster = p.get("roaster");
    if (p.get("origin")) state.origin = p.get("origin");
    if (p.get("process")) state.process = p.get("process");
    if (["all", "u15", "15-30", "30-60", "60p"].includes(p.get("price"))) state.price = p.get("price");
    if (["all", "new", "in_stock", "scored"].includes(p.get("status"))) state.status = p.get("status");
    if (p.get("flavor")) state.flavor = p.get("flavor");
    if (p.get("q")) state.q = p.get("q");
    if (["default", "new", "price-up", "price-down", "score", "name"].includes(p.get("sort"))) {
      state.sort = p.get("sort");
    }
    if (["grid", "table"].includes(p.get("view"))) state.view = p.get("view");
  }

  function syncToUrl() {
    const p = new URLSearchParams();
    if (state.sec !== "all") p.set("sec", state.sec);
    if (state.roaster !== "all") p.set("roaster", state.roaster);
    if (state.origin !== "all") p.set("origin", state.origin);
    if (state.process !== "all") p.set("process", state.process);
    if (state.price !== "all") p.set("price", state.price);
    if (state.status !== "all") p.set("status", state.status);
    if (state.flavor) p.set("flavor", state.flavor);
    if (state.q.trim()) p.set("q", state.q.trim());
    if (state.sort !== "default") p.set("sort", state.sort);
    if (state.view !== "grid") p.set("view", state.view);
    const qs = p.toString();
    const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    window.history.replaceState(null, "", url);
  }

  // ---------- Filtering & Sorting ----------
  function matchesPrice(item) {
    if (state.price === "all") return true;
    const p = item.price_usd;
    if (p == null) return false;
    if (state.price === "u15") return p < 15;
    if (state.price === "15-30") return p >= 15 && p <= 30;
    if (state.price === "30-60") return p > 30 && p <= 60;
    if (state.price === "60p") return p > 60;
    return true;
  }

  function getFiltered() {
    const query = state.q.trim().toLowerCase();
    const terms = query ? query.split(/\s+/).filter(Boolean) : [];

    const out = ITEMS.filter((it) => {
      if (state.sec !== "all" && it.sec !== state.sec) return false;
      if (state.roaster !== "all" && it.roaster !== state.roaster) return false;
      if (state.origin !== "all" && it.origin !== state.origin) return false;
      if (state.process !== "all" && it.process_group !== state.process) return false;
      if (!matchesPrice(it)) return false;
      if (state.status === "new" && !it.is_new) return false;
      if (state.status === "in_stock" && it.sold_out) return false;
      if (state.status === "scored" && it.score == null) return false;
      if (state.flavor && !(it.flavors || []).includes(state.flavor)) return false;
      if (terms.length) {
        for (const t of terms) {
          if (!it.search.includes(t)) return false;
        }
      }
      return true;
    });

    const m = state.sort;
    if (m === "name") {
      out.sort((a, b) => a.name.localeCompare(b.name));
    } else if (m === "price-up") {
      out.sort((a, b) => (a.price_usd ?? Infinity) - (b.price_usd ?? Infinity) || a.idx - b.idx);
    } else if (m === "price-down") {
      out.sort((a, b) => (b.price_usd ?? -Infinity) - (a.price_usd ?? -Infinity) || a.idx - b.idx);
    } else if (m === "score") {
      out.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.idx - b.idx);
    } else if (m === "new") {
      out.sort((a, b) => Number(b.is_new) - Number(a.is_new) || a.idx - b.idx);
    } else {
      out.sort((a, b) => a.idx - b.idx);
    }
    return out;
  }

  // ---------- Render Controls ----------
  function renderRoasterRail() {
    const counts = new Map();
    for (const it of ITEMS) {
      counts.set(it.roaster, (counts.get(it.roaster) || 0) + 1);
    }
    const order = DATA.roaster_order || [...counts.keys()];

    let html = `<button type="button" class="roster-pill ${
      state.roaster === "all" ? "active" : ""
    }" data-roster="all">All Sources <span class="pill-count">${ITEMS.length}</span></button>`;

    for (const name of order) {
      const count = counts.get(name) || 0;
      if (!count) continue;
      const meta = ROASTERS_META[name] || {};
      const isGreen = meta.type === "green";
      const active = state.roaster === name ? "active" : "";
      const loc = meta.short_loc ? `<span class="roster-loc">${esc(meta.short_loc)}</span>` : "";
      html += `<button type="button" class="roster-pill ${active}" data-roster="${esc(name)}">
        <span class="roster-dot ${isGreen ? "green" : ""}"></span>
        <span>${esc(name)}</span>${loc}
        <span class="pill-count">${count}</span>
      </button>`;
    }
    el.rosterRail.innerHTML = html;
  }

  function renderFlavorRail() {
    let html = `<span class="flavor-label">Flavor</span>`;
    for (const fl of FLAVORS) {
      const active = state.flavor === fl ? "active" : "";
      html += `<button type="button" class="chip ${active}" data-flavor="${esc(fl)}">${esc(fl)}</button>`;
    }
    el.flavorRail.innerHTML = html;
  }

  function syncControlUI() {
    el.secBtns.forEach((b) => {
      b.classList.toggle("active", b.dataset.secBtn === state.sec);
      b.setAttribute("aria-pressed", String(b.dataset.secBtn === state.sec));
    });
    el.viewBtns.forEach((b) => {
      b.classList.toggle("active", b.dataset.viewBtn === state.view);
      b.setAttribute("aria-pressed", String(b.dataset.viewBtn === state.view));
    });
    if (el.search.value !== state.q) el.search.value = state.q;
    const hasQ = state.q.length > 0;
    el.searchClear.classList.toggle("visible", hasQ);
    el.searchKbd.style.display = hasQ ? "none" : "";

    el.origin.value = state.origin;
    el.process.value = state.process;
    el.price.value = state.price;
    el.status.value = state.status;
    el.sort.value = state.sort;

    renderRoasterRail();
    renderFlavorRail();
  }

  function renderActiveTags(total) {
    const tags = [];
    if (state.sec !== "all") tags.push({ key: "sec", label: `Type: ${state.sec}` });
    if (state.roaster !== "all") tags.push({ key: "roaster", label: `Roaster: ${state.roaster}` });
    if (state.origin !== "all") tags.push({ key: "origin", label: `Origin: ${state.origin}` });
    if (state.process !== "all") tags.push({ key: "process", label: `Process: ${state.process}` });
    if (state.price !== "all") {
      const map = { u15: "Under $15", "15-30": "$15–$30", "30-60": "$30–$60", "60p": "$60+" };
      tags.push({ key: "price", label: `Price: ${map[state.price]}` });
    }
    if (state.status !== "all") {
      const map = { new: "New Drops", in_stock: "In Stock", scored: "Scored Only" };
      tags.push({ key: "status", label: map[state.status] });
    }
    if (state.flavor) tags.push({ key: "flavor", label: `Flavor: ${state.flavor}` });
    if (state.q.trim()) tags.push({ key: "q", label: `“${state.q.trim()}”` });

    const showing = Math.min(state.limit, total);
    el.resultsCount.textContent =
      total === ITEMS.length
        ? `Showing ${showing} of ${ITEMS.length} lots`
        : `Showing ${showing} of ${total} matching lots (from ${ITEMS.length})`;

    if (!tags.length) {
      el.activeTags.innerHTML = "";
      return;
    }

    el.activeTags.innerHTML =
      tags
        .map(
          (t) =>
            `<span class="active-tag">${esc(t.label)} <button type="button" data-clear-key="${t.key}" aria-label="Remove ${esc(t.label)}">&times;</button></span>`
        )
        .join("") +
      `<button type="button" class="btn btn-ghost btn-sm" data-reset-all>Reset all</button>`;
  }

  // ---------- Render Cards & Table ----------
  function renderCard(it) {
    const isSaved = state.saved.has(it.id);
    const isCompared = state.compare.includes(it.id);
    const notesHtml = (it.notes || [])
      .slice(0, 4)
      .map(
        (n) =>
          `<button type="button" class="note-tag" data-note-search="${esc(n)}">${esc(n)}</button>`
      )
      .join("");

    let topHtml = "";
    if (it.sec === "roasted") {
      const badges = [];
      if (it.is_new) badges.push(`<span class="badge badge-new">New</span>`);
      if (it.sold_out) badges.push(`<span class="badge badge-out">Sold Out</span>`);
      const imgTag = it.img
        ? `<img src="${esc(it.img)}" alt="${esc(it.name)}" loading="lazy" onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"><div class="card-media-fallback" style="display:none">${esc(it.roaster)}</div>`
        : `<div class="card-media-fallback">${esc(it.roaster)}</div>`;
      topHtml = `<div class="card-media" data-open-detail="${esc(it.id)}">
        ${badges.length ? `<div class="card-badges">${badges.join("")}</div>` : ""}
        ${imgTag}
      </div>`;
    } else {
      const scoreBadge =
        it.score != null
          ? `<span class="badge badge-score">${it.score.toFixed(1)} pts</span>`
          : "";
      const arr = it.arrival ? `<span class="green-arrival">${esc(it.arrival)}</span>` : "";
      topHtml = `<div class="green-band">
        <div class="green-band-left"><span class="badge badge-green">Green Lot</span>${scoreBadge}</div>
        ${arr}
      </div>`;
    }

    const priceSub =
      it.sec === "roasted" && it.currency !== "USD" && it.price_usd != null
        ? `<span class="card-price-sub">&approx; $${it.price_usd.toFixed(2)} USD</span>`
        : it.sec === "green" && it.price_usd != null
        ? `<span class="card-price-sub">unroasted / lb</span>`
        : "";

    return `<article class="bean-card ${it.sec === "green" ? "is-green" : ""} ${
      isCompared ? "is-compared" : ""
    }">
      ${topHtml}
      <div class="card-body">
        <div class="card-eyebrow">
          <span class="card-roaster">${esc(it.roaster)}</span>
          <span class="card-origin">${esc(it.origin)}</span>
        </div>
        <h3 class="card-title" data-open-detail="${esc(it.id)}">${esc(it.name)}</h3>
        ${it.process ? `<p class="card-process">${esc(it.process)}</p>` : ""}
        ${notesHtml ? `<div class="notes-list">${notesHtml}</div>` : ""}
        <div class="card-footer">
          <div class="card-price">${esc(it.price_label)}${priceSub}</div>
          <div class="card-actions">
            <button type="button" class="icon-btn ${isSaved ? "saved" : ""}" data-toggle-save="${esc(it.id)}" title="${isSaved ? "Remove from saved" : "Save bean"}" aria-label="${isSaved ? "Remove from saved" : "Save bean"}">${iconBookmark(isSaved)}</button>
            <button type="button" class="icon-btn ${isCompared ? "active" : ""}" data-toggle-compare="${esc(it.id)}" title="${isCompared ? "Remove from compare" : "Compare bean"}" aria-label="${isCompared ? "Remove from compare" : "Compare bean"}">${iconCompare()}</button>
            <a class="icon-btn" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" title="Open at ${esc(it.roaster)}" aria-label="Open ${esc(it.name)} at ${esc(it.roaster)}">${iconExternal()}</a>
          </div>
        </div>
      </div>
    </article>`;
  }

  function renderTable(slice) {
    const rows = slice
      .map((it) => {
        const isSaved = state.saved.has(it.id);
        const isCompared = state.compare.includes(it.id);
        const thumb =
          it.sec === "roasted" && it.img
            ? `<img class="tbl-thumb" src="${esc(it.img)}" alt="" loading="lazy">`
            : `<div class="tbl-thumb-green">${it.sec === "green" ? "GRN" : "RST"}</div>`;
        const badges = [
          it.is_new ? `<span class="badge badge-new">New</span>` : "",
          it.sold_out ? `<span class="badge badge-out">Out</span>` : "",
        ]
          .filter(Boolean)
          .join(" ");
        const notesText = (it.notes || []).slice(0, 4).join(" · ") || "—";
        const scoreCell =
          it.score != null
            ? `<span class="badge badge-score">${it.score.toFixed(1)}</span>`
            : `<span style="color:var(--text-muted)">—</span>`;

        return `<tr>
          <td>
            <div class="tbl-bean">
              ${thumb}
              <div>
                <div class="tbl-name" data-open-detail="${esc(it.id)}">${esc(it.name)} ${badges}</div>
                <div style="font-size:0.75rem;color:var(--text-muted)">${esc(it.sec === "green" ? "Green Lot" : "Roasted")}</div>
              </div>
            </div>
          </td>
          <td><strong>${esc(it.roaster)}</strong></td>
          <td>${esc(it.origin)}</td>
          <td>${esc(it.process || "—")}</td>
          <td style="max-width:240px;color:var(--text-secondary)">${esc(notesText)}</td>
          <td class="tbl-mono">${scoreCell}</td>
          <td class="tbl-mono"><strong>${esc(it.price_label)}</strong></td>
          <td>
            <div class="card-actions">
              <button type="button" class="icon-btn ${isSaved ? "saved" : ""}" data-toggle-save="${esc(it.id)}" title="Save">${iconBookmark(isSaved)}</button>
              <button type="button" class="icon-btn ${isCompared ? "active" : ""}" data-toggle-compare="${esc(it.id)}" title="Compare">${iconCompare()}</button>
              <a class="icon-btn" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer" title="Open at roaster">${iconExternal()}</a>
            </div>
          </td>
        </tr>`;
      })
      .join("");

    return `<div class="table-wrap"><table class="spec-table">
      <thead><tr>
        <th>Bean / Lot</th><th>Roaster</th><th>Origin</th><th>Process / Variety</th>
        <th>Tasting Notes</th><th>Score</th><th>Price</th><th>Actions</th>
      </tr></thead>
      <tbody>${rows}</tbody>
    </table></div>`;
  }

  function renderCatalog() {
    syncControlUI();
    syncToUrl();
    const list = getFiltered();
    renderActiveTags(list.length);

    if (!list.length) {
      el.stage.innerHTML = `<div class="empty-state">
        <h3>No matching lots found</h3>
        <p>Try broadening your search terms or clearing one of the active filters.</p>
        <button type="button" class="btn btn-primary" data-reset-all>Reset all filters</button>
      </div>`;
      el.pager.innerHTML = "";
      return;
    }

    const slice = list.slice(0, state.limit);
    if (state.view === "table") {
      el.stage.innerHTML = renderTable(slice);
    } else {
      el.stage.innerHTML = `<div class="cards-grid">${slice.map(renderCard).join("")}</div>`;
    }

    const remaining = list.length - slice.length;
    if (remaining > 0) {
      const nextStep = Math.min(PAGE_SIZE, remaining);
      el.pager.innerHTML = `
        <span class="pager-info">Showing ${slice.length} of ${list.length}</span>
        <button type="button" class="btn btn-primary" id="btn-load-more">Load ${nextStep} more</button>
        ${
          remaining > PAGE_SIZE
            ? `<button type="button" class="btn" id="btn-show-all">Show all ${list.length}</button>`
            : ""
        }
      `;
    } else {
      el.pager.innerHTML = `<span class="pager-info">End of list &middot; ${list.length} lots displayed</span>`;
    }
  }

  // ---------- Saved & Compare UI ----------
  function updateCounters() {
    el.savedCount.textContent = String(state.saved.size);
    el.compareCountTop.textContent = String(state.compare.length);
    el.compareTrayCount.textContent = `${state.compare.length} / ${MAX_COMPARE}`;
    el.compareTray.classList.toggle("visible", state.compare.length > 0);
    el.btnOpenCompare.disabled = state.compare.length < 2;
  }

  function toggleSave(id) {
    if (state.saved.has(id)) state.saved.delete(id);
    else state.saved.add(id);
    persistSaved();
    updateCounters();
    renderCatalog();
    if (el.savedDrawer.classList.contains("open")) renderSavedDrawer();
    if (state.activeDetailId === id && el.detailDrawer.classList.contains("open")) {
      openDetail(id);
    }
  }

  function toggleCompare(id) {
    const idx = state.compare.indexOf(id);
    if (idx >= 0) {
      state.compare.splice(idx, 1);
    } else {
      if (state.compare.length >= MAX_COMPARE) {
        state.compare.shift();
      }
      state.compare.push(id);
    }
    updateCounters();
    renderCatalog();
    if (el.compareModal.classList.contains("open")) renderCompareModal();
    if (state.activeDetailId === id && el.detailDrawer.classList.contains("open")) {
      openDetail(id);
    }
  }

  // ---------- Overlays (Detail / Saved / Compare) ----------
  function closeAllOverlays() {
    el.backdrop.classList.remove("open");
    el.detailDrawer.classList.remove("open");
    el.savedDrawer.classList.remove("open");
    el.compareModal.classList.remove("open");
    document.body.style.overflow = "";
    state.activeDetailId = null;
  }

  function openDetail(id) {
    const it = ITEM_BY_ID.get(id);
    if (!it) return;
    closeAllOverlays();
    state.activeDetailId = id;
    const meta = ROASTERS_META[it.roaster] || {};
    const isSaved = state.saved.has(id);
    const isCompared = state.compare.includes(id);

    const imgHtml =
      it.sec === "roasted" && it.img
        ? `<img class="detail-hero-img" src="${esc(it.img)}" alt="${esc(it.name)}">`
        : "";

    const notesHtml = (it.notes || []).length
      ? `<div style="margin-top:16px">
          <div class="spec-k" style="margin-bottom:8px">Tasting Notes</div>
          <div class="notes-list">${it.notes
            .map((n) => `<span class="note-tag">${esc(n)}</span>`)
            .join("")}</div>
        </div>`
      : "";

    el.detailBody.innerHTML = `
      ${imgHtml}
      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px">
        <span class="badge ${it.sec === "green" ? "badge-green" : "badge-roasted"}">${
      it.sec === "green" ? "Green Lot" : "Roasted Coffee"
    }</span>
        ${it.is_new ? `<span class="badge badge-new">New Drop</span>` : ""}
        ${it.sold_out ? `<span class="badge badge-out">Sold Out</span>` : ""}
        ${it.score != null ? `<span class="badge badge-score">${it.score.toFixed(1)} pts</span>` : ""}
      </div>
      <h3 class="detail-title">${esc(it.name)}</h3>
      <div style="color:var(--text-secondary);font-size:0.9rem">
        <strong>${esc(it.roaster)}</strong>${meta.location ? ` &middot; ${esc(meta.location)}` : ""}
      </div>
      <div class="spec-grid">
        <div class="spec-item"><span class="spec-k">Origin</span><span class="spec-v">${esc(it.origin)}</span></div>
        <div class="spec-item"><span class="spec-k">Process / Variety</span><span class="spec-v">${esc(it.process || "—")}</span></div>
        <div class="spec-item"><span class="spec-k">Price</span><span class="spec-v" style="font-family:var(--font-mono)">${esc(it.price_label)}${
      it.currency !== "USD" && it.price_usd != null ? ` (~$${it.price_usd.toFixed(2)})` : ""
    }</span></div>
        <div class="spec-item"><span class="spec-k">${it.sec === "green" ? "Arrival" : "Last Updated"}</span><span class="spec-v">${esc(it.arrival || it.updated || "—")}</span></div>
      </div>
      ${notesHtml}
    `;

    el.detailFoot.innerHTML = `
      <div style="display:flex;gap:8px">
        <button type="button" class="btn btn-sm ${isSaved ? "btn-primary" : ""}" data-toggle-save="${esc(id)}">${iconBookmark(isSaved)} ${isSaved ? "Saved" : "Save"}</button>
        <button type="button" class="btn btn-sm ${isCompared ? "btn-accent" : ""}" data-toggle-compare="${esc(id)}">${iconCompare()} ${isCompared ? "Comparing" : "Compare"}</button>
      </div>
      <a class="btn btn-primary btn-sm" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">View at Roaster ${iconExternal()}</a>
    `;

    el.backdrop.classList.add("open");
    el.detailDrawer.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function renderSavedDrawer() {
    const items = [...state.saved].map((id) => ITEM_BY_ID.get(id)).filter(Boolean);
    if (!items.length) {
      el.savedBody.innerHTML = `<div class="empty-state" style="padding:36px 16px">
        <h3>No saved lots yet</h3>
        <p>Tap the bookmark icon on any bean to keep a personal shortlist.</p>
      </div>`;
      return;
    }
    el.savedBody.innerHTML = items
      .map(
        (it) => `<div class="saved-item">
        <div>
          <div class="tbl-name" data-open-detail="${esc(it.id)}">${esc(it.name)}</div>
          <div style="font-size:0.78rem;color:var(--text-secondary)">${esc(it.roaster)} &middot; ${esc(it.origin)} &middot; <span style="font-family:var(--font-mono)">${esc(it.price_label)}</span></div>
        </div>
        <div class="card-actions">
          <button type="button" class="icon-btn ${state.compare.includes(it.id) ? "active" : ""}" data-toggle-compare="${esc(it.id)}" title="Compare">${iconCompare()}</button>
          <button type="button" class="icon-btn" data-toggle-save="${esc(it.id)}" title="Remove">&times;</button>
        </div>
      </div>`
      )
      .join("");
  }

  function openSavedDrawer() {
    closeAllOverlays();
    renderSavedDrawer();
    el.backdrop.classList.add("open");
    el.savedDrawer.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function renderCompareModal() {
    const items = state.compare.map((id) => ITEM_BY_ID.get(id)).filter(Boolean);
    if (!items.length) {
      el.compareBody.innerHTML = `<div class="empty-state"><h3>Select 2 to 4 lots to compare</h3><p>Use the chart icon on any card or table row to add it here.</p></div>`;
      return;
    }
    const cols = items
      .map(
        (it) => `<td>
        <div style="display:flex;justify-content:space-between;align-items:start;gap:8px;margin-bottom:8px">
          <span class="badge ${it.sec === "green" ? "badge-green" : "badge-roasted"}">${it.sec}</span>
          <button type="button" class="btn btn-ghost btn-sm" data-toggle-compare="${esc(it.id)}" aria-label="Remove">&times;</button>
        </div>
        ${
          it.img
            ? `<img src="${esc(it.img)}" alt="${esc(it.name)}" style="width:100%;aspect-ratio:4/3;object-fit:cover;border-radius:6px;margin-bottom:8px;border:1px solid var(--border)">`
            : ""
        }
        <div style="font-family:var(--font-serif);font-size:1.15rem;font-weight:500">${esc(it.name)}</div>
      </td>`
      )
      .join("");

    const row = (label, fn) =>
      `<tr><th>${label}</th>${items.map((it) => `<td>${fn(it)}</td>`).join("")}</tr>`;

    el.compareBody.innerHTML = `<div style="overflow-x:auto"><table class="compare-table">
      <tbody>
        <tr><th>Lot</th>${cols}</tr>
        ${row("Roaster", (it) => `<strong>${esc(it.roaster)}</strong>`)}
        ${row("Origin", (it) => esc(it.origin))}
        ${row("Process", (it) => esc(it.process || "—"))}
        ${row("Price", (it) => `<span class="tbl-mono"><strong>${esc(it.price_label)}</strong>${
          it.currency !== "USD" && it.price_usd != null
            ? `<br><span style="color:var(--text-muted);font-size:0.74rem">&approx; $${it.price_usd.toFixed(2)} USD</span>`
            : ""
        }</span>`)}
        ${row("Cupping Score", (it) =>
          it.score != null ? `<span class="badge badge-score">${it.score.toFixed(1)} pts</span>` : "—"
        )}
        ${row("Tasting Notes", (it) =>
          (it.notes || []).length
            ? `<div class="notes-list">${it.notes.map((n) => `<span class="note-tag">${esc(n)}</span>`).join("")}</div>`
            : "—"
        )}
        ${row("Link", (it) => `<a class="btn btn-primary btn-sm" href="${esc(it.url)}" target="_blank" rel="noopener noreferrer">Open ${iconExternal()}</a>`)}
      </tbody>
    </table></div>`;
  }

  function openCompareModal() {
    closeAllOverlays();
    renderCompareModal();
    el.backdrop.classList.add("open");
    el.compareModal.classList.add("open");
    document.body.style.overflow = "hidden";
  }

  function resetAllFilters() {
    state.sec = "all";
    state.roaster = "all";
    state.origin = "all";
    state.process = "all";
    state.price = "all";
    state.status = "all";
    state.flavor = "";
    state.q = "";
    state.sort = "default";
    state.limit = PAGE_SIZE;
    renderCatalog();
  }

  // ---------- Event Bindings ----------
  el.secBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      state.sec = btn.dataset.secBtn;
      state.limit = PAGE_SIZE;
      renderCatalog();
    })
  );

  el.viewBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      state.view = btn.dataset.viewBtn;
      renderCatalog();
    })
  );

  el.statBtns.forEach((btn) =>
    btn.addEventListener("click", () => {
      const act = btn.dataset.statAction;
      resetAllFilters();
      if (act === "roasted") state.sec = "roasted";
      else if (act === "green") state.sec = "green";
      else if (act === "new") {
        state.sec = "roasted";
        state.status = "new";
        state.sort = "new";
      }
      renderCatalog();
      document.getElementById("controls-anchor")?.scrollIntoView({ behavior: "smooth" });
    })
  );

  let searchTimer = null;
  el.search.addEventListener("input", () => {
    state.q = el.search.value;
    state.limit = PAGE_SIZE;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(renderCatalog, 90);
  });

  el.searchClear.addEventListener("click", () => {
    state.q = "";
    state.limit = PAGE_SIZE;
    renderCatalog();
    el.search.focus();
  });

  [
    [el.origin, "origin"],
    [el.process, "process"],
    [el.price, "price"],
    [el.status, "status"],
    [el.sort, "sort"],
  ].forEach(([node, key]) => {
    node.addEventListener("change", () => {
      state[key] = node.value;
      state.limit = PAGE_SIZE;
      renderCatalog();
    });
  });

  el.rosterRail.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-roster]");
    if (!btn) return;
    const val = btn.dataset.roster;
    state.roaster = state.roaster === val && val !== "all" ? "all" : val;
    state.limit = PAGE_SIZE;
    renderCatalog();
  });

  el.flavorRail.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-flavor]");
    if (!btn) return;
    const val = btn.dataset.flavor;
    state.flavor = state.flavor === val ? "" : val;
    state.limit = PAGE_SIZE;
    renderCatalog();
  });

  document.addEventListener("click", (e) => {
    const t = e.target;

    const resetBtn = t.closest("[data-reset-all]");
    if (resetBtn) {
      resetAllFilters();
      return;
    }

    const clearKey = t.closest("[data-clear-key]");
    if (clearKey) {
      const k = clearKey.dataset.clearKey;
      state[k] = k === "flavor" || k === "q" ? "" : "all";
      state.limit = PAGE_SIZE;
      renderCatalog();
      return;
    }

    const noteBtn = t.closest("[data-note-search]");
    if (noteBtn) {
      state.q = noteBtn.dataset.noteSearch;
      state.limit = PAGE_SIZE;
      renderCatalog();
      return;
    }

    const saveBtn = t.closest("[data-toggle-save]");
    if (saveBtn) {
      toggleSave(saveBtn.dataset.toggleSave);
      return;
    }

    const cmpBtn = t.closest("[data-toggle-compare]");
    if (cmpBtn) {
      toggleCompare(cmpBtn.dataset.toggleCompare);
      return;
    }

    const detailBtn = t.closest("[data-open-detail]");
    if (detailBtn) {
      openDetail(detailBtn.dataset.openDetail);
      return;
    }

    if (t.closest("#btn-load-more")) {
      state.limit += PAGE_SIZE;
      renderCatalog();
      return;
    }

    if (t.closest("#btn-show-all")) {
      state.limit = ITEMS.length;
      renderCatalog();
      return;
    }

    if (t.closest("[data-close-overlay]")) {
      closeAllOverlays();
    }
  });

  el.backdrop.addEventListener("click", closeAllOverlays);
  el.btnSaved.addEventListener("click", openSavedDrawer);
  el.btnCompareTop.addEventListener("click", openCompareModal);
  el.btnOpenCompare.addEventListener("click", openCompareModal);
  el.btnClearCompare.addEventListener("click", () => {
    state.compare = [];
    updateCounters();
    renderCatalog();
  });

  el.btnClearSaved.addEventListener("click", () => {
    state.saved.clear();
    persistSaved();
    updateCounters();
    renderSavedDrawer();
    renderCatalog();
  });

  el.btnCopySaved.addEventListener("click", async () => {
    const lines = [...state.saved]
      .map((id) => ITEM_BY_ID.get(id))
      .filter(Boolean)
      .map((it) => `- ${it.name} (${it.roaster}, ${it.origin}) — ${it.price_label} — ${it.url}`);
    if (!lines.length) return;
    try {
      await navigator.clipboard.writeText(lines.join("\n"));
      const orig = el.btnCopySaved.textContent;
      el.btnCopySaved.textContent = "Copied!";
      setTimeout(() => {
        el.btnCopySaved.textContent = orig;
      }, 1500);
    } catch {
      // clipboard unavailable
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllOverlays();
    } else if (
      e.key === "/" &&
      document.activeElement?.tagName !== "INPUT" &&
      document.activeElement?.tagName !== "TEXTAREA" &&
      document.activeElement?.tagName !== "SELECT"
    ) {
      e.preventDefault();
      el.search.focus();
    }
  });

  // ---------- Init ----------
  hydrateFromUrl();
  updateCounters();
  renderCatalog();
})();
