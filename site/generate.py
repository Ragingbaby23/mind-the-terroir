# generate.py - Mind the Terroir (v3.0 — Editorial Redesign)
# Reads data/beans.json + data/green_beans.json + site/styles.css + site/app.js
# Outputs self-contained static site/index.html compatible with scripts/update_all.sh

from datetime import datetime
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE_DIR = Path(__file__).resolve().parent

RATE_TO_USD = {"USD": 1.0, "EUR": 1.08, "AED": 0.2723}
SYMBOL = {"USD": "$", "EUR": "€", "AED": "AED "}

GREEN_ROASTER_META = {
    "Coffee Shrub": {"location": "Oakland, California, USA", "short_loc": "Oakland", "website": "https://www.sweetmarias.com", "type": "green"},
    "Crop to Cup": {"location": "Brooklyn, New York, USA", "short_loc": "Brooklyn", "website": "https://croptocup.com", "type": "green"},
    "Ecofarm 意可坊": {"location": "Nanjing, China", "short_loc": "Nanjing", "website": "https://shop415487444.taobao.com", "type": "green"},
}

FLAVOR_KEYWORDS = {
    "Floral": ("floral", "jasmine", "rose", "blossom", "hibiscus", "lavender", "elderflower", "chamomile", "violet", "bergamot", "honeysuckle", "neroli", "flower", "lilac"),
    "Citrus": ("citrus", "lemon", "lime", "orange", "grapefruit", "tangerine", "mandarin", "yuzu", "pomelo", "clementine", "kumquat", "blood orange", "meyer", "zest"),
    "Stone Fruit": ("peach", "apricot", "nectarine", "plum", "cherry", "mirabelle", "stone fruit", "white peach", "yellow peach", "damson"),
    "Berry": ("berry", "strawberry", "blueberry", "raspberry", "blackberry", "cranberry", "currant", "blackcurrant", "redcurrant", "boysenberry", "mulberry", "jam", "grape", "raisin"),
    "Tropical": ("tropical", "mango", "pineapple", "passion", "passionfruit", "guava", "papaya", "lychee", "kiwi", "melon", "watermelon", "coconut", "banana", "dragonfruit", "starfruit", "pomegranate"),
    "Chocolate & Nut": ("chocolate", "cocoa", "cacao", "fudge", "brownie", "mocha", "hazelnut", "almond", "peanut", "walnut", "pecan", "pistachio", "praline", "nougat", "caramel", "toffee", "butterscotch", "marzipan", "nut", "tahini", "toasted"),
    "Tea & Spice": ("tea", "oolong", "earl grey", "black tea", "green tea", "matcha", "rooibos", "spice", "cinnamon", "cardamom", "clove", "ginger", "nutmeg", "pepper", "anise", "herbal", "mint", "lemongrass", "sage"),
}


def esc(value) -> str:
    return html.escape(str(value or ""), quote=True)


def short_location(loc: str) -> str:
    if not loc:
        return ""
    return loc.split(",")[0].strip()


def normalize_process(raw: str) -> str:
    text = (raw or "").strip().lower()
    if not text:
        return "Other"
    if any(k in text for k in ("anaerobic", "carbonic", "koji", "thermal", "yeast", "infused", "co-ferment", "experimental", "macerat", "ferment")):
        return "Anaerobic / Experimental"
    if "wet hulled" in text or "giling basah" in text or "semi-washed" in text:
        return "Wet Hulled"
    if "honey" in text or "pulped natural" in text or "pulp natural" in text:
        return "Honey"
    if "natural" in text or "dry process" in text:
        return "Natural"
    if "washed" in text or "wet process" in text:
        return "Washed"
    return "Other"


def detect_flavors(notes: list[str]) -> list[str]:
    joined = " ".join(n.lower() for n in (notes or []))
    if not joined:
        return []
    found = []
    for family, keywords in FLAVOR_KEYWORDS.items():
        if any(kw in joined for kw in keywords):
            found.append(family)
    return found


def format_roasted_price(price_obj: dict) -> str:
    currency = price_obj.get("currency", "USD")
    amount = float(price_obj.get("amount", 0))
    sym = SYMBOL.get(currency, f"{currency} ")
    label = f"{sym}{amount:.2f}"
    return f"from {label}" if price_obj.get("from") else label


def to_usd(price_obj: dict) -> float:
    amount = float(price_obj.get("amount", 0))
    currency = price_obj.get("currency", "USD")
    return round(amount * RATE_TO_USD.get(currency, 1.0), 2)


def format_date(iso_str: str) -> str:
    try:
        dt = datetime.fromisoformat(iso_str[:10])
        return dt.strftime("%b %d, %Y")
    except Exception:
        return iso_str[:10] if iso_str else ""


def build_catalog():
    beans_data = json.loads((ROOT / "data" / "beans.json").read_text(encoding="utf-8"))
    beans = beans_data.get("beans", [])
    roasters_list = beans_data.get("roasters", [])

    green_path = ROOT / "data" / "green_beans.json"
    green = []
    if green_path.exists():
        green = json.loads(green_path.read_text(encoding="utf-8")).get("lots", [])

    roasters_meta = {}
    roaster_order = []
    for r in roasters_list:
        name = r["name"]
        roaster_order.append(name)
        roasters_meta[name] = {
            "location": r.get("location", ""),
            "short_loc": short_location(r.get("location", "")),
            "website": r.get("website", ""),
            "currency": r.get("currency", "USD"),
            "type": "roasted",
        }

    for name, meta in GREEN_ROASTER_META.items():
        roasters_meta[name] = meta
        if name not in roaster_order:
            roaster_order.append(name)

    items = []
    idx = 0

    for b in beans:
        origin = (b.get("origin") or "").strip() or "Blend"
        process_raw = (b.get("process_variety") or "").strip()
        notes = [n.strip() for n in (b.get("tasting_notes") or []) if n and n.strip()]
        price_obj = b.get("price") or {"amount": 0, "currency": "USD", "from": False}
        flavors = detect_flavors(notes)
        search_blob = " ".join(
            filter(
                None,
                [
                    b.get("name", ""),
                    b.get("roaster", ""),
                    origin,
                    process_raw,
                    " ".join(notes),
                    " ".join(flavors),
                    "roasted",
                ],
            )
        ).lower()

        items.append(
            {
                "id": b.get("id") or f"r-{idx}",
                "idx": idx,
                "sec": "roasted",
                "name": b.get("name", "Untitled"),
                "roaster": b.get("roaster", "Unknown"),
                "origin": origin,
                "process": process_raw,
                "process_group": normalize_process(process_raw),
                "notes": notes,
                "flavors": flavors,
                "price_label": format_roasted_price(price_obj),
                "price_usd": to_usd(price_obj),
                "currency": price_obj.get("currency", "USD"),
                "score": None,
                "is_new": bool(b.get("is_new")),
                "sold_out": b.get("availability") == "sold_out",
                "img": b.get("image") or "",
                "url": b.get("url") or "#",
                "updated": b.get("last_updated") or "",
                "arrival": "",
                "search": search_blob,
            }
        )
        idx += 1

    for g_idx, g in enumerate(green):
        origin = (g.get("origin") or "").strip() or "Blend"
        process_raw = (g.get("process") or "").strip()
        notes = [n.strip() for n in (g.get("tasting_notes") or []) if n and n.strip()]
        flavors = detect_flavors(notes)

        price_lb = g.get("price_per_lb")
        if price_lb is not None:
            price_label = f"${float(price_lb):.2f}/lb"
            price_usd = round(float(price_lb), 2)
            currency = "USD"
        elif g.get("price_display"):
            price_label = str(g["price_display"])
            price_usd = None
            currency = g.get("currency", "CNY")
        else:
            price_label = "Contact seller"
            price_usd = None
            currency = "USD"

        roaster_name = g.get("roaster", "Unknown")
        if roaster_name not in roasters_meta:
            roasters_meta[roaster_name] = {"location": "", "short_loc": "", "website": "", "type": "green"}
            roaster_order.append(roaster_name)

        search_blob = " ".join(
            filter(
                None,
                [
                    g.get("lot", ""),
                    roaster_name,
                    origin,
                    process_raw,
                    " ".join(notes),
                    " ".join(flavors),
                    "green unroasted",
                ],
            )
        ).lower()

        items.append(
            {
                "id": f"g-{g_idx}",
                "idx": idx,
                "sec": "green",
                "name": g.get("lot", "Untitled Lot"),
                "roaster": roaster_name,
                "origin": origin,
                "process": process_raw,
                "process_group": normalize_process(process_raw),
                "notes": notes,
                "flavors": flavors,
                "price_label": price_label,
                "price_usd": price_usd,
                "currency": currency,
                "score": float(g["score"]) if g.get("score") is not None else None,
                "is_new": False,
                "sold_out": False,
                "img": "",
                "url": g.get("url") or "#",
                "updated": "",
                "arrival": g.get("arrival") or "",
                "search": search_blob,
            }
        )
        idx += 1

    return beans_data, items, roasters_meta, roaster_order


def render_options(placeholder: str, values: list[str]) -> str:
    opts = [f"<option value='all'>{esc(placeholder)}</option>"]
    for v in values:
        opts.append(f"<option value=\"{esc(v)}\">{esc(v)}</option>")
    return "".join(opts)


def main():
    beans_data, items, roasters_meta, roaster_order = build_catalog()

    roasted_count = sum(1 for i in items if i["sec"] == "roasted")
    green_count = sum(1 for i in items if i["sec"] == "green")
    new_count = sum(1 for i in items if i["is_new"])
    total_count = len(items)
    source_count = len({i["roaster"] for i in items})

    origins = sorted({i["origin"] for i in items})
    processes = ["Washed", "Natural", "Honey", "Anaerobic / Experimental", "Wet Hulled", "Other"]
    present_processes = [p for p in processes if any(i["process_group"] == p for i in items)]

    updated_iso = beans_data.get("meta", {}).get("updated_at", "")
    updated_pretty = format_date(updated_iso)

    css_text = (SITE_DIR / "styles.css").read_text(encoding="utf-8")
    js_text = (SITE_DIR / "app.js").read_text(encoding="utf-8")

    payload = {
        "updated_at": updated_iso,
        "roasters": roasters_meta,
        "roaster_order": roaster_order,
        "items": items,
    }
    json_blob = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).replace("</", "<\\/")

    footer_sources = "".join(
        f"<a href='{esc(roasters_meta[name]['website'])}' target='_blank' rel='noopener noreferrer'>{esc(name)}</a>"
        for name in roaster_order
        if roasters_meta.get(name, {}).get("website")
    )

    page = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mind the Terroir — Specialty Roasted &amp; Green Coffee Index</title>
  <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%231c1815'/%3E%3Ccircle cx='16' cy='16' r='8' fill='none' stroke='%23d98a5f' stroke-width='2.5'/%3E%3Cpath d='M16 8c2 4 2 12 0 16' fill='none' stroke='%23d98a5f' stroke-width='2'/%3E%3C/svg%3E">
  <meta name="description" content="Daily updated index of single-origin roasted coffees and unroasted green lots across curated specialty roasters and importers.">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;500;600&family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;1,6..72,400&family=Plus+Jakarta+Sans:wght@400;500;600;700&display=swap" rel="stylesheet">
  <style>{css_text}</style>
</head>
<body>
  <header class="masthead">
    <div class="wrap masthead-inner">
      <div class="brand">
        <a href="?" class="brand-name">Mind the <em>Terroir</em></a>
        <span class="brand-issue">Updated {esc(updated_pretty)} &middot; {total_count} Lots</span>
      </div>
      <div class="masthead-actions">
        <button type="button" class="btn btn-sm" id="btn-saved" aria-label="Open saved beans">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"></path></svg>
          <span>Saved</span>
          <span class="pill-count" id="saved-count">0</span>
        </button>
        <button type="button" class="btn btn-sm" id="btn-compare-top" aria-label="Open comparison modal">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="20" x2="18" y2="10"></line><line x1="12" y1="20" x2="12" y2="4"></line><line x1="6" y1="20" x2="6" y2="14"></line></svg>
          <span>Compare</span>
          <span class="pill-count" id="compare-count-top">0</span>
        </button>
      </div>
    </div>
  </header>

  <section class="hero">
    <div class="wrap hero-grid">
      <div>
        <p class="hero-kicker">Daily Specialty Coffee Archive</p>
        <h1 class="hero-title">Fresh drops &amp; <em>green terroir</em>, indexed in one place.</h1>
        <p class="hero-lead">Compare single-origin releases across {source_count} curated roasters and green coffee importers — refreshed automatically every day.</p>
      </div>
      <div class="stats-strip" role="region" aria-label="Catalog summary">
        <button type="button" class="stat-cell" data-stat-action="roasted">
          <span class="stat-value is-accent">{roasted_count}</span>
          <span class="stat-label">Roasted</span>
        </button>
        <button type="button" class="stat-cell" data-stat-action="green">
          <span class="stat-value is-green">{green_count}</span>
          <span class="stat-label">Green Lots</span>
        </button>
        <button type="button" class="stat-cell" data-stat-action="new">
          <span class="stat-value">{new_count}</span>
          <span class="stat-label">New Drops</span>
        </button>
        <button type="button" class="stat-cell" data-stat-action="all">
          <span class="stat-value">{source_count}</span>
          <span class="stat-label">Sources</span>
        </button>
      </div>
    </div>
  </section>

  <section class="roster-bar" aria-label="Filter by roaster or importer">
    <div class="wrap">
      <div class="roster-header">
        <h2 class="roster-title">Roasters &amp; Green Importers</h2>
      </div>
      <div class="roster-rail" id="roster-rail"></div>
    </div>
  </section>

  <div id="controls-anchor"></div>
  <section class="controls-bar" aria-label="Catalog search and filters">
    <div class="wrap">
      <div class="controls-top">
        <div class="segmented" role="group" aria-label="Catalog section">
          <button type="button" class="seg-btn active" data-sec-btn="all" aria-pressed="true">All <span class="pill-count">{total_count}</span></button>
          <button type="button" class="seg-btn" data-sec-btn="roasted" aria-pressed="false">Roasted <span class="pill-count">{roasted_count}</span></button>
          <button type="button" class="seg-btn" data-sec-btn="green" aria-pressed="false">Green <span class="pill-count">{green_count}</span></button>
        </div>

        <div class="search-wrap">
          <svg class="search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
          <input id="q" class="search-input" type="search" placeholder="Search beans, origins, tasting notes, varietals..." autocomplete="off" aria-label="Search catalog">
          <span class="search-kbd" id="q-kbd">/</span>
          <button type="button" class="search-clear" id="q-clear" aria-label="Clear search">&times;</button>
        </div>

        <select id="f-sort" class="select-field" aria-label="Sort order">
          <option value="default">Sort: Featured</option>
          <option value="new">Newest First</option>
          <option value="price-up">Price: Low &rarr; High</option>
          <option value="price-down">Price: High &rarr; Low</option>
          <option value="score">Cupping Score &darr;</option>
          <option value="name">Name A&ndash;Z</option>
        </select>

        <div class="segmented" role="group" aria-label="View mode">
          <button type="button" class="seg-btn active" data-view-btn="grid" aria-pressed="true" title="Grid view">Grid</button>
          <button type="button" class="seg-btn" data-view-btn="table" aria-pressed="false" title="Table comparison view">Table</button>
        </div>
      </div>

      <div class="controls-filters">
        <select id="f-origin" class="select-field compact" aria-label="Filter by origin">{render_options("Origin: All", origins)}</select>
        <select id="f-process" class="select-field compact" aria-label="Filter by process">{render_options("Process: All", present_processes)}</select>
        <select id="f-price" class="select-field compact" aria-label="Filter by price range">
          <option value="all">Price: All</option>
          <option value="u15">Under $15</option>
          <option value="15-30">$15 &ndash; $30</option>
          <option value="30-60">$30 &ndash; $60</option>
          <option value="60p">$60+</option>
        </select>
        <select id="f-status" class="select-field compact" aria-label="Filter by status">
          <option value="all">Status: All</option>
          <option value="in_stock">In Stock</option>
          <option value="new">New Drops Only</option>
          <option value="scored">Cupping Score Only</option>
        </select>
      </div>

      <div class="flavor-rail" id="flavor-rail" aria-label="Filter by flavor family"></div>
    </div>
  </section>

  <main class="wrap catalog-stage">
    <div class="results-meta">
      <div class="results-count" id="results-count" aria-live="polite"></div>
      <div class="active-tags" id="active-tags"></div>
    </div>
    <div id="catalog-output"></div>
    <div class="pager" id="pager"></div>
  </main>

  <footer class="site-footer">
    <div class="wrap footer-grid">
      <div>
        <div class="brand-name" style="margin-bottom:8px">Mind the <em>Terroir</em></div>
        <p style="margin:0">Updated {esc(updated_pretty)} &middot; {roasted_count} roasted beans &middot; {green_count} green lots. Curated by <a href="https://github.com/Ragingbaby23" target="_blank" rel="noopener noreferrer" style="text-decoration:underline">Ragingbaby23</a>.</p>
        <p class="footer-note">Prices are shown in each roaster's native currency (USD / EUR / AED / CNY). Price sorting and range filters use approximate USD conversion. Press <kbd>/</kbd> to search, <kbd>Esc</kbd> to close drawers.</p>
      </div>
      <div>
        <div class="roster-title" style="margin-bottom:8px">Indexed Sources</div>
        <div class="footer-links">{footer_sources}</div>
      </div>
    </div>
  </footer>

  <!-- Floating Compare Tray -->
  <div class="compare-tray" id="compare-tray" role="region" aria-label="Comparison tray">
    <span class="compare-tray-text">Comparing <strong id="compare-tray-count">0 / 4</strong></span>
    <div style="display:flex;gap:6px">
      <button type="button" class="btn btn-accent btn-sm" id="btn-open-compare" disabled>Compare</button>
      <button type="button" class="btn btn-sm" id="btn-clear-compare" style="background:transparent;color:#fbf9f5;border-color:rgba(255,255,255,0.28)">Clear</button>
    </div>
  </div>

  <!-- Backdrop -->
  <div class="backdrop" id="backdrop"></div>

  <!-- Detail Drawer -->
  <aside class="drawer" id="detail-drawer" role="dialog" aria-modal="true" aria-label="Bean details">
    <div class="drawer-head">
      <h2>Lot Specification</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-close-overlay aria-label="Close details">&times;</button>
    </div>
    <div class="drawer-body" id="detail-body"></div>
    <div class="drawer-foot" id="detail-foot"></div>
  </aside>

  <!-- Saved Drawer -->
  <aside class="drawer" id="saved-drawer" role="dialog" aria-modal="true" aria-label="Saved beans">
    <div class="drawer-head">
      <h2>Saved Shortlist</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-close-overlay aria-label="Close saved list">&times;</button>
    </div>
    <div class="drawer-body" id="saved-body"></div>
    <div class="drawer-foot">
      <button type="button" class="btn btn-sm" id="btn-clear-saved">Clear all</button>
      <button type="button" class="btn btn-primary btn-sm" id="btn-copy-saved">Copy shortlist</button>
    </div>
  </aside>

  <!-- Compare Modal -->
  <section class="modal" id="compare-modal" role="dialog" aria-modal="true" aria-label="Compare beans side by side">
    <div class="drawer-head">
      <h2>Side-by-Side Comparison</h2>
      <button type="button" class="btn btn-ghost btn-icon" data-close-overlay aria-label="Close comparison">&times;</button>
    </div>
    <div class="drawer-body" id="compare-body"></div>
  </section>

  <script id="catalog-data" type="application/json">{json_blob}</script>
  <script>{js_text}</script>
</body>
</html>
"""

    out = SITE_DIR / "index.html"
    out.write_text(page, encoding="utf-8")
    print(
        f"OK -> {out} ({out.stat().st_size:,} bytes) | "
        f"{roasted_count} roasted + {green_count} green = {total_count} lots"
    )


if __name__ == "__main__":
    main()
