"""Static site generator for Mind the Terroir.

Reads data/beans.json (roasted releases) and data/green_beans.json (green lots)
and writes a self-contained static site/index.html for GitHub Pages.
"""

from __future__ import annotations

import html
import json
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent

# Approximate FX rates to USD for cross-roaster comparison (aligned with ai/loader.py).
RATE_TO_USD = {
    "USD": 1.0,
    "EUR": 1.08,
    "AED": 0.2723,
    "CNY": 0.14,
}

SYMBOL = {
    "USD": "$",
    "EUR": "€",
    "AED": "AED ",
    "CNY": "¥",
}

PAGE_SIZE = 24

FAVICON_DATA_URI = (
    "data:image/svg+xml,"
    "%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
    "%3Crect width='32' height='32' rx='7' fill='%238F4414'/%3E"
    "%3Cellipse cx='16' cy='16' rx='7.5' ry='10' transform='rotate(-22 16 16)' fill='%23FFFDF9'/%3E"
    "%3Cpath d='M13.5 7.5C15.8 12.2 16.2 19.8 18.5 24.5' stroke='%238F4414' stroke-width='2' stroke-linecap='round' fill='none'/%3E"
    "%3C/svg%3E"
)


def esc(value: Any) -> str:
    """HTML-escape any value with quotes included."""
    return html.escape("" if value is None else str(value), quote=True)


def safe_url(value: Any) -> str:
    """Allow only http(s) URLs to prevent javascript: or data: injection."""
    if not value:
        return ""
    text = str(value).strip()
    lower = text.lower()
    if lower.startswith("https://") or lower.startswith("http://"):
        return text
    return ""


def safe_json_for_script(payload: Any) -> str:
    """Serialize JSON safely for embedding inside a <script type='application/json'> tag."""
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    return (
        raw.replace("&", "\\u0026")
        .replace("<", "\\u003c")
        .replace(">", "\\u003e")
        .replace("\u2028", "\\u2028")
        .replace("\u2029", "\\u2029")
    )


def price_text(price: dict[str, Any] | None) -> str:
    """Format roasted bean price in its original roaster currency."""
    if not price or price.get("amount") is None:
        return "Price unavailable"
    currency = str(price.get("currency") or "USD").upper()
    sym = SYMBOL.get(currency, f"{currency} ")
    formatted = f"{sym}{float(price['amount']):.2f}"
    return f"From {formatted}" if price.get("from") else formatted


def price_usd(price: dict[str, Any] | None) -> float | None:
    """Convert roasted bean price to approximate USD for sorting and cross-roaster comparison."""
    if not price or price.get("amount") is None:
        return None
    currency = str(price.get("currency") or "USD").upper()
    rate = RATE_TO_USD.get(currency)
    if rate is None:
        return None
    return round(float(price["amount"]) * rate, 2)


def normalize_roasted(beans: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Normalize roasted bean records into a consistent, safe client payload."""
    items: list[dict[str, Any]] = []
    for idx, b in enumerate(beans):
        name = str(b.get("name") or "Untitled coffee").strip() or "Untitled coffee"
        roaster = str(b.get("roaster") or "Unknown roaster").strip() or "Unknown roaster"
        origin = str(b.get("origin") or "").strip() or "Blend"
        process = str(b.get("process_variety") or "").strip()
        notes = [str(n).strip() for n in (b.get("tasting_notes") or []) if str(n).strip()]
        price_obj = b.get("price") if isinstance(b.get("price"), dict) else None
        currency = str((price_obj or {}).get("currency") or "USD").upper()
        usd = price_usd(price_obj)
        items.append(
            {
                "sec": "roasted",
                "idx": idx,
                "name": name,
                "roaster": roaster,
                "origin": origin,
                "process": process,
                "notes": notes,
                "priceDisplay": price_text(price_obj),
                "priceUsd": usd,
                "currency": currency,
                "showUsdEst": usd is not None and currency != "USD",
                "score": None,
                "arrival": "",
                "isNew": bool(b.get("is_new")),
                "soldOut": str(b.get("availability") or "").lower() == "sold_out",
                "image": safe_url(b.get("image")),
                "url": safe_url(b.get("url")),
            }
        )
    return items


def normalize_green(lots: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Normalize green coffee lot records into a consistent, safe client payload."""
    items: list[dict[str, Any]] = []
    for idx, g in enumerate(lots):
        name = str(g.get("lot") or "Untitled lot").strip() or "Untitled lot"
        roaster = str(g.get("roaster") or "Unknown importer").strip() or "Unknown importer"
        origin = str(g.get("origin") or "").strip() or "Blend"
        process = str(g.get("process") or "").strip()
        notes = [str(n).strip() for n in (g.get("tasting_notes") or []) if str(n).strip()]
        currency = str(g.get("currency") or "USD").upper()

        price_per_lb = g.get("price_per_lb")
        price_cny = g.get("price_cny")
        price_display_raw = str(g.get("price_display") or "").strip()

        usd: float | None = None
        show_usd_est = False
        if price_per_lb is not None:
            per_lb = float(price_per_lb)
            display = f"${per_lb:.2f}/lb"
            usd = round(per_lb, 2)
        elif price_display_raw:
            display = price_display_raw
            if price_cny is not None:
                usd = round(float(price_cny) * RATE_TO_USD["CNY"], 2)
                show_usd_est = True
        else:
            display = "Contact seller"

        raw_score = g.get("score")
        score = round(float(raw_score), 1) if raw_score is not None else None
        arrival = str(g.get("arrival") or "").strip()

        items.append(
            {
                "sec": "green",
                "idx": idx,
                "name": name,
                "roaster": roaster,
                "origin": origin,
                "process": process,
                "notes": notes,
                "priceDisplay": display,
                "priceUsd": usd,
                "currency": currency,
                "showUsdEst": show_usd_est,
                "score": score,
                "arrival": arrival,
                "isNew": False,
                "soldOut": False,
                "image": "",
                "url": safe_url(g.get("url")),
            }
        )
    return items


CSS = """
:root {
  color-scheme: light;
  --bg: #F6F1E9;
  --surface: #FFFDF9;
  --surface-subtle: #EFE7DB;
  --surface-hover: #FAF6EE;
  --border: #D9CEC0;
  --border-strong: #B8A998;
  --ink: #1D1712;
  --muted: #5B4F43;
  --accent: #8F4414;
  --accent-hover: #73350E;
  --accent-ink: #FFFFFF;
  --accent-soft: #F5E6D8;
  --green-bg: #E4F2EA;
  --green-ink: #145334;
  --new-bg: #E6F4E6;
  --new-ink: #1E4620;
  --out-bg: #FCE8E8;
  --out-ink: #8B1E1E;
  --focus-ring: #8F4414;
  --img-outline: rgba(29, 23, 18, 0.10);
  --shadow-card: 0 6px 20px rgba(29, 23, 18, 0.08);
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  --font-display: 'Fraunces', Georgia, 'Times New Roman', serif;
  --font-sans: 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  --font-mono: 'IBM Plex Mono', ui-monospace, 'SFMono-Regular', Consolas, monospace;
}

:root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #14100D;
  --surface: #1F1914;
  --surface-subtle: #2A221C;
  --surface-hover: #261F19;
  --border: #3D3229;
  --border-strong: #5E4E40;
  --ink: #F3ECE2;
  --muted: #BEB0A0;
  --accent: #E5A65A;
  --accent-hover: #F0B873;
  --accent-ink: #14100D;
  --accent-soft: #332518;
  --green-bg: #183326;
  --green-ink: #8AD8AE;
  --new-bg: #1C351E;
  --new-ink: #9BE09B;
  --out-bg: #3D1D1D;
  --out-ink: #F5A3A3;
  --focus-ring: #E5A65A;
  --img-outline: rgba(255, 255, 255, 0.10);
  --shadow-card: 0 10px 28px rgba(0, 0, 0, 0.35);
}

*, *::before, *::after {
  box-sizing: border-box;
}

html {
  scroll-behavior: smooth;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
  text-size-adjust: 100%;
}

body {
  margin: 0;
  background-color: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 1rem;
  line-height: 1.55;
  overflow-x: clip;
}

a[href], button, select, label[for], summary {
  cursor: pointer;
}

button:disabled, select:disabled, input:disabled {
  cursor: not-allowed;
  opacity: 0.55;
}

:focus-visible {
  outline: 2px solid var(--focus-ring);
  outline-offset: 2px;
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.skip-link {
  position: absolute;
  top: -64px;
  left: 16px;
  z-index: 100;
  padding: 10px 16px;
  min-height: 44px;
  display: inline-flex;
  align-items: center;
  background: var(--accent);
  color: var(--accent-ink);
  font-weight: 600;
  text-decoration: none;
  border-radius: var(--radius-md);
}

.skip-link:focus {
  top: 12px;
}

.container {
  width: 100%;
  max-width: 1240px;
  margin: 0 auto;
  padding: 0 16px;
}

/* Header */
.site-header {
  border-bottom: 1px solid var(--border);
  background: var(--surface);
}

.header-inner {
  padding: 20px 0 24px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.header-top {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.brand-group {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.brand-title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 600;
  font-size: clamp(1.75rem, 4vw, 2.5rem);
  line-height: 1.12;
  letter-spacing: -0.02em;
  text-wrap: balance;
}

.brand-title .accent {
  color: var(--accent);
  font-style: italic;
}

.brand-sub {
  margin: 0;
  color: var(--muted);
  font-size: 0.95rem;
  max-width: 62ch;
  text-wrap: pretty;
}

.header-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.site-nav {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.nav-link {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--ink);
  text-decoration: none;
  font-size: 0.875rem;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.nav-link .nav-num {
  font-family: var(--font-mono);
  font-size: 0.8rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.nav-link:active {
  transform: scale(0.98);
}

.theme-toggle {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.875rem;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.theme-toggle:active {
  transform: scale(0.98);
}

/* Main & Toolbar */
.main-content {
  padding: 20px 0 48px;
}

.toolbar {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.toolbar-row-primary {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}

.field-label {
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--muted);
  letter-spacing: 0.02em;
}

.search-wrap {
  position: relative;
  display: flex;
  align-items: center;
}

.search-input {
  width: 100%;
  min-height: 44px;
  padding: 10px 44px 10px 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.95rem;
  transition: border-color 150ms var(--ease-out), background-color 150ms var(--ease-out);
}

.search-input::placeholder {
  color: var(--muted);
}

.search-input:focus {
  border-color: var(--accent);
  background: var(--surface);
}

.search-clear {
  position: absolute;
  right: 2px;
  top: 50%;
  transform: translateY(-50%);
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  font-size: 1.15rem;
  line-height: 1;
}

.search-clear[hidden] {
  display: none;
}

.segmented {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 4px;
  padding: 4px;
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  background: var(--bg);
}

.seg-btn {
  min-height: 40px;
  padding: 6px 10px;
  border: 1px solid transparent;
  border-radius: calc(var(--radius-md) - 2px);
  background: transparent;
  color: var(--muted);
  font-family: var(--font-sans);
  font-size: 0.875rem;
  font-weight: 600;
  white-space: nowrap;
  transition: background-color 150ms var(--ease-out), color 150ms var(--ease-out), border-color 150ms var(--ease-out);
}

.seg-btn[aria-pressed="true"] {
  background: var(--accent);
  color: var(--accent-ink);
}

.toolbar-row-filters {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 10px;
}

.select-input {
  width: 100%;
  min-height: 44px;
  padding: 8px 12px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.9rem;
  transition: border-color 150ms var(--ease-out);
}

.select-input:focus {
  border-color: var(--accent);
}

.toolbar-footer {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding-top: 12px;
  border-top: 1px solid var(--border);
}

.results-status {
  margin: 0;
  font-size: 0.875rem;
  color: var(--muted);
  font-variant-numeric: tabular-nums;
}

.results-status strong {
  color: var(--ink);
  font-family: var(--font-mono);
  font-weight: 600;
}

.active-filters {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.active-filters[hidden] {
  display: none;
}

.filter-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 36px;
  padding: 4px 10px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface-subtle);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.82rem;
  font-weight: 500;
}

.filter-pill .pill-x {
  font-weight: 700;
  color: var(--accent);
}

.reset-btn {
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-md);
  background: transparent;
  color: var(--accent);
  font-family: var(--font-sans);
  font-size: 0.85rem;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out), color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.reset-btn:active {
  transform: scale(0.98);
}

/* Catalog Sections */
.catalog-section {
  margin-top: 32px;
  scroll-margin-top: 16px;
}

.catalog-section[hidden] {
  display: none;
}

.sec-head {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px 16px;
  padding-bottom: 12px;
  border-bottom: 2px solid var(--border);
  margin-bottom: 18px;
}

.sec-title-wrap {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 10px;
}

.sec-head h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: clamp(1.35rem, 2.5vw, 1.7rem);
  font-weight: 600;
  letter-spacing: -0.015em;
}

.sec-count {
  font-family: var(--font-mono);
  font-size: 0.85rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  background: var(--surface-subtle);
  color: var(--ink);
  border: 1px solid var(--border);
}

.sec-sub {
  margin: 0;
  color: var(--muted);
  font-size: 0.875rem;
  text-wrap: pretty;
}

/* Card Grid */
.grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 16px;
}

.card {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  min-width: 0;
  transition: transform 180ms var(--ease-out), box-shadow 180ms var(--ease-out), border-color 180ms var(--ease-out);
}

.card-media {
  width: 100%;
  aspect-ratio: 1 / 1;
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--surface-subtle);
  position: relative;
  flex-shrink: 0;
}

.card-media img {
  width: 100%;
  height: 100%;
  display: block;
  object-fit: cover;
  outline: 1px solid var(--img-outline);
  outline-offset: -1px;
}

.img-fallback {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  padding: 16px;
  text-align: center;
  background: var(--surface-subtle);
  color: var(--muted);
  border: 1px dashed var(--border-strong);
  border-radius: var(--radius-md);
}

.img-fallback-monogram {
  font-family: var(--font-display);
  font-size: 1.75rem;
  font-weight: 600;
  color: var(--accent);
  line-height: 1;
}

.img-fallback-label {
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--muted);
}

.card-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  min-width: 0;
}

.card-source {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--accent);
  min-width: 0;
  overflow-wrap: anywhere;
}

.card-origin {
  color: var(--muted);
  font-weight: 500;
}

.badge-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  flex-shrink: 0;
}

.badge {
  display: inline-flex;
  align-items: center;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  text-transform: uppercase;
  white-space: nowrap;
  flex-shrink: 0;
}

.badge--new {
  background: var(--new-bg);
  color: var(--new-ink);
}

.badge--out {
  background: var(--out-bg);
  color: var(--out-ink);
}

.badge--green {
  background: var(--green-bg);
  color: var(--green-ink);
}

.badge--roasted {
  background: var(--accent-soft);
  color: var(--accent);
}

.badge--arrival {
  background: var(--surface-subtle);
  color: var(--muted);
  text-transform: none;
  font-weight: 600;
  letter-spacing: 0;
}

.card-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.15rem;
  font-weight: 600;
  line-height: 1.32;
  color: var(--ink);
  overflow-wrap: anywhere;
  text-wrap: balance;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card-proc {
  margin: 0;
  font-size: 0.86rem;
  color: var(--muted);
  overflow-wrap: anywhere;
}

.card-notes {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 2px 0;
  padding: 0;
  list-style: none;
}

.note-tag {
  font-size: 0.78rem;
  line-height: 1.3;
  padding: 3px 8px;
  border-radius: var(--radius-sm);
  background: var(--surface-subtle);
  color: var(--ink);
  border: 1px solid var(--border);
  overflow-wrap: anywhere;
}

.card-score-row {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 0.82rem;
  color: var(--muted);
}

.score-val {
  font-family: var(--font-mono);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  padding: 2px 7px;
  border-radius: var(--radius-sm);
  background: var(--green-bg);
  color: var(--green-ink);
}

.card-footer {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px solid var(--border);
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 8px 12px;
}

.price-block {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.price-main {
  font-family: var(--font-mono);
  font-size: 1rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  color: var(--ink);
}

.price-est {
  font-family: var(--font-mono);
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--muted);
}

.card-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 14px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--bg);
  color: var(--accent);
  text-decoration: none;
  font-size: 0.85rem;
  font-weight: 600;
  white-space: nowrap;
  flex-shrink: 0;
  transition: background-color 150ms var(--ease-out), color 150ms var(--ease-out), border-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.card-link:active {
  transform: scale(0.98);
}

/* Pagination controls */
.section-more {
  margin-top: 20px;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: center;
  gap: 10px;
}

.section-more[hidden] {
  display: none;
}

.btn-primary {
  min-height: 44px;
  padding: 0 20px;
  border: 1px solid var(--accent);
  border-radius: var(--radius-md);
  background: var(--accent);
  color: var(--accent-ink);
  font-family: var(--font-sans);
  font-size: 0.9rem;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.btn-primary:active {
  transform: scale(0.98);
}

.btn-secondary {
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--ink);
  font-family: var(--font-sans);
  font-size: 0.9rem;
  font-weight: 600;
  transition: background-color 150ms var(--ease-out), border-color 150ms var(--ease-out), transform 120ms var(--ease-out);
}

.btn-secondary:active {
  transform: scale(0.98);
}

/* Empty State */
.empty-state {
  margin-top: 32px;
  padding: 40px 20px;
  text-align: center;
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
}

.empty-state[hidden] {
  display: none;
}

.empty-state h2 {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.4rem;
}

.empty-state p {
  margin: 0;
  color: var(--muted);
  max-width: 48ch;
  text-wrap: pretty;
}

/* Footer */
.site-footer {
  border-top: 1px solid var(--border);
  background: var(--surface);
  padding: 24px 0 32px;
  color: var(--muted);
  font-size: 0.85rem;
}

.footer-inner {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px 20px;
}

.site-footer a {
  color: var(--accent);
  font-weight: 600;
  text-decoration: underline;
  text-underline-offset: 2px;
}

.noscript-banner {
  margin: 16px 0;
  padding: 14px 16px;
  border: 1px solid var(--border-strong);
  border-radius: var(--radius-md);
  background: var(--surface);
  color: var(--ink);
  font-size: 0.9rem;
}

/* Hover states gated to fine pointers */
@media (hover: hover) and (pointer: fine) {
  .nav-link:hover, .theme-toggle:hover, .btn-secondary:hover {
    background: var(--surface-subtle);
    border-color: var(--border-strong);
  }
  .btn-primary:hover {
    background: var(--accent-hover);
    border-color: var(--accent-hover);
  }
  .reset-btn:hover {
    background: var(--accent);
    color: var(--accent-ink);
  }
  .card:hover {
    transform: translateY(-2px);
    box-shadow: var(--shadow-card);
    border-color: var(--border-strong);
  }
  .card-link:hover {
    background: var(--accent);
    color: var(--accent-ink);
    border-color: var(--accent);
  }
  .filter-pill:hover {
    border-color: var(--accent);
  }
}

/* Tablet breakpoint */
@media (min-width: 640px) {
  .container {
    padding: 0 24px;
  }
  .header-inner {
    padding: 28px 0;
  }
  .toolbar {
    padding: 20px;
  }
  .toolbar-row-filters {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 18px;
  }
}

/* Desktop breakpoint */
@media (min-width: 1024px) {
  .toolbar-row-primary {
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: end;
  }
  .segmented {
    min-width: 280px;
  }
  .grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 20px;
  }
}

/* Reduced motion */
@media (prefers-reduced-motion: reduce) {
  html {
    scroll-behavior: auto;
  }
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .card:hover {
    transform: none;
  }
}
"""


JS = """
(() => {
  const PAGE_SIZE = 24;
  const dataEl = document.getElementById('catalog-data');
  if (!dataEl) return;

  let ALL_ITEMS = [];
  try {
    ALL_ITEMS = JSON.parse(dataEl.textContent || '[]');
  } catch (err) {
    console.error('Failed to parse catalog data:', err);
    return;
  }

  // Theme handling (light parchment default, dark espresso optional)
  const root = document.documentElement;
  const themeBtn = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');

  function applyTheme(theme) {
    const resolved = theme === 'dark' ? 'dark' : 'light';
    root.dataset.theme = resolved;
    if (themeBtn && themeLabel) {
      themeBtn.setAttribute('aria-pressed', String(resolved === 'dark'));
      themeLabel.textContent = resolved === 'dark' ? 'Light theme' : 'Dark theme';
    }
  }

  let initialTheme = 'light';
  try {
    const saved = localStorage.getItem('mtt-theme');
    if (saved === 'dark' || saved === 'light') {
      initialTheme = saved;
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      initialTheme = 'dark';
    }
  } catch (_) {}
  applyTheme(initialTheme);

  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next);
      try { localStorage.setItem('mtt-theme', next); } catch (_) {}
    });
  }

  // Precompute search string per item
  for (const item of ALL_ITEMS) {
    item._search = [
      item.name,
      item.roaster,
      item.origin,
      item.process,
      ...(item.notes || []),
      item.sec === 'green' ? 'green unroasted' : 'roasted',
    ].join(' ').toLowerCase();
  }

  const state = {
    q: '',
    sec: 'all',
    roaster: 'all',
    origin: 'all',
    sort: 'default',
    limits: { roasted: PAGE_SIZE, green: PAGE_SIZE },
  };

  const els = {
    q: document.getElementById('q'),
    clearQ: document.getElementById('clear-q'),
    segBtns: [...document.querySelectorAll('.seg-btn')],
    roaster: document.getElementById('f-roaster'),
    origin: document.getElementById('f-origin'),
    sort: document.getElementById('f-sort'),
    status: document.getElementById('results-status'),
    activeFilters: document.getElementById('active-filters'),
    emptyState: document.getElementById('empty-state'),
    emptySummary: document.getElementById('empty-summary'),
    emptyReset: document.getElementById('empty-reset'),
    sections: {
      roasted: {
        wrap: document.getElementById('sec-roasted'),
        grid: document.getElementById('grid-roasted'),
        count: document.getElementById('cnt-roasted'),
        moreWrap: document.getElementById('more-roasted'),
        moreBtn: document.getElementById('btn-more-roasted'),
        allBtn: document.getElementById('btn-all-roasted'),
      },
      green: {
        wrap: document.getElementById('sec-green'),
        grid: document.getElementById('grid-green'),
        count: document.getElementById('cnt-green'),
        moreWrap: document.getElementById('more-green'),
        moreBtn: document.getElementById('btn-more-green'),
        allBtn: document.getElementById('btn-all-green'),
      },
    },
  };

  function pluralize(n, singular, plural) {
    return n === 1 ? `${n} ${singular}` : `${n} ${plural}`;
  }

  function makeFallback(item) {
    const box = document.createElement('div');
    box.className = 'img-fallback';
    const mono = document.createElement('span');
    mono.className = 'img-fallback-monogram';
    mono.textContent = (item.roaster || 'MT').slice(0, 2).toUpperCase();
    const lbl = document.createElement('span');
    lbl.className = 'img-fallback-label';
    lbl.textContent = `${item.roaster} / ${item.origin}`;
    box.append(mono, lbl);
    return box;
  }

  function buildCard(item, indexInSection) {
    const article = document.createElement('article');
    article.className = `card card--${item.sec}`;

    if (item.sec === 'roasted') {
      const media = document.createElement('div');
      media.className = 'card-media';
      if (item.image) {
        const img = document.createElement('img');
        img.src = item.image;
        img.alt = `${item.name} by ${item.roaster}`;
        img.width = 400;
        img.height = 400;
        img.decoding = 'async';
        if (indexInSection < 3) {
          img.fetchPriority = 'high';
        } else {
          img.loading = 'lazy';
        }
        img.addEventListener('error', () => {
          media.replaceChildren(makeFallback(item));
        }, { once: true });
        media.appendChild(img);
      } else {
        media.appendChild(makeFallback(item));
      }
      article.appendChild(media);
    }

    // Meta row
    const meta = document.createElement('div');
    meta.className = 'card-meta';

    const source = document.createElement('span');
    source.className = 'card-source';
    source.textContent = item.roaster;
    const originSpan = document.createElement('span');
    originSpan.className = 'card-origin';
    originSpan.textContent = ` · ${item.origin}`;
    source.appendChild(originSpan);
    meta.appendChild(source);

    const badges = document.createElement('div');
    badges.className = 'badge-row';

    if (item.sec === 'green') {
      const bGreen = document.createElement('span');
      bGreen.className = 'badge badge--green';
      bGreen.textContent = 'Green';
      badges.appendChild(bGreen);
      if (item.arrival) {
        const bArr = document.createElement('span');
        bArr.className = 'badge badge--arrival';
        bArr.textContent = `Arr. ${item.arrival}`;
        badges.appendChild(bArr);
      }
    } else {
      const bRoast = document.createElement('span');
      bRoast.className = 'badge badge--roasted';
      bRoast.textContent = 'Roasted';
      badges.appendChild(bRoast);
      if (item.isNew) {
        const bNew = document.createElement('span');
        bNew.className = 'badge badge--new';
        bNew.textContent = 'New';
        badges.appendChild(bNew);
      }
      if (item.soldOut) {
        const bOut = document.createElement('span');
        bOut.className = 'badge badge--out';
        bOut.textContent = 'Sold out';
        badges.appendChild(bOut);
      }
    }
    meta.appendChild(badges);
    article.appendChild(meta);

    // Title
    const h3 = document.createElement('h3');
    h3.className = 'card-title';
    h3.textContent = item.name;
    if (item.name.length > 48) {
      h3.title = item.name;
    }
    article.appendChild(h3);

    // Process / Variety (only when present)
    if (item.process) {
      const proc = document.createElement('p');
      proc.className = 'card-proc';
      proc.textContent = item.process;
      article.appendChild(proc);
    }

    // Tasting notes (only when present)
    if (item.notes && item.notes.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'card-notes';
      ul.setAttribute('aria-label', 'Tasting notes');
      const maxNotes = 5;
      for (const note of item.notes.slice(0, maxNotes)) {
        const li = document.createElement('li');
        li.className = 'note-tag';
        li.textContent = note;
        ul.appendChild(li);
      }
      if (item.notes.length > maxNotes) {
        const li = document.createElement('li');
        li.className = 'note-tag';
        li.textContent = `+${item.notes.length - maxNotes} more`;
        ul.appendChild(li);
      }
      article.appendChild(ul);
    }

    // Cupping score (only when present)
    if (item.score !== null && item.score !== undefined) {
      const scoreRow = document.createElement('div');
      scoreRow.className = 'card-score-row';
      const lbl = document.createElement('span');
      lbl.textContent = 'Cupping score';
      const val = document.createElement('span');
      val.className = 'score-val';
      val.textContent = Number(item.score).toFixed(1);
      scoreRow.append(lbl, val);
      article.appendChild(scoreRow);
    }

    // Footer: Price + External Link
    const footer = document.createElement('div');
    footer.className = 'card-footer';

    const priceBlock = document.createElement('div');
    priceBlock.className = 'price-block';
    const priceMain = document.createElement('span');
    priceMain.className = 'price-main';
    priceMain.textContent = item.priceDisplay;
    priceBlock.appendChild(priceMain);

    if (item.showUsdEst && item.priceUsd !== null) {
      const priceEst = document.createElement('span');
      priceEst.className = 'price-est';
      priceEst.textContent = `est. $${Number(item.priceUsd).toFixed(2)} USD`;
      priceBlock.appendChild(priceEst);
    }
    footer.appendChild(priceBlock);

    if (item.url) {
      const link = document.createElement('a');
      link.className = 'card-link';
      link.href = item.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = item.sec === 'green' ? 'View lot' : 'View at roaster';
      link.setAttribute('aria-label', `${link.textContent}: ${item.name} (${item.roaster})`);
      footer.appendChild(link);
    }

    article.appendChild(footer);
    return article;
  }

  function sortItems(list) {
    const mode = state.sort;
    const byIdx = (a, b) => a.idx - b.idx;
    if (mode === 'name') {
      return list.sort((a, b) => a.name.localeCompare(b.name) || byIdx(a, b));
    }
    if (mode === 'price-up') {
      return list.sort((a, b) => (a.priceUsd ?? Infinity) - (b.priceUsd ?? Infinity) || byIdx(a, b));
    }
    if (mode === 'price-down') {
      return list.sort((a, b) => (b.priceUsd ?? -Infinity) - (a.priceUsd ?? -Infinity) || byIdx(a, b));
    }
    if (mode === 'score') {
      return list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || byIdx(a, b));
    }
    if (mode === 'new') {
      return list.sort((a, b) => Number(b.isNew) - Number(a.isNew) || byIdx(a, b));
    }
    return list.sort(byIdx);
  }

  function renderActivePills() {
    const pills = [];
    if (state.q) {
      pills.push({ label: `Search: "${state.q}"`, clear: () => { state.q = ''; els.q.value = ''; } });
    }
    if (state.sec !== 'all') {
      pills.push({ label: `Type: ${state.sec}`, clear: () => { state.sec = 'all'; syncSegButtons(); } });
    }
    if (state.roaster !== 'all') {
      pills.push({ label: `Roaster: ${state.roaster}`, clear: () => { state.roaster = 'all'; els.roaster.value = 'all'; } });
    }
    if (state.origin !== 'all') {
      pills.push({ label: `Origin: ${state.origin}`, clear: () => { state.origin = 'all'; els.origin.value = 'all'; } });
    }
    if (state.sort !== 'default') {
      const sortText = els.sort.options[els.sort.selectedIndex]?.textContent || state.sort;
      pills.push({ label: `Sort: ${sortText}`, clear: () => { state.sort = 'default'; els.sort.value = 'default'; } });
    }

    els.activeFilters.replaceChildren();
    if (pills.length === 0) {
      els.activeFilters.hidden = true;
      return;
    }

    for (const p of pills) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'filter-pill';
      btn.setAttribute('aria-label', `Remove filter ${p.label}`);
      const txt = document.createElement('span');
      txt.textContent = p.label;
      const x = document.createElement('span');
      x.className = 'pill-x';
      x.setAttribute('aria-hidden', 'true');
      x.textContent = '×';
      btn.append(txt, x);
      btn.addEventListener('click', () => {
        p.clear();
        resetLimits();
        render();
      });
      els.activeFilters.appendChild(btn);
    }

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'reset-btn';
    resetBtn.textContent = 'Reset all';
    resetBtn.addEventListener('click', resetAll);
    els.activeFilters.appendChild(resetBtn);
    els.activeFilters.hidden = false;
  }

  function resetLimits() {
    state.limits.roasted = PAGE_SIZE;
    state.limits.green = PAGE_SIZE;
  }

  function syncSegButtons() {
    for (const btn of els.segBtns) {
      btn.setAttribute('aria-pressed', String(btn.dataset.sec === state.sec));
    }
  }

  function resetAll() {
    state.q = '';
    state.sec = 'all';
    state.roaster = 'all';
    state.origin = 'all';
    state.sort = 'default';
    els.q.value = '';
    els.roaster.value = 'all';
    els.origin.value = 'all';
    els.sort.value = 'default';
    syncSegButtons();
    resetLimits();
    render();
    els.q.focus();
  }

  function renderSection(secKey, items) {
    const ui = els.sections[secKey];
    if (!ui || !ui.wrap) return 0;

    if (items.length === 0) {
      ui.wrap.hidden = true;
      ui.grid.replaceChildren();
      ui.moreWrap.hidden = true;
      return 0;
    }

    ui.wrap.hidden = false;
    const limit = state.limits[secKey];
    const visible = items.slice(0, limit);

    const frag = document.createDocumentFragment();
    for (let i = 0; i < visible.length; i++) {
      frag.appendChild(buildCard(visible[i], i));
    }
    ui.grid.replaceChildren(frag);
    ui.count.textContent = `${visible.length} / ${items.length}`;

    const remaining = items.length - visible.length;
    if (remaining > 0) {
      ui.moreWrap.hidden = false;
      const step = Math.min(PAGE_SIZE, remaining);
      ui.moreBtn.textContent = `Load ${step} more (${remaining} remaining)`;
      ui.allBtn.textContent = `Show all ${items.length}`;
    } else {
      ui.moreWrap.hidden = true;
    }
    return visible.length;
  }

  function render() {
    els.clearQ.hidden = state.q.length === 0;
    const needle = state.q.trim().toLowerCase();

    const filtered = ALL_ITEMS.filter((item) => {
      if (state.sec !== 'all' && item.sec !== state.sec) return false;
      if (state.roaster !== 'all' && item.roaster !== state.roaster) return false;
      if (state.origin !== 'all' && item.origin !== state.origin) return false;
      if (needle && !item._search.includes(needle)) return false;
      return true;
    });

    const roasted = sortItems(filtered.filter((i) => i.sec === 'roasted'));
    const green = sortItems(filtered.filter((i) => i.sec === 'green'));

    const shownRoasted = renderSection('roasted', roasted);
    const shownGreen = renderSection('green', green);
    const totalMatches = roasted.length + green.length;
    const totalShown = shownRoasted + shownGreen;

    if (totalMatches === 0) {
      els.status.innerHTML = `Showing <strong>0</strong> of <strong>${ALL_ITEMS.length}</strong> lots`;
      els.emptyState.hidden = false;
      els.emptySummary.textContent = state.q
        ? `No coffee lots matched "${state.q}" with the active filters.`
        : 'No coffee lots matched the selected filter combination.';
    } else {
      els.emptyState.hidden = true;
      els.status.innerHTML =
        `Showing <strong>${totalShown}</strong> of <strong>${pluralize(totalMatches, 'matching lot', 'matching lots')}</strong>` +
        (totalMatches !== ALL_ITEMS.length ? ` (${ALL_ITEMS.length} total)` : '');
    }

    renderActivePills();
  }

  // Event listeners
  els.q.addEventListener('input', () => {
    state.q = els.q.value;
    resetLimits();
    render();
  });

  els.clearQ.addEventListener('click', () => {
    state.q = '';
    els.q.value = '';
    resetLimits();
    render();
    els.q.focus();
  });

  for (const btn of els.segBtns) {
    btn.addEventListener('click', () => {
      state.sec = btn.dataset.sec || 'all';
      syncSegButtons();
      resetLimits();
      render();
    });
  }

  els.roaster.addEventListener('change', () => {
    state.roaster = els.roaster.value;
    resetLimits();
    render();
  });

  els.origin.addEventListener('change', () => {
    state.origin = els.origin.value;
    resetLimits();
    render();
  });

  els.sort.addEventListener('change', () => {
    state.sort = els.sort.value;
    render();
  });

  if (els.emptyReset) {
    els.emptyReset.addEventListener('click', resetAll);
  }

  for (const secKey of ['roasted', 'green']) {
    const ui = els.sections[secKey];
    if (ui.moreBtn) {
      ui.moreBtn.addEventListener('click', () => {
        state.limits[secKey] += PAGE_SIZE;
        render();
      });
    }
    if (ui.allBtn) {
      ui.allBtn.addEventListener('click', () => {
        state.limits[secKey] = ALL_ITEMS.length;
        render();
      });
    }
  }

  render();
})();
"""


def _render_options(placeholder: str, values: list[str]) -> str:
    out = [f"<option value='all'>{esc(placeholder)}</option>"]
    for val in values:
        out.append(f"<option value=\"{esc(val)}\">{esc(val)}</option>")
    return "".join(out)


def build_html(
    beans_data: dict[str, Any],
    green_data: dict[str, Any] | None = None,
) -> str:
    """Build the complete static HTML document from roasted and green JSON payloads."""
    raw_beans = beans_data.get("beans") or []
    raw_green = (green_data or {}).get("lots") or []

    roasted_items = normalize_roasted(raw_beans)
    green_items = normalize_green(raw_green)
    all_items = roasted_items + green_items

    roasters = sorted({item["roaster"] for item in all_items})
    origins = sorted({item["origin"] for item in all_items})

    roasted_roaster_count = len({item["roaster"] for item in roasted_items})
    green_roaster_count = len({item["roaster"] for item in green_items})
    total_sources = len(roasters)

    updated_at = str((beans_data.get("meta") or {}).get("updated_at") or "")[:10] or "unknown"

    subtitle_parts = [f"{len(roasted_items)} roasted releases"]
    if green_items:
        subtitle_parts.append(f"{len(green_items)} green coffee lots")
    subtitle = (
        f"Updated daily across {total_sources} specialty roasters and importers: "
        + " and ".join(subtitle_parts)
        + "."
    )

    nav_links = [
        f"<a class='nav-link' href='#sec-roasted'>Roasted <span class='nav-num'>{len(roasted_items)}</span></a>"
    ]
    if green_items:
        nav_links.append(
            f"<a class='nav-link' href='#sec-green'>Green <span class='nav-num'>{len(green_items)}</span></a>"
        )

    green_section_html = ""
    if green_items:
        green_section_html = (
            "<section class='catalog-section' id='sec-green' aria-labelledby='heading-green'>"
            "<div class='sec-head'>"
            "<div class='sec-title-wrap'>"
            "<h2 id='heading-green'>Green Beans</h2>"
            "<span class='sec-count' id='cnt-green'></span>"
            "</div>"
            "<p class='sec-sub'>Unroasted lots for roasters, listed per lb or pack with cupping scores where published.</p>"
            "</div>"
            "<div class='grid' id='grid-green'></div>"
            "<div class='section-more' id='more-green' hidden>"
            "<button type='button' class='btn-primary' id='btn-more-green'>Load more</button>"
            "<button type='button' class='btn-secondary' id='btn-all-green'>Show all</button>"
            "</div>"
            "</section>"
        )

    footer_summary = (
        f"Data updated {esc(updated_at)} · {len(roasted_items)} roasted beans from "
        f"{roasted_roaster_count} roaster(s)"
        + (
            f" · {len(green_items)} green lots from {green_roaster_count} importer(s)"
            if green_items
            else ""
        )
        + " · Approximate USD estimates used for cross-currency sorting."
    )

    return (
        "<!DOCTYPE html>"
        "<html lang='en' data-theme='light'>"
        "<head>"
        "<meta charset='utf-8'>"
        "<meta name='viewport' content='width=device-width, initial-scale=1'>"
        "<meta name='description' content='Daily specialty coffee catalogue comparing roasted releases and green coffee lots across independent roasters and importers.'>"
        "<title>Mind the Terroir: Specialty Coffee Catalogue</title>"
        f"<link rel='icon' type='image/svg+xml' href=\"{FAVICON_DATA_URI}\">"
        "<link rel='preconnect' href='https://fonts.googleapis.com'>"
        "<link rel='preconnect' href='https://fonts.gstatic.com' crossorigin>"
        "<link rel='stylesheet' href='https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,500;0,9..144,600;1,9..144,500&family=IBM+Plex+Mono:wght@500;600&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap'>"
        f"<style>{CSS}</style>"
        "</head>"
        "<body>"
        "<a class='skip-link' href='#main-content'>Skip to catalogue</a>"
        "<header class='site-header'>"
        "<div class='container header-inner'>"
        "<div class='header-top'>"
        "<div class='brand-group'>"
        "<h1 class='brand-title'>Mind the <span class='accent'>Terroir</span></h1>"
        f"<p class='brand-sub'>{esc(subtitle)}</p>"
        "</div>"
        "<div class='header-actions'>"
        f"<nav class='site-nav' aria-label='Catalogue sections'>{''.join(nav_links)}</nav>"
        "<button type='button' class='theme-toggle' id='theme-toggle' aria-pressed='false'>"
        "<span id='theme-label'>Dark theme</span>"
        "</button>"
        "</div>"
        "</div>"
        "</div>"
        "</header>"
        "<main class='main-content' id='main-content'>"
        "<div class='container'>"
        "<section class='toolbar' aria-label='Search and filter catalogue'>"
        "<div class='toolbar-row-primary'>"
        "<div class='field'>"
        "<label class='field-label' for='q'>Search catalogue</label>"
        "<div class='search-wrap'>"
        "<input id='q' class='search-input' type='search' placeholder='Search coffee name, origin, process, or tasting notes' autocomplete='off'>"
        "<button type='button' class='search-clear' id='clear-q' aria-label='Clear search' hidden>&times;</button>"
        "</div>"
        "</div>"
        "<div class='field'>"
        "<span class='field-label' id='type-group-label'>Coffee type</span>"
        "<div class='segmented' role='group' aria-labelledby='type-group-label'>"
        "<button type='button' class='seg-btn' data-sec='all' aria-pressed='true'>All</button>"
        "<button type='button' class='seg-btn' data-sec='roasted' aria-pressed='false'>Roasted</button>"
        "<button type='button' class='seg-btn' data-sec='green' aria-pressed='false'>Green</button>"
        "</div>"
        "</div>"
        "</div>"
        "<div class='toolbar-row-filters'>"
        "<div class='field'>"
        "<label class='field-label' for='f-roaster'>Roaster or importer</label>"
        f"<select id='f-roaster' class='select-input'>{_render_options('All roasters', roasters)}</select>"
        "</div>"
        "<div class='field'>"
        "<label class='field-label' for='f-origin'>Origin</label>"
        f"<select id='f-origin' class='select-input'>{_render_options('All origins', origins)}</select>"
        "</div>"
        "<div class='field'>"
        "<label class='field-label' for='f-sort'>Sort by</label>"
        "<select id='f-sort' class='select-input'>"
        "<option value='default'>Featured order</option>"
        "<option value='name'>Name A to Z</option>"
        "<option value='price-up'>Price: low to high (est. USD)</option>"
        "<option value='price-down'>Price: high to low (est. USD)</option>"
        "<option value='score'>Cupping score: high to low</option>"
        "<option value='new'>Newest releases first</option>"
        "</select>"
        "</div>"
        "</div>"
        "<div class='toolbar-footer'>"
        "<p class='results-status' id='results-status' role='status' aria-live='polite' aria-atomic='true'></p>"
        "<div class='active-filters' id='active-filters' hidden></div>"
        "</div>"
        "</section>"
        "<noscript><p class='noscript-banner'>JavaScript is required to browse and filter the interactive coffee catalogue.</p></noscript>"
        "<section class='empty-state' id='empty-state' hidden aria-live='polite'>"
        "<h2>No matching coffee lots</h2>"
        "<p id='empty-summary'>No coffee lots matched your current filters.</p>"
        "<button type='button' class='btn-primary' id='empty-reset'>Reset all filters</button>"
        "</section>"
        "<section class='catalog-section' id='sec-roasted' aria-labelledby='heading-roasted'>"
        "<div class='sec-head'>"
        "<div class='sec-title-wrap'>"
        "<h2 id='heading-roasted'>Roasted Beans</h2>"
        "<span class='sec-count' id='cnt-roasted'></span>"
        "</div>"
        "<p class='sec-sub'>Ready to brew, shown in each roaster's native currency with USD estimates for comparison.</p>"
        "</div>"
        "<div class='grid' id='grid-roasted'></div>"
        "<div class='section-more' id='more-roasted' hidden>"
        "<button type='button' class='btn-primary' id='btn-more-roasted'>Load more</button>"
        "<button type='button' class='btn-secondary' id='btn-all-roasted'>Show all</button>"
        "</div>"
        "</section>"
        f"{green_section_html}"
        "</div>"
        "</main>"
        "<footer class='site-footer'>"
        "<div class='container footer-inner'>"
        f"<span>{footer_summary}</span>"
        "<span>Curated by <a href='https://github.com/Ragingbaby23' target='_blank' rel='noopener noreferrer'>Ragingbaby23</a></span>"
        "</div>"
        "</footer>"
        f"<script id='catalog-data' type='application/json'>{safe_json_for_script(all_items)}</script>"
        f"<script>{JS}</script>"
        "</body>"
        "</html>"
    )


def generate_site(root: Path = ROOT) -> Path:
    """Read catalog JSON files under root/data and write root/site/index.html."""
    beans_data = json.loads((root / "data" / "beans.json").read_text(encoding="utf-8"))
    green_path = root / "data" / "green_beans.json"
    green_data = (
        json.loads(green_path.read_text(encoding="utf-8"))
        if green_path.exists()
        else None
    )

    html_doc = build_html(beans_data, green_data)
    out = root / "site" / "index.html"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(html_doc, encoding="utf-8")

    roasted_count = len(beans_data.get("beans") or [])
    green_count = len((green_data or {}).get("lots") or [])
    print(
        "OK ->",
        out,
        out.stat().st_size,
        "bytes,",
        roasted_count,
        "roasted +",
        green_count,
        "green",
    )
    return out


if __name__ == "__main__":
    generate_site()
