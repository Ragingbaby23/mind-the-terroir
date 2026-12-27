# fetch_roasters.py - live catalog fetcher for all monitored roasteries -> data/beans.json
# Roasters:
#   - Prodigal (Shopify):  getprodigal.com/collections/roasted-coffee/products.json
#   - Sey      (Shopify):  www.seycoffee.com/collections/coffee/products.json
#   - Aviary   (Shopify):  aviary.coffee/products.json
#   - Archers  (Shopify):  archerscoffee.com/collections/all/products.json (paginated)
#   - Luna     (Shopify):  enjoylunacoffee.com/products.json (menu + archive history)
#   - Big Sur  (Shopify):  bigsurcafe.com/products.json
#   - Terraform (HTML):    www.terraformcoffee.com/collections/filter-beans (paginated)
#   - The Espresso Lab (HTML): theespressolab.com/products/specialty-coffee + product pages
#   - Tanat    (WooComm):  tanat.coffee/en/wp-json/wc/store/v1/products?category=18 (paginated)
#
# Per-roastery safe fallback: if any roaster fails (timeout, HTTP error, 0 results),
# log a clear warning and retain the existing snapshot for that roaster only.

from __future__ import annotations

import html
import json
import re
import subprocess
import time
import urllib.error
import urllib.request
from collections import Counter
from datetime import date, datetime, timezone
from pathlib import Path
from typing import Any, Callable

try:
    from curl_cffi import requests as _cffi_requests
except ImportError:  # pragma: no cover - optional transport fallback
    _cffi_requests = None

ROOT = Path(__file__).resolve().parent.parent
BEANS = ROOT / "data" / "beans.json"
HISTORY = ROOT / "data" / "roaster_history.json"
USER_AGENT = "Mozilla/5.0 (compatible; mind-the-terroir/1.0; +https://github.com/Ragingbaby23/mind-the-terroir)"
REQUEST_DELAY = 0.35
MAX_PAGES = 10

ROASTER_ORDER = (
    "Prodigal", "Sey", "Aviary", "Tanat", "Archers",
    "Luna", "The Espresso Lab", "Big Sur", "Terraform",
)

SHOPIFY_ROASTERS: dict[str, dict[str, Any]] = {
    "Prodigal": {
        "base_url": "https://getprodigal.com",
        "collection_url": "https://getprodigal.com/collections/roasted-coffee/products.json?limit=250&page={page}",
        "currency": "USD",
        "cookies": {"cart_currency": "USD", "localization": "US"},
        "product_type": "Roasted Coffee",
        "exclude_tags": {"giftcard", "goods", "b2bonly", "subscription"},
        "exclude_title": re.compile(
            r"subscription|gift\s*card|grinder\s*seasoning|seasoning\s*beans", re.I
        ),
    },
    "Sey": {
        "base_url": "https://www.seycoffee.com",
        "collection_url": "https://www.seycoffee.com/collections/coffee/products.json?limit=250&page={page}",
        "currency": "USD",
        "cookies": {"cart_currency": "USD", "localization": "US"},
        "product_type": None,
        "exclude_tags": {"subscription", "giftcard", "merch"},
        "exclude_title": re.compile(
            r"subscription|gift\s*card|tote|shirt|hat|mug|cup", re.I
        ),
    },
    "Aviary": {
        "base_url": "https://aviary.coffee",
        "collection_url": "https://aviary.coffee/products.json?limit=250&page={page}",
        "currency": "USD",
        "cookies": {"cart_currency": "USD", "localization": "US"},
        "product_type": "Coffee",
        "exclude_tags": {"subscription", "merch", "giftcard"},
        "exclude_title": re.compile(
            r"\bseason\b|subscription|reservation|gift\s*card|merch|shirt|hat|tote|mug",
            re.I,
        ),
    },
    "Archers": {
        "base_url": "https://archerscoffee.com",
        "collection_url": "https://archerscoffee.com/collections/all/products.json?limit=250&page={page}",
        "currency": "AED",
        "cookies": {"cart_currency": "AED", "localization": "AE"},
        "product_type": "Roasted Coffee",
        "exclude_tags": {"subscription", "giftcard"},
        "exclude_title": re.compile(
            r"capsule|subscription|drip|box of|gift\s*card|advent", re.I
        ),
    },
    "Luna": {
        "base_url": "https://enjoylunacoffee.com",
        "collection_url": "https://enjoylunacoffee.com/products.json?limit=250&page={page}",
        "currency": "CAD",
        "cookies": {"cart_currency": "CAD", "localization": "CA"},
        "product_type": "Coffee",
        "exclude_tags": {"subscriptions"},
        "exclude_title": re.compile(r"subscription|gift", re.I),
        # Luna sells out between monthly roasts; its current menu stays useful.
        "include_sold_out": True,
    },
    "Big Sur": {
        "base_url": "https://bigsurcafe.com",
        "collection_url": "https://bigsurcafe.com/products.json?limit=250&page={page}",
        "currency": "USD",
        "cookies": {"cart_currency": "USD", "localization": "US"},
        "product_type": None,
        "exclude_tags": set(),
        "exclude_title": re.compile(r"subscription|gift\s*card|drip|mug|cup\b|tote|shirt", re.I),
    },
}

TERRAFORM_BASE = "https://www.terraformcoffee.com"
TERRAFORM_START = f"{TERRAFORM_BASE}/collections/filter-beans"
ESPRESSO_LAB_BASE = "https://theespressolab.com"
ESPRESSO_LAB_LIST = f"{ESPRESSO_LAB_BASE}/products/specialty-coffee"

TANAT_CONFIG: dict[str, Any] = {
    "api_url": "https://tanat.coffee/en/wp-json/wc/store/v1/products?category=18&per_page=100&page={page}",
    "currency": "EUR",
    "exclude_categories": {
        "merchandising",
        "equipement",
        "accessoires-filtre",
        "accessoires-espresso",
        "thes",
        "tasses-a-cafe",
        "moulins",
        "grinders",
        "dripers-filters",
    },
    "exclude_taxonomies": {"pa_frequence"},
    "exclude_title": re.compile(
        r"subscription|abonnement|box\s*set|coffret|gift|carte\s*cadeau|capsule|drip\s*bag",
        re.I,
    ),
}

# Known coffee-producing countries (normalized display names)
COUNTRY_MAP: dict[str, str] = {
    "colombia": "Colombia",
    "colombie": "Colombia",
    "ethiopia": "Ethiopia",
    "ethiopie": "Ethiopia",
    "éthiopie": "Ethiopia",
    "panama": "Panama",
    "brazil": "Brazil",
    "brasil": "Brazil",
    "brésil": "Brazil",
    "bresil": "Brazil",
    "burundi": "Burundi",
    "costa rica": "Costa Rica",
    "ecuador": "Ecuador",
    "équateur": "Ecuador",
    "equateur": "Ecuador",
    "el salvador": "El Salvador",
    "salvador": "El Salvador",
    "guatemala": "Guatemala",
    "yemen": "Yemen",
    "yémen": "Yemen",
    "kenya": "Kenya",
    "rwanda": "Rwanda",
    "uganda": "Uganda",
    "ouganda": "Uganda",
    "honduras": "Honduras",
    "mexico": "Mexico",
    "mexique": "Mexico",
    "nicaragua": "Nicaragua",
    "peru": "Peru",
    "pérou": "Peru",
    "perou": "Peru",
    "indonesia": "Indonesia",
    "indonésie": "Indonesia",
    "india": "India",
    "inde": "India",
    "taiwan": "Taiwan",
    "japan": "Japan",
    "australia": "Australia",
    "china": "China",
    "chine": "China",
    "vietnam": "Vietnam",
    "thailand": "Thailand",
    "bolivia": "Bolivia",
    "bolivie": "Bolivia",
    "venezuela": "Venezuela",
    "congo": "Congo",
    "tanzania": "Tanzania",
    "tanzanie": "Tanzania",
    "zambia": "Zambia",
    "malawi": "Malawi",
    "zimbabwe": "Zimbabwe",
    "jamaica": "Jamaica",
    "myanmar": "Myanmar",
    "papua new guinea": "Papua New Guinea",
}

ARCHERS_COUNTRY_PREFIXES = {
    "colombia", "ethiopia", "panama", "brazil", "burundi", "costa", "ecuador",
    "el", "guatemala", "yemen", "kenya", "rwanda", "uganda", "honduras",
    "mexico", "nicaragua", "peru", "indonesia", "india", "taiwan", "japan",
    "australia", "usa", "china", "vietnam", "thailand", "sumatra", "java",
    "sulawesi", "bolivia", "venezuela", "congo", "tanzania", "zambia",
    "malawi", "zimbabwe", "portugal", "spain", "italy", "saudi", "emirates",
}

KNOWN_PROCESS = re.compile(
    r"\b(anaerobic\s+(?:washed|natural|honey)|mosto\s+washed|thermal\s+shock|washed|natural|honey|anaerobic|decaf|decaffeinated)\b",
    re.I,
)

AVIARY_PROCESS_TAGS = {
    "washed": "Washed",
    "natural": "Natural",
    "honey": "Honey",
    "anaerobic": "Anaerobic",
    "experimental": "Experimental",
    "yeast": "Yeast",
}

AVIARY_VARIETY_TAGS = {
    "gesha": "Gesha",
    "geisha": "Geisha",
    "pink bourbon": "Pink Bourbon",
    "bourbon": "Bourbon",
    "chiroso": "Chiroso",
    "catuai": "Catuai",
    "caturra": "Caturra",
    "typica": "Typica",
    "sidra": "Sidra",
    "sl9": "SL9",
    "sl28": "SL28",
    "sl34": "SL34",
    "pacamara": "Pacamara",
    "maragogype": "Maragogype",
    "heirloom": "Heirloom",
}

FRENCH_PROCESS_REPLACEMENTS = (
    (re.compile(r"\bAnaérobie\s+Naturel(?:le)?\b", re.I), "Anaerobic Natural"),
    (re.compile(r"\bAnaérobie\s+Lavée?\b", re.I), "Anaerobic Washed"),
    (re.compile(r"\bAnaérobie\b", re.I), "Anaerobic"),
    (re.compile(r"\bLavée?\b", re.I), "Washed"),
    (re.compile(r"\bNaturel(?:le)?\b", re.I), "Natural"),
    (re.compile(r"\bSemi[- ]Lavée?\b", re.I), "Semi-Washed"),
    (re.compile(r"\bde fermentation\b", re.I), "fermentation"),
)

FRENCH_NOTE_MAP = {
    "chocolat": "chocolate",
    "noisette": "hazelnut",
    "caramel": "caramel",
    "pêche": "peach",
    "fraise": "strawberry",
    "framboise": "raspberry",
    "myrtille": "blueberry",
    "cerise": "cherry",
    "mangue": "mango",
    "ananas": "pineapple",
    "agrumes": "citrus",
    "citron": "lemon",
    "orange": "orange",
    "bergamote": "bergamot",
    "jasmin": "jasmine",
    "fleur": "floral",
    "miel": "honey",
    "vanille": "vanilla",
    "amande": "almond",
    "prune": "plum",
    "abricot": "apricot",
    "fruit de la passion": "passion fruit",
}

# Tasting-note extraction patterns
NOTE_RE_CUP = re.compile(r"in the cup we find ([a-z][^.]*?)\.", re.I)
NOTE_RE_ANY = re.compile(r"we find ([a-z][^.]*?)\.", re.I)
NOTE_RE_NOTES_OF = re.compile(r"(?:tasting\s+)?notes\s+of\s+([a-z][^.;]*?)(?:\.|;|with\s+a|bringing)", re.I)
NOTE_RE_FEATURING = re.compile(r"featuring\s+([a-z][^.]*?)\.", re.I)
NOTE_RE_FLAVORS = re.compile(r"(?:flavors?\s+(?:are|include)|big\s+with)\s+([a-z][^.]*?)\.", re.I)
NOTE_RE_LIKE = re.compile(r"flavou?rs like\s+([a-z][^.]*?)\.", re.I)
NOTE_RE_BRINGS = re.compile(r"brings\s+([a-z][^.]*?)\.", re.I)


def strip_html(raw: str | None) -> str:
    text = html.unescape(raw or "")
    text = re.sub(r"<[^>]+>", " ", text)
    return re.sub(r"\s+", " ", text).strip()


def force_https(url: str | None) -> str:
    if not url:
        return ""
    if url.startswith("http://"):
        return "https://" + url[len("http://"):]
    return url


def fetch_json(url: str, cookies: dict[str, str] | None = None) -> Any:
    """Fetch JSON from url with polite headers and Shopify-safe TLS fallback."""
    if _cffi_requests is not None:
        resp = _cffi_requests.get(
            url,
            impersonate="chrome",
            cookies=cookies,
            headers={"Accept": "application/json, text/plain, */*"},
            timeout=25,
        )
        resp.raise_for_status()
        return resp.json()

    headers = {
        "User-Agent": USER_AGENT,
        "Accept": "application/json, text/plain, */*",
    }
    if cookies:
        headers["Cookie"] = "; ".join(f"{k}={v}" for k, v in cookies.items())

    req = urllib.request.Request(url, headers=headers)
    try:
        with urllib.request.urlopen(req, timeout=25) as r:
            return json.loads(r.read().decode("utf-8", errors="replace"))
    except urllib.error.HTTPError as exc:
        if exc.code not in (403, 429):
            raise
        # Fallback to system curl when Cloudflare/Shopify rejects urllib TLS fingerprint
        cmd = ["curl", "-fsSL", "--max-time", "25", "-H", "Accept: application/json"]
        if cookies:
            cmd += ["-b", "; ".join(f"{k}={v}" for k, v in cookies.items())]
        cmd.append(url)
        out = subprocess.check_output(cmd, text=True, encoding="utf-8", errors="replace")
        return json.loads(out)


def fetch_text(url: str) -> str:
    """Fetch an HTML page with the catalogue's own User-Agent."""
    # Terraform ignores the pagination cursor when Accept is exactly text/html.
    req = urllib.request.Request(url, headers={"User-Agent": USER_AGENT, "Accept": "*/*"})
    with urllib.request.urlopen(req, timeout=25) as r:
        return r.read().decode("utf-8", errors="replace")


def slugify(value: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", value.lower()).strip("-")


def parse_weight(text: str | None) -> int | None:
    m = re.search(r"\b(\d+(?:\.\d+)?)\s*(kilograms?|kg|grams?|g)\b", text or "", re.I)
    if not m:
        return None
    grams = float(m.group(1)) * (1000 if m.group(2).lower().startswith("k") else 1)
    return round(grams) or None


def product_weight(product: dict[str, Any]) -> int | None:
    """Weight of the variant whose price is shown, only when the shop states it in words."""
    variants = [v for v in product.get("variants") or [] if v.get("price")]
    pool = [v for v in variants if v.get("available")] or variants
    if not pool:
        return None
    cheapest = min(pool, key=lambda v: float(v["price"]))
    return parse_weight(cheapest.get("title")) or parse_weight(product.get("title"))


def min_price(product: dict[str, Any]) -> tuple[float | None, bool]:
    """Return cheapest available variant price and whether multiple distinct prices exist."""
    variants = product.get("variants") or []
    avail_prices = [
        float(v["price"]) for v in variants if v.get("available") and v.get("price")
    ]
    prices = avail_prices or [float(v["price"]) for v in variants if v.get("price")]
    if not prices:
        return None, False
    return min(prices), len(set(prices)) > 1


def in_stock(product: dict[str, Any]) -> bool:
    return any(v.get("available") for v in product.get("variants", []))


def normalize_country(raw: str) -> str:
    cleaned = re.sub(r"\s+", " ", html.unescape(raw or "")).strip()
    cleaned = re.sub(r"^100%\s*", "", cleaned, flags=re.I)
    if not cleaned:
        return ""
    if cleaned.lower() in ("global", "blend", "various", "multi-origin"):
        return "Blend"

    # Handle multi-origin strings like "Colombia & Ethiopia"
    if "&" in cleaned or "/" in cleaned:
        parts = re.split(r"\s*[&/]\s*", cleaned)
        mapped = [COUNTRY_MAP.get(p.lower(), p) for p in parts if p]
        if any(p.lower() in COUNTRY_MAP for p in parts):
            return " & ".join(mapped)

    # Handle "Region, Country" like "Huila, Colombia"
    if "," in cleaned:
        tail = cleaned.split(",")[-1].strip()
        if tail.lower() in COUNTRY_MAP:
            return COUNTRY_MAP[tail.lower()]

    if cleaned.lower() in COUNTRY_MAP:
        return COUNTRY_MAP[cleaned.lower()]
    return cleaned


def scan_country_in_text(text: str) -> str:
    lower = (text or "").lower()
    # Check multi-word countries first
    for key in sorted(COUNTRY_MAP.keys(), key=len, reverse=True):
        if re.search(rf"\b{re.escape(key)}\b", lower):
            return COUNTRY_MAP[key]
    if re.search(r"\bhuila\b|\bcauca\b|\burrao\b|\btolima\b", lower):
        return "Colombia"
    if re.search(r"\byirgacheffe\b|\bgedeb\b|\bguji\b|\bsidama\b|\bbensa\b", lower):
        return "Ethiopia"
    return ""


NOTE_NOISE_RE = re.compile(
    r"\b(?:knockout|offering|sensation|freshness|bring(?:s|ing)?|elegance|profile|balance|complexity|finish)\b",
    re.I,
)


def clean_note_list(raw: str) -> list[str]:
    if not raw:
        return []
    text = html.unescape(raw).strip().rstrip(".")
    if " profile of " in text.lower():
        text = re.split(r"\s+profile\s+of\s+", text, maxsplit=1, flags=re.I)[1]
    text = re.sub(
        r"\b(?:along with|combined with|with a hint of|with even a hint of|with undertones? of|with under tones? of|and the depth of|as well as)\b",
        ",",
        text,
        flags=re.I,
    )
    text = re.sub(r"\b(?:flavors?|notes?|charm of|undertones? of|under tones? of)\b", "", text, flags=re.I)
    text = text.replace(", and ", ", ").replace(" and ", ", ").replace(" & ", ", ")
    parts: list[str] = []
    for chunk in text.split(","):
        item = re.sub(
            r"^(?:a|an|the|luscious|juicy|glimmering|deep|fudgy|exotic|lovely|tropical|soft|clean|ripe|delicately|bright)\s+",
            "",
            chunk.strip(),
            flags=re.I,
        )
        item = re.sub(r"\s+", " ", item).strip(" .;:-\"'").lower()
        if 2 < len(item) <= 30 and not NOTE_NOISE_RE.search(item) and item not in parts:
            parts.append(item)
    return parts[:6]


def parse_notes(body_html: str | None) -> list[str]:
    text = strip_html(body_html)
    for pattern in (
        NOTE_RE_CUP,
        NOTE_RE_ANY,
        NOTE_RE_NOTES_OF,
        NOTE_RE_FEATURING,
        NOTE_RE_FLAVORS,
        NOTE_RE_LIKE,
        NOTE_RE_BRINGS,
    ):
        m = pattern.search(text)
        if m:
            notes = clean_note_list(m.group(1))
            if notes:
                return notes
    return []


def parse_process(title: str | None, body_html: str | None) -> str:
    text = (title or "") + " " + strip_html(body_html)
    m = KNOWN_PROCESS.search(text)
    return m.group(1).title() if m else ""


def parse_prodigal_fields(body_html: str | None) -> tuple[str, str]:
    """Extract (origin, process_variety) from Prodigal's structured body_html."""
    raw = html.unescape(body_html or "")
    text_lines = re.sub(r"<[^>]+>", "\n", raw)
    fields: dict[str, str] = {}
    for line in text_lines.splitlines():
        line = re.sub(r"\s+", " ", line).strip()
        for key in ("Process", "Variety", "Region", "Origin", "Country"):
            m = re.match(rf"^{key}\s*:\s*(.+)$", line, re.I)
            if m and key.lower() not in fields:
                fields[key.lower()] = m.group(1).strip()

    region_raw = fields.get("region") or fields.get("origin") or fields.get("country") or ""
    origin = normalize_country(region_raw) if region_raw else scan_country_in_text(strip_html(body_html))

    proc = fields.get("process", "").strip()
    var = fields.get("variety", "").strip()
    if var.lower() in ("mixed", "various", "n/a", "none"):
        var = ""
    if proc and var:
        process_variety = f"{proc} {var}"
    else:
        process_variety = proc or var or parse_process("", body_html)
    return origin, process_variety


def parse_aviary_fields(product: dict[str, Any]) -> tuple[str, str]:
    """Extract (origin, process_variety) from Aviary tags & body_html."""
    tags = [str(t).strip().lower() for t in (product.get("tags") or [])]
    origin = ""
    for tag in tags:
        if tag in COUNTRY_MAP:
            origin = COUNTRY_MAP[tag]
            break
    if not origin:
        origin = scan_country_in_text(strip_html(product.get("body_html")))

    procs = [AVIARY_PROCESS_TAGS[t] for t in tags if t in AVIARY_PROCESS_TAGS]
    varieties = [AVIARY_VARIETY_TAGS[t] for t in tags if t in AVIARY_VARIETY_TAGS]
    if procs and varieties:
        process_variety = f"{' / '.join(procs)} {' / '.join(varieties)}"
    elif procs or varieties:
        process_variety = " / ".join(procs or varieties)
    else:
        process_variety = parse_process(product.get("title"), product.get("body_html"))
    return origin, process_variety


def labelled_fields(body_html: str | None) -> dict[str, str]:
    """Read 'Label: value' lines from a product description."""
    raw = re.sub(r"<\s*(?:br|/p|/div|/li)[^>]*>", "\n", body_html or "", flags=re.I)
    fields: dict[str, str] = {}
    for line in html.unescape(re.sub(r"<[^>]+>", "", raw)).splitlines():
        m = re.match(r"^\s*([A-Za-z][A-Za-z ]{2,24}?)\s*[:：]\s*(.+?)\s*$", line)
        if m:
            fields.setdefault(m.group(1).lower(), re.sub(r"\s+", " ", m.group(2)))
    return fields


def labelled_notes(body_html: str | None) -> list[str]:
    fields = labelled_fields(body_html)
    for key in ("flavor notes", "tasting notes", "flavor"):
        if fields.get(key):
            return clean_note_list(fields[key])
    return []


TITLE_PROCESS = re.compile(
    r"\b(anaerobic (?:washed|natural|honey)|semi-washed|washed|natural|honey)\b", re.I
)


def join_process(process: str, variety: str) -> str:
    return " · ".join(p for p in (process.strip(), variety.strip()) if p)


def parse_big_sur_fields(title: str, body_html: str | None) -> tuple[str, str, str]:
    fields = labelled_fields(body_html)
    origin = normalize_country(fields.get("country", "")) or scan_country_in_text(title)
    name = re.sub(r"^\s*[\d/]+\s+(?:New Season|Best of Panama)\s*-?\s*", "", title, flags=re.I)
    name = re.sub(r"\s*-\s*\d+\s*g\s*$", "", name, flags=re.I)
    name = re.sub(r"[\u3000-\u9fff·]+[\s\w]*$", "", name).strip(" -")
    if origin and name.lower().startswith(origin.lower() + " "):
        name = name[len(origin):].strip()
    m = TITLE_PROCESS.search(title) or TITLE_PROCESS.search(
        fields.get("process") or fields.get("processing") or ""
    )
    process = m.group(1).title() if m else ""
    return re.sub(r"\s+", " ", name), origin, join_process(process, fields.get("variety", ""))


LUNA_VARIETIES = re.compile(
    r"\b(pink bourbon|yellow caturra|caturra|gesha|pacas|sidra|chiroso|tabi|java|papayo|aj[ií]|"
    r"parainema|ihcafe\s*90|castillo|batian|sl28|sl34|kurume|wolisho|dega|741\d\d)\b",
    re.I,
)
LUNA_BODY_PROCESS = re.compile(
    r"processed as (?:a |an )?(?:traditional )?(anaerobic natural|washed|natural|honey)\b", re.I
)


def parse_luna_fields(title: str, body_html: str | None) -> tuple[str, str, str]:
    """'Producer (Variety) | Region, Country (2026)' -> name, origin, process and variety."""
    name = title.rsplit("|", 1)[0].strip() if "|" in title else title.strip()
    body = strip_html(body_html)
    origin = scan_country_in_text(title) or scan_country_in_text(body)
    m = TITLE_PROCESS.search(title) or LUNA_BODY_PROCESS.search(body)
    process = "Decaf" if re.search(r"\bdecaf\b", title, re.I) else (m.group(1).title() if m else "")
    found = [v if re.match(r"(?i)sl|ih|7", v) else v.title() for v in LUNA_VARIETIES.findall(title)]
    return name, origin, join_process(process, ", ".join(dict.fromkeys(found)))


def split_origin_title(title: str, roaster: str) -> tuple[str, str]:
    """Archers: 'Colombia - Finca X' -> ('Colombia', 'Finca X') if head is a country.
    Sey: '2026 Chelbessa; 2nd Selection - Ethiopia' -> ('Ethiopia', '2026 Chelbessa; 2nd Selection')."""
    clean_title = html.unescape(title or "").strip()
    if " - " not in clean_title:
        return "", clean_title
    head, tail = clean_title.split(" - ", 1)
    head = head.strip()
    tail = tail.strip()
    if roaster == "Archers":
        first = head.split()[0].lower() if head.split() else ""
        if first in ARCHERS_COUNTRY_PREFIXES:
            return head, tail
        return "", clean_title
    if roaster == "Sey":
        return tail, head
    return "", clean_title


def should_include_shopify_product(product: dict[str, Any], cfg: dict[str, Any]) -> bool:
    if not in_stock(product) and not cfg.get("include_sold_out"):
        return False
    if cfg.get("product_type") and product.get("product_type") != cfg["product_type"]:
        return False
    tags = {str(t).strip().lower() for t in (product.get("tags") or [])}
    if cfg.get("exclude_tags") and (tags & cfg["exclude_tags"]):
        return False
    title = html.unescape(product.get("title") or "")
    if cfg.get("exclude_title") and cfg["exclude_title"].search(title):
        return False
    return True


def shopify_bean(
    roaster: str,
    product: dict[str, Any],
    cfg: dict[str, Any],
    today: str | None = None,
) -> dict[str, Any]:
    today_str = today or date.today().isoformat()
    raw_title = html.unescape(product.get("title") or "").strip()

    if roaster in ("Sey", "Archers"):
        origin, name = split_origin_title(raw_title, roaster)
        if roaster == "Sey" and not origin:
            origin = scan_country_in_text(raw_title + " " + strip_html(product.get("body_html")))
        process_variety = parse_process(raw_title, product.get("body_html"))
    elif roaster == "Prodigal":
        name = raw_title
        origin, process_variety = parse_prodigal_fields(product.get("body_html"))
    elif roaster == "Aviary":
        name = raw_title
        origin, process_variety = parse_aviary_fields(product)
    elif roaster == "Luna":
        name, origin, process_variety = parse_luna_fields(raw_title, product.get("body_html"))
    elif roaster == "Big Sur":
        name, origin, process_variety = parse_big_sur_fields(raw_title, product.get("body_html"))
    else:
        name = raw_title
        origin = scan_country_in_text(strip_html(product.get("body_html")))
        process_variety = parse_process(raw_title, product.get("body_html"))

    price, from_flag = min_price(product)
    img = force_https((product.get("images") or [{}])[0].get("src"))
    published = (product.get("published_at") or "")[:10]
    tags_lower = {str(t).strip().lower() for t in (product.get("tags") or [])}
    is_new = "new" in tags_lower
    if not is_new and published:
        try:
            is_new = (date.fromisoformat(today_str) - date.fromisoformat(published)).days <= 30
        except ValueError:
            is_new = False

    return {
        "id": f"{slugify(roaster)}-{product['handle']}",
        "roaster": roaster,
        "name": name,
        "origin": origin or "",
        "process_variety": process_variety or "",
        "tasting_notes": labelled_notes(product.get("body_html"))
        or parse_notes(product.get("body_html")),
        "weight_g": product_weight(product),
        "price": {
            "amount": price,
            "currency": cfg["currency"],
            "from": from_flag,
        },
        "availability": "available" if in_stock(product) else "sold_out",
        "is_new": is_new,
        "url": f"{cfg['base_url']}/products/{product['handle']}",
        "url_verified": True,
        "last_updated": today_str,
        "image": img,
    }


def translate_french_process(raw: str) -> str:
    text = html.unescape(raw or "").strip()
    for pat, repl in FRENCH_PROCESS_REPLACEMENTS:
        text = pat.sub(repl, text)
    return text


def should_include_tanat_product(item: dict[str, Any]) -> bool:
    if not item.get("is_in_stock"):
        return False
    cat_slugs = {c.get("slug", "").lower() for c in (item.get("categories") or [])}
    if cat_slugs & TANAT_CONFIG["exclude_categories"]:
        return False
    taxonomies = {a.get("taxonomy", "").lower() for a in (item.get("attributes") or [])}
    if taxonomies & TANAT_CONFIG["exclude_taxonomies"]:
        return False
    name = html.unescape(item.get("name") or "")
    if TANAT_CONFIG["exclude_title"].search(name):
        return False
    return True


def tanat_bean(item: dict[str, Any], today: str | None = None) -> dict[str, Any]:
    today_str = today or date.today().isoformat()
    name = html.unescape(item.get("name") or "").strip()

    attrs: dict[str, list[str]] = {}
    for attr in item.get("attributes") or []:
        tax = attr.get("taxonomy") or ""
        terms = [html.unescape(t.get("name") or "").strip() for t in (attr.get("terms") or [])]
        attrs[tax] = [t for t in terms if t]

    # Origin
    countries = [normalize_country(c) for c in attrs.get("pa_country", [])]
    if countries:
        origin = " & ".join(dict.fromkeys(countries))
    else:
        combined_text = (
            name
            + " "
            + strip_html(item.get("short_description"))
            + " "
            + strip_html(item.get("description"))
        )
        origin = scan_country_in_text(combined_text)

    # Process & Variety
    procs = [translate_french_process(p) for p in attrs.get("pa_process", [])]
    varieties = attrs.get("pa_varietal", [])
    pv_parts = []
    if procs:
        pv_parts.append(" / ".join(dict.fromkeys(procs)))
    if varieties:
        pv_parts.append(", ".join(dict.fromkeys(varieties)))
    process_variety = " · ".join(pv_parts) if pv_parts else parse_process(name, item.get("short_description"))

    # Tasting notes
    raw_notes = attrs.get("pa_aromatique", [])
    if raw_notes:
        tasting_notes = [FRENCH_NOTE_MAP.get(n.lower(), n.lower()) for n in raw_notes]
    else:
        tasting_notes = parse_notes(item.get("short_description")) or parse_notes(item.get("description"))

    # Price
    prices = item.get("prices") or {}
    minor_unit = int(prices.get("currency_minor_unit", 2))
    scale = 10 ** minor_unit
    price_range = prices.get("price_range") or {}
    min_raw = price_range.get("min_amount") or prices.get("price")
    max_raw = price_range.get("max_amount")
    amount = round(int(min_raw) / scale, 2) if min_raw is not None else None
    from_flag = bool(min_raw and max_raw and str(min_raw) != str(max_raw))
    currency = prices.get("currency_code") or TANAT_CONFIG["currency"]

    img = force_https((item.get("images") or [{}])[0].get("src"))

    return {
        "id": f"tanat-{item['slug']}",
        "roaster": "Tanat",
        "name": name,
        "origin": origin or "",
        "process_variety": process_variety or "",
        "tasting_notes": tasting_notes,
        "price": {
            "amount": amount,
            "currency": currency,
            "from": from_flag,
        },
        "availability": "available" if item.get("is_in_stock") else "sold_out",
        "is_new": False,
        "url": item.get("permalink") or "",
        "url_verified": True,
        "last_updated": today_str,
        "image": img,
    }


def fetch_shopify_roaster(
    roaster: str,
    cfg: dict[str, Any],
    fetcher: Callable[..., Any] = fetch_json,
    delay: float = REQUEST_DELAY,
    today: str | None = None,
) -> list[dict[str, Any]]:
    products: list[dict[str, Any]] = []
    for page in range(1, MAX_PAGES + 1):
        url = cfg["collection_url"].format(page=page)
        payload = fetcher(url, cookies=cfg.get("cookies"))
        batch = payload.get("products", []) if isinstance(payload, dict) else []
        if not batch:
            break
        products.extend(batch)
        if len(batch) < 250:
            break
        if delay > 0:
            time.sleep(delay)

    filtered = [p for p in products if should_include_shopify_product(p, cfg)]
    return [shopify_bean(roaster, p, cfg, today=today) for p in filtered]


def fetch_tanat(
    fetcher: Callable[..., Any] = fetch_json,
    delay: float = REQUEST_DELAY,
    today: str | None = None,
) -> list[dict[str, Any]]:
    items: list[dict[str, Any]] = []
    for page in range(1, MAX_PAGES + 1):
        url = TANAT_CONFIG["api_url"].format(page=page)
        batch = fetcher(url, cookies=None)
        if not isinstance(batch, list) or not batch:
            break
        items.extend(batch)
        if len(batch) < 100:
            break
        if delay > 0:
            time.sleep(delay)

    filtered = [it for it in items if should_include_tanat_product(it)]
    return [tanat_bean(it, today=today) for it in filtered]


def fetch_luna_history(
    fetcher: Callable[..., Any] = fetch_json, delay: float = REQUEST_DELAY
) -> list[dict[str, str]]:
    """Past Luna releases. Used for the roastery analysis, never listed as on sale."""
    cfg = SHOPIFY_ROASTERS["Luna"]
    history: list[dict[str, str]] = []
    for page in range(1, MAX_PAGES + 1):
        payload = fetcher(cfg["collection_url"].format(page=page), cookies=cfg["cookies"])
        batch = payload.get("products", [])
        for p in batch:
            if p.get("product_type") != "Archive":
                continue
            name, origin, pv = parse_luna_fields(
                html.unescape(p.get("title") or ""), p.get("body_html")
            )
            history.append(
                {"id": f"luna-{p['handle']}", "name": name, "origin": origin, "process_variety": pv}
            )
        if len(batch) < 250:
            break
        if delay > 0:
            time.sleep(delay)
    return history


def page_bean(roaster: str, slug: str, url: str, today: str | None, **fields: Any) -> dict[str, Any]:
    return {
        "id": f"{slugify(roaster)}-{slug}",
        "roaster": roaster,
        **fields,
        "availability": "available",
        "is_new": False,
        "url": url,
        "url_verified": True,
        "last_updated": today or date.today().isoformat(),
    }


def fetch_terraform(
    page_fetcher: Callable[[str], str] = fetch_text,
    delay: float = REQUEST_DELAY,
    today: str | None = None,
) -> list[dict[str, Any]]:
    beans: dict[str, dict[str, Any]] = {}
    url = TERRAFORM_START
    for _ in range(MAX_PAGES):
        page = page_fetcher(url)
        known = len(beans)
        for slug, card in re.findall(
            r'<a class="product-item[^"]*"[^>]*?href="/products/([\w-]+)"[^>]*>(.*?)</a>', page, re.S
        ):
            title_m = re.search(r'<img[^>]*?alt="([^"]+)"', card)
            price_m = re.search(r"\$(\d[\d,]*\.\d\d)", strip_html(card))
            if not title_m or not price_m:
                continue
            title = html.unescape(title_m.group(1)).strip()
            rows = {
                strip_html(k).lower(): strip_html(v)
                for k, v in re.findall(r"<dt[^>]*>(.*?)</dt>\s*<dd[^>]*>(.*?)</dd>", card, re.S)
            }
            # Multi-lot listings name their processes under "Selection" instead.
            process = rows.get("process", "")
            if not process and TITLE_PROCESS.search(rows.get("selection", "")):
                process = rows["selection"]
            head, _, tail = title.partition(" - ")
            origin = COUNTRY_MAP.get(head.strip().lower(), "")
            img_m = re.search(r'<img[^>]*?\ssrc="([^"]+)"', card)
            beans[slug] = page_bean(
                "Terraform", slug, f"{TERRAFORM_BASE}/products/{slug}", today,
                name=tail.strip() if origin and tail else title,
                origin=origin or scan_country_in_text(rows.get("region", "") + " " + title),
                process_variety=join_process(process, rows.get("variety", "")),
                tasting_notes=clean_note_list(rows.get("tasting note", "").replace("+", ",")),
                weight_g=None,
                price={
                    "amount": float(price_m.group(1).replace(",", "")),
                    "currency": "USD",
                    "from": "–" in strip_html(card)[-24:],
                },
                image=force_https(html.unescape(img_m.group(1))) if img_m else "",
            )
        next_m = re.search(r'href="(/collections/filter-beans\?direction=next[^"]+)"', page)
        if not next_m or len(beans) == known:
            break
        url = TERRAFORM_BASE + html.unescape(next_m.group(1))
        if delay > 0:
            time.sleep(delay)
    return list(beans.values())


def parse_espresso_lab_page(page: str, slug: str, today: str | None) -> dict[str, Any] | None:
    """Return a bean, or None for gear and sold-out lots."""
    item: dict[str, Any] = {}
    for block in re.findall(r'<script type="application/ld\+json">(.*?)</script>', page, re.S):
        try:
            data = json.loads(block)
        except json.JSONDecodeError:
            continue
        if isinstance(data, dict) and data.get("@type") == "Product":
            item = data
    rows = {
        strip_html(k).rstrip(" :").lower(): strip_html(v)
        for k, v in re.findall(
            r'class="label">(.*?)</span>\s*<span class="value">(.*?)</span>', page, re.S
        )
    }
    offer = item.get("offers") or {}
    if not rows.get("process type") or not str(offer.get("availability", "")).endswith("InStock"):
        return None
    country = re.search(r'class="jc-brand">(.*?)</div>', page, re.S)
    tags = re.search(r'class="tasting-tags">(.*?)</div>', page, re.S)
    process = re.sub(
        r"^(Washed|Natural|Honey) Anaerobic$", r"Anaerobic \1", rows["process type"], flags=re.I
    )
    variety = rows.get("variety", "")
    images = item.get("image") or [""]
    weight = (item.get("weight") or {}).get("value")
    return page_bean(
        "The Espresso Lab", slug, f"{ESPRESSO_LAB_BASE}/products-details/{slug}", today,
        name=html.unescape(item.get("name") or slug).strip(),
        origin=normalize_country(strip_html(country.group(1))) if country else "",
        process_variety=join_process(process, "" if variety.lower() == "mixed" else variety),
        tasting_notes=[
            strip_html(n).lower() for n in re.findall(r"<span>(.*?)</span>", tags.group(1), re.S)
        ] if tags else [],
        weight_g=int(weight) if weight else None,
        price={
            "amount": float(offer["price"]),
            "currency": offer.get("priceCurrency", "AED"),
            "from": False,
        },
        image=force_https(images[0] if isinstance(images, list) else images),
    )


def fetch_espresso_lab(
    page_fetcher: Callable[[str], str] = fetch_text,
    delay: float = REQUEST_DELAY,
    today: str | None = None,
) -> list[dict[str, Any]]:
    listing = page_fetcher(ESPRESSO_LAB_LIST)
    slugs = list(dict.fromkeys(re.findall(r"/products-details/([a-z0-9][\w-]*)", listing)))
    beans: dict[tuple[str, float], dict[str, Any]] = {}
    failed = 0
    for slug in slugs:
        if delay > 0:
            time.sleep(delay)
        try:
            bean = parse_espresso_lab_page(
                page_fetcher(f"{ESPRESSO_LAB_BASE}/products-details/{slug}"), slug, today
            )
        except Exception as exc:
            failed += 1
            print(f"[WARNING] [The Espresso Lab] {slug} skipped ({exc})")
            continue
        if bean:
            # The shop lists the filter and espresso roast of one lot separately.
            beans.setdefault((bean["name"], bean["price"]["amount"]), bean)
    if slugs and failed > len(slugs) / 2:
        raise RuntimeError(f"{failed} of {len(slugs)} product pages failed")
    return list(beans.values())


def update_beans_data(
    existing_data: dict[str, Any],
    fetcher: Callable[..., Any] = fetch_json,
    page_fetcher: Callable[[str], str] = fetch_text,
    delay: float = REQUEST_DELAY,
    today: str | None = None,
) -> tuple[dict[str, Any], dict[str, dict[str, Any]]]:
    """Fetch all roasters with per-roaster safe fallback.

    Returns (updated_data, summary_per_roaster).
    """
    existing_beans = existing_data.get("beans", [])
    by_roaster_old: dict[str, list[dict[str, Any]]] = {}
    for b in existing_beans:
        by_roaster_old.setdefault(b["roaster"], []).append(b)

    merged_beans: list[dict[str, Any]] = []
    summary: dict[str, dict[str, Any]] = {}
    any_success = False

    for roaster in ROASTER_ORDER:
        old_list = by_roaster_old.get(roaster, [])
        try:
            if roaster == "Tanat":
                fresh = fetch_tanat(fetcher=fetcher, delay=delay, today=today)
            elif roaster == "Terraform":
                fresh = fetch_terraform(page_fetcher, delay=delay, today=today)
            elif roaster == "The Espresso Lab":
                fresh = fetch_espresso_lab(page_fetcher, delay=delay, today=today)
            else:
                fresh = fetch_shopify_roaster(
                    roaster,
                    SHOPIFY_ROASTERS[roaster],
                    fetcher=fetcher,
                    delay=delay,
                    today=today,
                )

            if not fresh:
                print(
                    f"[WARNING] [{roaster}] 0 beans returned — retaining {len(old_list)} snapshot beans"
                )
                merged_beans.extend(old_list)
                summary[roaster] = {
                    "status": "fallback_empty",
                    "before": len(old_list),
                    "after": len(old_list),
                }
            else:
                print(f"[{roaster}] {len(fresh)} beans (was {len(old_list)})")
                merged_beans.extend(fresh)
                summary[roaster] = {
                    "status": "updated",
                    "before": len(old_list),
                    "after": len(fresh),
                }
                any_success = True
        except Exception as exc:
            print(
                f"[WARNING] [{roaster}] fetch failed ({exc}) — retaining {len(old_list)} snapshot beans"
            )
            merged_beans.extend(old_list)
            summary[roaster] = {
                "status": "fallback_error",
                "error": str(exc),
                "before": len(old_list),
                "after": len(old_list),
            }

        if delay > 0:
            time.sleep(delay)

    # Preserve any extra roaster not in ROASTER_ORDER
    for roaster, beans in by_roaster_old.items():
        if roaster not in ROASTER_ORDER:
            merged_beans.extend(beans)

    updated = json.loads(json.dumps(existing_data))
    if not any_success:
        print("[ERROR] All roasters failed — leaving beans.json unchanged")
        return updated, summary

    updated["beans"] = merged_beans
    updated.setdefault("meta", {})
    updated["meta"]["updated_at"] = datetime.now(timezone.utc).isoformat(timespec="seconds")
    counts = Counter(b["roaster"] for b in merged_beans)
    updated["meta"]["note"] = "beans per roaster: " + ", ".join(
        f"{r} {c}" for r, c in sorted(counts.items())
    )
    return updated, summary


def update_history() -> None:
    """Refresh the archive used by roastery pages. A failure keeps the previous file."""
    try:
        history = fetch_luna_history()
    except Exception as exc:
        print(f"[WARNING] [Luna archive] fetch failed ({exc}) — keeping previous file")
        return
    if history:
        HISTORY.write_text(
            json.dumps({"Luna": history}, indent=1, ensure_ascii=False) + "\n", encoding="utf-8"
        )
        print(f"[Luna archive] {len(history)} past releases")


def main() -> None:
    update_history()
    data = json.loads(BEANS.read_text(encoding="utf-8"))
    updated, summary = update_beans_data(data)
    if not any(s["status"] == "updated" for s in summary.values()):
        print("TOTAL 0 roasters updated — skipping write to beans.json")
        return
    BEANS.write_text(
        json.dumps(updated, indent=1, ensure_ascii=False) + "\n", encoding="utf-8"
    )
    print(f"beans.json total: {len(updated['beans'])}")


if __name__ == "__main__":
    main()
