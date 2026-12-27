"""Static site generator for Mind the Terroir.

Reads the catalogue in data/ and writes a bilingual multi-page site to site/dist/:
landing, coffees, green coffee, a roastery index and one page per roastery.
English lives at the root and Indonesian under id/. Links are relative, so the
site works both at a GitHub Pages project path and on its own domain.
"""

from __future__ import annotations

import html
import json
import re
import shutil
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
LANGS = ("en", "id")

# Approximate FX rates to USD for cross-roaster comparison (aligned with ai/loader.py).
RATE_TO_USD = {"USD": 1.0, "EUR": 1.08, "AED": 0.2723, "CNY": 0.14, "CAD": 0.72}
SYMBOL = {"USD": "$", "EUR": "€", "CNY": "¥", "AED": "AED ", "CAD": "CA$"}

FAVICON = (
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E"
    "%3Crect width='32' height='32' rx='8' fill='%23000'/%3E"
    "%3Ccircle cx='16' cy='16' r='10' fill='%2348484b'/%3E"
    "%3Ccircle cx='19' cy='13' r='3.4' fill='%237ab8f5'/%3E%3C/svg%3E"
)


# ---------------------------------------------------------------- helpers


def esc(value: Any) -> str:
    text = "" if value is None else str(value)
    return html.escape(re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", text), quote=True)


def safe_url(value: Any) -> str:
    """Allow only http(s) URLs to prevent javascript: or data: injection."""
    text = str(value or "").strip()
    return text if text.lower().startswith(("https://", "http://")) else ""


def photo_url(value: Any, width: int) -> str:
    """HTTPS product photo. Shopify resizes on request; other shops serve the original."""
    url = re.sub(r"^http://", "https://", safe_url(value), flags=re.I)
    if not url.startswith("https://cdn.shopify.com/"):
        return url
    base, _, query = url.partition("?")
    keep = [q for q in query.split("&") if q and q.split("=")[0] not in ("width", "height", "crop")]
    return base + "?" + "&".join([*keep, f"width={width}"])


def safe_json_for_script(payload: Any) -> str:
    raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
    for char in "&<>\u2028\u2029":
        raw = raw.replace(char, f"\\u{ord(char):04x}")
    return raw


def money(amount: float, currency: str, lang: str) -> str:
    text = f"{amount:,.2f}" if round(amount % 1, 2) else f"{amount:,.0f}"
    if lang == "id":
        text = text.translate(str.maketrans(",.", ".,"))
    return SYMBOL.get(currency, currency + " ") + text


def to_usd(amount: Any, currency: str) -> float | None:
    rate = RATE_TO_USD.get(currency)
    return None if amount is None or rate is None else round(float(amount) * rate, 2)


FRENCH = (
    (r"Co-fermentation avec de l'hibiscus", "Hibiscus co-fermentation"),
    (r"Fermentation prolongée avec levures", "Extended yeast fermentation"),
    (r"Fermentation prolongée", "Extended fermentation"),
    (r"Fermentation à froid", "Cold fermentation"),
    (r"Choc Thermique", "Thermal shock"),
    (r"Séchage Contrôlé", "Controlled drying"),
    (r"Anaerobic avancée", "Advanced anaerobic"),
    (r"Submergé", "Submerged"),
    (r"Oxydation", "Oxidation"),
    (r"Bourbon Rouge", "Red Bourbon"),
)


def clean_process(text: Any) -> str:
    out = str(text or "").strip()
    for pattern, replacement in FRENCH:
        out = re.sub(pattern, replacement, out, flags=re.I)
    return out


EXPERIMENTAL = re.compile(
    r"anaerob|anerob|anoxi|experiment|ferment|thermal|froid|cold|macerat|oxid|nitro|lactic|\basd\b"
    r"|yeast|mosto|\bcm\b|\bdrd\b|dark room|bioinnov|river flow|inocul|\brh\b",
    re.I,
)


def process_group(text: str) -> str:
    low = text.lower()
    if "decaf" in low:
        return "Decaf"
    if low.startswith(("primarily washed", "wet process")):
        return "Washed"
    if "wet hulled" in low:
        return "Wet hulled"
    if EXPERIMENTAL.search(low.replace("zero fermentation", "")):
        return "Experimental"
    found = [k for k in ("Honey", "Natural", "Washed") if k.lower() in low]
    return "Unknown" if not found else found[0] if len(found) == 1 else "Mixed"


PROCESS_ORDER = ("Washed", "Natural", "Honey", "Experimental", "Wet hulled", "Decaf", "Unknown")


def process_tags(text: str) -> list[str]:
    """Filter values for one coffee. A lot with two processes is found under both."""
    group = process_group(text)
    if group != "Mixed":
        return [group]
    return [k for k in ("Washed", "Natural", "Honey") if k.lower() in text.lower()]


# Checked in this order after blossoms and look-alike words are taken out.
FLAVOURS = {
    "floral": r"florals?|flowers?|wildflower|blossoms?|jasmine|rose|violet|lavender|lilac|magnolia|gardenia"
              r"|hibiscus|honeysuckle|elderflower|chamomile|freesia|potpourri",
    "citrus": r"citrus|lemons?|lemonade|limes?|limoncello|oranges?|mandarins?|clementines?|tangerines?|grapefruit"
              r"|pomelo|yuzu|bergamot|kumquat|calamansi|marmalade",
    "berry": r"(?:\w+)?berry|(?:\w+)?berries|(?:black)?currants?|red fruits?",
    "stone": r"peach(?:es)?|apricots?|plums?|prunes?|cherry|cherries|nectarines?|stone fruits?",
    "tropical": r"mango(?:es)?|passion ?fruit|pineapple|lychee|longan|tropical|banana|honeydew|melon|cantaloupe|coconut",
    "fruit": r"apples?|pears?|grapes?|figs?|raisins?|pomegranate|hawthorn|persimmon|jujube|dates?|rhubarb|tamarind"
             r"|dried fruits?|tree tomato",
    "sweet": r"caramel(?:ized)?|honey|honeyed|sugars?|sugarcane|cane juice|molasses|maple|toffee|butterscotch|syrup"
             r"|candy|candied|vanilla|nougat|panela|agave|dulce de leche|sweetness|snickerdoodle|marzipan|praline",
    "chocolate": r"(?:\w+-)?chocolate|cocoa|cacao|carob|fudge",
    "nuts": r"nuts?|nutty|almonds?|hazelnuts?|walnuts?|pistachio|pecan|praline|marzipan|sesame|tahini",
    "tea": r"teas?|rooibos|sencha|matcha|darjeeling|english breakfast|lemongrass|eucalyptus|herbs?|herbaceous|rue|basil"
           r"|coriander",
    "spice": r"spices?|spiced|cinnamon|cloves?|ginger|cedar|tob+ac+o|juniper berry|woody|snickerdoodle",
    "wine": r"wine|winey|brandy|rum|liqueur|cider|beer|ferment\w*",
}
FLAVOUR_RE = {k: re.compile(rf"\b(?:{v})\b", re.I) for k, v in FLAVOURS.items()}


def flavour_tags(notes: list[str]) -> list[str]:
    """Flavour families named in the tasting notes. Nothing is guessed from origin or process."""
    found = set()
    for note in notes:
        plain = re.sub(r"\b(?:orange|cherry|coffee|red) (blossoms?)\b", r"\1", note, flags=re.I)
        plain = plain if "juniper" not in plain.lower() else "spice"
        hits = {k for k, pattern in FLAVOUR_RE.items() if pattern.search(plain)}
        if not hits & {"citrus", "berry", "stone", "tropical", "fruit"} and re.search(r"\bfruit(?:s|y|ed)?\b", plain, re.I):
            hits.add("fruit")
        found |= hits
    return [k for k in FLAVOURS if k in found]


VARIETIES = (
    ("Gesha", r"ge(?:i)?sha"), ("Pink Bourbon", r"pink bourbon"), ("Typica Mejorado", r"typica mejorado"),
    ("Ethiopian selections (741xx)", r"\b741\d\d\b"), ("Ethiopian landrace", r"heirloom|landrace|wolisho|kurume"),
    ("Sidra", r"sidra"), ("Caturra", r"caturra"), ("Catuai", r"catua[ií]"), ("Castillo", r"castillo"),
    ("SL28 / SL34", r"\bsl ?(?:28|34)\b"), ("Chiroso", r"chiroso"), ("Parainema", r"parainema"),
    ("Pacas", r"\bpacas\b"), ("Pacamara", r"pacamara"), ("Java", r"\bjava\b"), ("Laurina", r"laurina"),
    ("Eugenioides", r"eugenioides"), ("Bourbon", r"(?<!pink )\bbourbon\b(?! sidra)"),
)


def split_origins(origin: str) -> list[str]:
    parts = [p.strip() for p in re.split(r"\s*[&/]\s*", origin or "") if p.strip()]
    return [p for p in parts if p != "Blend"]


def analyse(beans: list[dict[str, Any]], history: list[dict[str, Any]]) -> dict[str, Any]:
    """Summarise what a roastery buys. Every number is a count of listed coffees."""
    seen = {b.get("id") for b in beans}
    pool = beans + [h for h in history if h.get("id") not in seen]
    origins: Counter[str] = Counter()
    processes: Counter[str] = Counter()
    varieties: Counter[str] = Counter()
    notes: Counter[str] = Counter()
    noted = 0
    for bean in pool:
        origins.update(split_origins(bean.get("origin") or "") or ["Unknown"])
        process = clean_process(bean.get("process_variety"))
        processes[process_group(process)] += 1
        text = f"{process} {bean.get('name') or ''}"
        varieties.update(v for v, pattern in VARIETIES if re.search(pattern, text, re.I))
        listed = {str(n).lower() for n in bean.get("tasting_notes") or [] if len(str(n)) <= 22}
        listed -= NOT_NOTES
        noted += bool(listed)
        notes.update(sorted(listed))
    return {
        "total": len(pool), "current": len(beans), "history": len(pool) - len(beans),
        "origins": origins.most_common(), "processes": processes.most_common(),
        "varieties": varieties.most_common(6), "notes": [n for n, _ in notes.most_common(8)],
        "noted": noted,
    }


NOT_NOTES = {"coffees from ethiopia", "colombia", "excellent density", "ethiopia"}


# ---------------------------------------------------------------- normalised rows


def normalize_roasted(beans: list[dict[str, Any]]) -> list[dict[str, Any]]:
    items = []
    for b in beans:
        price = b.get("price") if isinstance(b.get("price"), dict) else {}
        currency = str(price.get("currency") or "USD").upper()
        items.append({
            "name": str(b.get("name") or "").strip() or "Untitled coffee",
            "roaster": str(b.get("roaster") or "").strip(),
            "origins": split_origins(str(b.get("origin") or "")),
            "blend": b.get("origin") == "Blend",
            "process": clean_process(b.get("process_variety")),
            "notes": [str(n).strip() for n in b.get("tasting_notes") or []
                      if str(n).strip() and str(n).lower() not in NOT_NOTES],
            "amount": price.get("amount"), "currency": currency, "from": bool(price.get("from")),
            "usd": to_usd(price.get("amount"), currency), "unit": "", "weight": b.get("weight_g"),
            "new": bool(b.get("is_new")), "sold": b.get("availability") == "sold_out",
            "url": safe_url(b.get("url")), "score": None, "arrival": "", "image": safe_url(b.get("image")),
        })
    return items


def normalize_green(lots: list[dict[str, Any]]) -> list[dict[str, Any]]:
    items = []
    for g in lots:
        amount, currency, unit = g.get("price_per_lb"), str(g.get("currency") or "USD").upper(), "lb"
        if amount is None:
            amount, currency, unit = g.get("price_cny"), "CNY", "pack"
        items.append({
            "name": str(g.get("lot") or "").strip() or "Untitled lot",
            "roaster": str(g.get("roaster") or "").strip(),
            "origins": split_origins(str(g.get("origin") or "")), "blend": False,
            "process": clean_process(g.get("process")),
            "notes": [str(n).strip() for n in g.get("tasting_notes") or [] if str(n).strip()],
            "amount": amount, "currency": currency, "from": False, "usd": to_usd(amount, currency),
            "unit": unit if amount is not None else "", "weight": None, "new": False, "sold": False,
            "url": safe_url(g.get("url")), "score": g.get("score"), "arrival": g.get("arrival") or "",
            "image": safe_url(g.get("image")),
        })
    return items


def interleave(items: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Mix roasteries so that the largest one does not fill the first screens."""
    lanes: dict[str, list[dict[str, Any]]] = {}
    for item in sorted(items, key=lambda i: (i["sold"], not i["new"])):
        lanes.setdefault(item["roaster"], []).append(item)
    depth = max((len(lane) for lane in lanes.values()), default=0)
    return [lane[i] for i in range(depth) for lane in lanes.values() if i < len(lane)]


# ---------------------------------------------------------------- pages


class Page:
    """Text, links and shared layout for one page in one language."""

    def __init__(self, site: "Site", lang: str, path: str) -> None:
        self.site, self.lang, self.path = site, lang, path
        self.words = site.i18n[lang]
        folder = ("" if lang == "en" else "id/") + path
        self.up = "../" * folder.count("/")
        self.file = folder + "index.html"

    def t(self, key: str, **values: Any) -> str:
        """Translated text, escaped, with escaped values filled in."""
        return esc(self.words[key]).format(**{k: esc(v) for k, v in values.items()})

    def link(self, path: str, lang: str | None = None) -> str:
        return (self.up + ("" if (lang or self.lang) == "en" else "id/") + path) or "./"

    def country(self, name: str) -> str:
        if name == "Unknown":
            return self.words["unstated"]
        return self.site.i18n[f"countries_{self.lang}"].get(name, name)

    def render(self, title: str, desc: str, body: str, hero: bool = False, script: str = "") -> str:
        links = "".join(
            f'<a href="{self.link(path)}"{" aria-current=page" if path == self.path else ""}>{self.t(key)}</a>'
            for key, path in (("nav_coffees", "coffees/"), ("nav_roasters", "roasters/"),
                              ("nav_green", "green/"), ("nav_atlas", "#atlas"))
        )
        langs = "".join(
            f'<a href="{self.link(self.path, code)}" lang="{code}" hreflang="{code}"'
            f'{" aria-current=true" if code == self.lang else ""}>{code.upper()}</a>'
            for code in LANGS
        )
        head = (
            f'<nav class="top" aria-label="{self.t("nav_label")}"><a class="brand" href="{self.link("")}">Mind the Terroir</a>'
            f'<div class="links">{links}</div><div class="lang" role="group" aria-label="{self.t("lang_label")}">{langs}</div></nav>'
        )
        header = "" if hero else f'<header class="bar">{head}</header>'
        tag = f'<script src="{self.up}assets/{script}" defer></script>' if script else ""
        return (
            f'<!DOCTYPE html><html lang="{self.lang}"><head><meta charset="utf-8">'
            '<meta name="viewport" content="width=device-width,initial-scale=1">'
            f"<title>{title}</title><meta name=\"description\" content=\"{desc}\">"
            f'<meta name="theme-color" content="{"#000000" if hero else "#ffffff"}">'
            f'<link rel="icon" href="{FAVICON}">'
            f'<link rel="preload" href="{self.up}assets/geist.woff2" as="font" type="font/woff2" crossorigin>'
            f'<link rel="stylesheet" href="{self.up}assets/site.css">{tag}</head><body>'
            f'<a class="skip" href="#main">{self.t("skip")}</a>{header}'
            f"{body.replace('<!--NAV-->', head)}"
            f'<footer><p>{self.t("foot", d=self.site.date_text(self.lang))}</p><p>{self.t("foot2")}</p></footer></body></html>'
        )

    # -- shared pieces

    def price(self, item: dict[str, Any]) -> str:
        if item["amount"] is None:
            return self.t("ask" if item["score"] is not None or item["arrival"] else "no_price")
        text = money(float(item["amount"]), item["currency"], self.lang)
        if item["unit"]:
            text = self.t("per_" + item["unit"], p=text)
        else:
            text = self.t("from", p=text) if item["from"] else esc(text)
        extra = []
        if item["weight"]:
            extra.append(f"{item['weight']} g")
        if item["currency"] != "USD" and item["usd"] is not None:
            extra.append(self.t("approx", p=money(round(item["usd"]), "USD", self.lang)))
        return text + (f"<small>{', '.join(extra)}</small>" if extra else "")

    def photo(self, item: dict[str, Any] | None, width: int, name: str = "") -> str:
        """Framed product photo. The name is always printed next to it, so alt stays empty."""
        url = photo_url(item["image"], width) if item else ""
        if not url:
            return f'<span class="ph" aria-hidden="true">{esc(name[:1])}</span>'
        return (
            f'<span class="ph" aria-hidden="true"><img src="{esc(url)}" alt="" width="{width}" height="{width}" loading="lazy"'
            f' decoding="async" referrerpolicy="no-referrer" data-letter="{esc(name[:1])}"'
            ' onerror="this.replaceWith(this.dataset.letter)"></span>'
        )

    def tags(self, i: dict[str, Any]) -> str:
        pairs = (("new", i["new"] and not i["sold"]), ("sold", i["sold"]))
        return "".join(f"<em>{self.t(k)}</em>" for k, on in pairs if on)

    def origin_text(self, i: dict[str, Any]) -> str:
        return " & ".join(self.country(o) for o in i["origins"]) or self.words["blend" if i["blend"] else "unstated"]

    def cards(self, items: list[dict[str, Any]], show_roaster: bool = True) -> str:
        out = []
        for i in items:
            href = f' href="{esc(i["url"])}" target="_blank" rel="noopener noreferrer"' if i["url"] else ""
            line = ", ".join(([self.site.display(i["roaster"])] if show_roaster else []) + [self.origin_text(i)])
            notes = f'<span class="nt">{esc(", ".join(i["notes"]))}</span>' if i["notes"] else ""
            out.append(
                f'<li><a{href}>{self.photo(i, 640, i["name"])}<span class="nm">{esc(i["name"])}{self.tags(i)}</span>'
                f'<span class="or">{esc(line)}</span>{notes}<span class="pr">{self.price(i)}</span></a></li>'
            )
        return "".join(out)

    def rows(self, items: list[dict[str, Any]]) -> str:
        pictures = any(i["image"] for i in items)
        out = []
        for i in items:
            origin = self.origin_text(i)
            search = " ".join([i["name"], i["roaster"], origin, *i["origins"], i["process"], *i["notes"]]).lower()
            detail = [esc(", ".join(i["notes"]))] if i["notes"] else []
            if i["score"] is not None:
                detail.append(self.t("score", n=f"{i['score']:g}".replace(".", "," if self.lang == "id" else ".")))
            if i["arrival"]:
                detail.append(self.t("arrival", d=i["arrival"]))
            href = f' href="{esc(i["url"])}" target="_blank" rel="noopener noreferrer"' if i["url"] else ""
            out.append(
                f'<li data-r="{esc(i["roaster"])}" data-o="{esc("|".join(i["origins"]))}"'
                f' data-g="{"|".join(process_tags(i["process"]))}" data-f="{"|".join(flavour_tags(i["notes"]))}"'
                f' data-q="{esc(search)}"'
                f' data-n="{esc(i["name"].lower())}" data-p="{"" if i["usd"] is None else i["usd"]}"'
                f' data-s="{i["score"] or ""}"{" data-new" if i["new"] else ""}><a{href}>'
                + (self.photo(i, 160, i["name"]) if pictures else "")
                + f'<span class="nm">{esc(i["name"])}{self.tags(i)}</span>'
                + '<span class="meta">' + f'<span class="ro">{esc(self.site.display(i["roaster"]))}</span>'
                f'<span class="or">{esc(origin)}</span><span class="ps">{esc(i["process"]) or self.t("unstated")}</span></span>'
                f'<span class="pr">{self.price(i)}</span>'
                + (f'<span class="nt">{". ".join(detail)}</span>' if detail else "")
                + "</a></li>"
            )
        return "".join(out)

    def machine(self, profile: dict[str, Any]) -> str:
        if not profile["machines"]:
            return self.t("machine_unknown")
        # Old or second-hand information is marked here too, not only on the roastery page.
        note = {"past": "short_past", "reported": "short_reported"}.get(profile["machine_status"])
        return esc(", ".join(profile["machines"])) + (f" ({self.t(note)})" if note else "")

    def roaster_rows(self) -> str:
        out = []
        for p in self.site.profiles:
            a = self.site.analysis[p["key"]]
            tops = [self.country(o) for o, _ in a["origins"] if o != "Unknown"][:3]
            out.append(
                f'<li><a href="{self.link("roasters/" + p["slug"] + "/")}">{self.photo(self.site.lead_item(p["key"]), 160, p["name"])}<span class="nm">{esc(p["name"])}</span>'
                f'<span class="loc">{esc(p["location"][self.lang])}</span><span class="mc">{self.machine(p)}</span>'
                f'<span class="or">{esc(", ".join(tops))}</span>'
                f'<span class="pr">{self.t("listed", n=a["current"]) if a["current"] else self.t("profile_only")}</span></a></li>'
            )
        return f'<ul class="rows roasters">{"".join(out)}</ul>'

    def options(self, values: list[tuple[str, str]], first: str) -> str:
        return f'<option value="">{first}</option>' + "".join(
            f'<option value="{esc(v)}">{esc(label)}</option>' for v, label in values
        )

    def origin_options(self, items: list[dict[str, Any]]) -> str:
        names = {o for i in items for o in i["origins"]}
        return self.options(sorted(((n, self.country(n)) for n in names), key=lambda x: x[1]), self.t("all_origins"))

    # -- pages

    def home(self) -> str:
        site, items = self.site, self.site.roasted
        counts = Counter(o for i in items for o in i["origins"])
        alias = {"United States (California)": "USA California", "DR Congo": "Congo"}
        points = []
        for x in site.terroirs:
            key = alias.get(x["countryName"]["en"], x["countryName"]["en"])
            n = counts[key]
            points.append({
                "lon": x["coordinates"]["lng"], "lat": x["coordinates"]["lat"], "k": key if n else "", "n": n,
                "r": x["regionName"][self.lang],
                "d": x["countryName"][self.lang] + ". " + (self.words["lots"].format(n=n) if n else self.words["lots0"]),
            })
        first: dict[str, dict[str, Any]] = {}
        for item in sorted(site.mixed, key=lambda i: (i["sold"], not (i["notes"] and i["origins"]))):
            first.setdefault(item["roaster"], item)
        greens = Counter(i["roaster"] for i in site.green).most_common()
        data = safe_json_for_script({"points": points, "hint": self.words["hint"]})
        body = (
            f'<header class="hero"><canvas id="land" aria-hidden="true"></canvas><!--NAV--><div class="stage"><div>'
            f'<h1>{self.t("h1")}</h1><p class="lead">{self.t("hero_sub", n=len(items), r=len(first))}</p>'
            f'<form id="find" action="{self.link("coffees/")}"><label for="origin">{self.t("origin_label")}</label><div class="row">'
            f'<select id="origin" name="origin">{self.origin_options(items)}</select><button class="btn">{self.t("show")}</button></div></form></div>'
            f'<div class="gw"><canvas id="globe" role="img" aria-label="{self.t("globe_label", n=len(points))}"></canvas>'
            f'<p id="pt" aria-live="polite"></p></div></div></header><main id="main">'
            f'<section><h2>{self.t("now_h")}</h2><p class="lead">{self.t("now_s")}</p><ul class="cards shelf">{self.cards(list(first.values()))}</ul>'
            f'<a class="more" href="{self.link("coffees/")}">{self.t("see_all", n=len(items))}</a></section>'
            f'<section class="soft"><h2>{self.t("know_h")}</h2><p class="lead">{self.t("know_s")}</p>{self.roaster_rows()}</section>'
            f'<section class="split"><div><h2>{self.t("green_h")}</h2><p class="lead">{self.t("green_s")}</p>'
            f'<a class="more" href="{self.link("green/")}">{self.t("green_go")}</a></div><ul class="tally">'
            + "".join(f"<li><span>{esc(k)}</span><b>{n}</b></li>" for k, n in greens)
            + f'</ul></section><section class="ink" id="atlas"><h2>{self.t("atlas_h")}</h2>'
            f'<p class="lead">{self.t("atlas_s", p=site.process_count, n=len(points))}</p></section>'
            f'<section class="last"><h2>{self.t("honest_h")}</h2><p class="lead">{self.t("honest_s")}</p></section></main>'
            f'<script id="globe-data" type="application/json">{data}</script>'
        )
        return self.render(self.t("home_title"), self.t("home_desc"), body, hero=True, script="globe.js")

    def catalogue(self, kind: str) -> str:
        green = kind == "green"
        items = self.site.green_mixed if green else self.site.mixed
        names = sorted({i["roaster"] for i in items}, key=str.lower)
        who, everyone = ("importer", "all_importers") if green else ("roaster", "all_roasters")
        sorts = ["default", "name", "low", "high", "score" if green else "new"]
        unit = "count_lots" if green else "count"
        processes = {t for i in items for t in process_tags(i["process"])}
        flavours = {t for i in items for t in flavour_tags(i["notes"])}
        noted = sum(bool(i["notes"]) for i in items)
        body = (
            f'<main id="main" class="page"><h1>{self.t(kind + "_title")}</h1>'
            f'<p class="lead">{self.t("green_page_s" if green else "coffees_s", n=len(items), r=len(names))}</p>'
            f'<noscript><p class="lead">{self.t("js")}</p></noscript>'
            f'<form id="filters" role="search" data-one="{self.t(unit + "1")}" data-many="{esc(self.words[unit])}">'
            f'<div class="f wide"><label for="q">{self.t("search")}</label><input id="q" name="q" type="search" placeholder="{self.t("search_ph")}" autocomplete="off"></div>'
            f'<div class="f"><label for="roaster">{self.t(who)}</label><select id="roaster" name="roaster">{self.options([(n, self.site.display(n)) for n in names], self.t(everyone))}</select></div>'
            f'<div class="f"><label for="origin">{self.t("origin")}</label><select id="origin" name="origin">{self.origin_options(items)}</select></div>'
            f'<div class="f"><label for="process">{self.t("process")}</label><select id="process" name="process">{self.options([(p, self.words["P"][p]) for p in PROCESS_ORDER if p in processes], self.t("all_processes"))}</select></div>'
            f'<div class="f"><label for="flavour">{self.t("flavour")}</label><select id="flavour" name="flavour" aria-describedby="flavour-note">{self.options([(f, self.words["F"][f]) for f in FLAVOURS if f in flavours], self.t("all_flavours"))}</select></div>'
            f'<div class="f"><label for="sort">{self.t("sort")}</label><select id="sort" name="sort">'
            + "".join(f'<option value="{"" if s == "default" else s}">{self.t("sort_" + s)}</option>' for s in sorts)
            + f'</select></div></form><div class="status"><p id="count" role="status"></p><button type="button" class="tx" id="clear" hidden>{self.t("clear")}</button></div>'
            f'<p class="fine" id="flavour-note" hidden>{self.t("flavour_note_green" if green else "flavour_note", n=noted, t=len(items))}</p>'
            f'<ul class="rows beans{"" if green else " pics"}" id="list">{self.rows(items)}</ul>'
            f'<div id="none" hidden><h2>{self.t("none_h")}</h2><p>{self.t("none_s")}</p></div>'
            f'<button type="button" class="btn quiet" id="more" hidden>{self.t("more")}</button>'
            f'<p class="fine">{self.t("sort_note_green" if green else "sort_note")}</p></main>'
        )
        return self.render(f"{self.t(kind + '_title')} | Mind the Terroir", self.t(kind + "_desc"), body, script="catalog.js")

    def roasters(self) -> str:
        body = (
            f'<main id="main" class="page"><h1>{self.t("roasters_title")}</h1>'
            f'<p class="lead">{self.t("roasters_s", n=len(self.site.profiles))}</p>{self.roaster_rows()}</main>'
        )
        return self.render(f"{self.t('roasters_title')} | Mind the Terroir", self.t("roasters_desc"), body)

    def bars(self, rows: list[tuple[str, int]], total: int) -> str:
        return "<dl class=\"bars\">" + "".join(
            f'<div><dt>{esc(label)}</dt><dd><i><b style="width:{n / total * 100:.1f}%"></b></i><span>{n}</span></dd></div>'
            for label, n in rows
        ) + "</dl>"

    def analysis(self, a: dict[str, Any]) -> str:
        if not a["total"]:
            return f'<div class="study"><h2>{self.t("no_watch_h")}</h2><p class="big">{self.t("no_watch")}</p></div>'
        known = [(o, n) for o, n in a["origins"] if o != "Unknown"]
        unknown = [(o, n) for o, n in a["origins"] if o == "Unknown"]
        rest = sum(n for _, n in known[6:])
        origins = [(self.country(o), n) for o, n in known[:6]]
        origins += [(self.words["other"], rest)] if rest else []
        origins += [(self.country(o), n) for o, n in unknown]
        processes = [(self.words["P"][p], n) for p, n in sorted(a["processes"], key=lambda x: x[0] == "Unknown")]
        lead = []
        if a["total"] >= 9:
            if known:
                lead.append(self.t("lead", n=known[0][1], t=a["total"], o=self.country(known[0][0])))
            top = next(((p, n) for p, n in a["processes"] if p != "Unknown"), None)
            unstated = dict(a["processes"]).get("Unknown", 0)
            if unstated > a["total"] / 2:
                lead.append(self.t("lead_none", n=unstated))
            elif top:
                lead.append(self.t("lead_p", p=self.words["P"][top[0]], n=top[1]))
        if a["history"]:
            basis = self.t("basis_h", n=a["total"], c=a["current"], h=a["history"])
        else:
            basis = self.t("basis1") if a["total"] == 1 else self.t("basis", n=a["total"])
        if a["total"] < 12:
            basis += " " + self.t("small")
        enough_notes = a["notes"] and (a["noted"] >= 5 or a["total"] < 9)
        notes = esc(", ".join(a["notes"])) if enough_notes else self.t("no_notes")
        varieties = self.bars(a["varieties"], a["total"]) if a["varieties"] else f'<p>{self.t("no_var")}</p>'
        return (
            '<div class="study">' + (f'<p class="big">{" ".join(lead)}</p>' if lead else "")
            + f'<div class="cols"><div><h2>{self.t("buys")}</h2>{self.bars(origins, a["total"])}</div>'
            f'<div><h2>{self.t("processed")}</h2>{self.bars(processes, a["total"])}</div></div>'
            f'<h2>{self.t("beans")}</h2><div class="cols"><div><h3>{self.t("varieties")}</h3>{varieties}</div>'
            f'<div><h3>{self.t("notes")}</h3><p class="notes">{notes}</p></div></div><p class="fine">{basis}</p></div>'
        )

    def roaster(self, p: dict[str, Any]) -> str:
        items = [i for i in self.site.roasted if i["roaster"] == p["key"]]
        items.sort(key=lambda i: (i["sold"], not i["new"]))
        proof = self.t("m_" + p["machine_status"])
        url = safe_url(p.get("machine_source"))
        if url:
            proof += f' <a href="{esc(url)}" target="_blank" rel="noopener noreferrer">{self.t("source")}</a>'
        sources = "".join(
            f'<li><a href="{esc(safe_url(s["url"]))}" target="_blank" rel="noopener noreferrer">{esc(s["label"])}</a></li>' for s in p["sources"]
            if s["url"] != p.get("machine_source")
        )
        listing = ""
        if items:
            query = "coffees/?roaster=" + esc(p["key"].replace(" ", "+"))
            more = f'<a class="more" href="{self.link(query)}">{self.t("see_all", n=len(items))}</a>' if len(items) > 12 else ""
            listing = f'<section class="sale"><h2>{self.t("on_sale")}</h2><ul class="cards">{self.cards(items[:12], show_roaster=False)}</ul>{more}</section>'
        body = (
            f'<main id="main"><div class="page prof"><div class="who"><a class="tx" href="{self.link("roasters/")}">{self.t("back")}</a>'
            f'<h1>{esc(p["name"])}</h1><p class="place">{esc(p["location"][self.lang])}</p><p class="about">{esc(p["about"][self.lang])}</p>'
            f'<h2>{self.t("machine")}</h2><p class="machine">{"<br>".join(esc(m) for m in p["machines"]) or self.t("machine_unknown")}</p><p class="fine">{proof}</p>'
            + (f'<h2>{self.t("sources")}</h2><ul class="src">{sources}</ul>' if sources else "")
            + f'<a class="btn" href="{esc(safe_url(p["website"]))}" target="_blank" rel="noopener noreferrer">{self.t("visit")}</a></div>'
            f'{self.analysis(self.site.analysis[p["key"]])}</div>{listing}</main>'
        )
        return self.render(f"{esc(p['name'])} | Mind the Terroir", esc(p["about"][self.lang]), body)


class Site:
    def __init__(self, beans: dict[str, Any], green: dict[str, Any], profiles: list[dict[str, Any]],
                 history: dict[str, Any], terroirs: list[dict[str, Any]], i18n: dict[str, Any], process_count: int = 0) -> None:
        self.i18n, self.terroirs, self.process_count = i18n, terroirs, process_count
        self.updated = str((beans.get("meta") or {}).get("updated_at") or "")[:10]
        raw = beans.get("beans") or []
        self.roasted, self.green = normalize_roasted(raw), normalize_green(green.get("lots") or [])
        self.mixed, self.green_mixed = interleave(self.roasted), interleave(self.green)
        by_key: dict[str, list[dict[str, Any]]] = {}
        for b in raw:
            by_key.setdefault(str(b.get("roaster") or ""), []).append(b)
        missing = set(by_key) - {p["key"] for p in profiles}
        if missing:
            raise ValueError(f"No entry in data/roaster_profiles.json for: {', '.join(sorted(missing))}")
        self.profiles = profiles
        self.names = {p["key"]: p["name"] for p in profiles}
        self.analysis = {p["key"]: analyse(by_key.get(p["key"], []), history.get(p["key"], [])) for p in profiles}

    def display(self, key: str) -> str:
        return self.names.get(key, key)

    def lead_item(self, key: str) -> dict[str, Any] | None:
        return next((i for i in self.mixed if i["roaster"] == key and i["image"]), None)

    def date_text(self, lang: str) -> str:
        months = {
            "en": "January February March April May June July August September October November December",
            "id": "Januari Februari Maret April Mei Juni Juli Agustus September Oktober November Desember",
        }[lang].split()
        m = re.fullmatch(r"(\d{4})-(\d\d)-(\d\d)", self.updated)
        return f"{int(m[3])} {months[int(m[2]) - 1]} {m[1]}" if m else self.updated or "-"

    def pages(self) -> dict[str, str]:
        out: dict[str, str] = {}
        for lang in LANGS:
            def add(path: str, build: str, *args: Any) -> None:
                page = Page(self, lang, path)
                out[page.file] = getattr(page, build)(*args)

            add("", "home")
            add("coffees/", "catalogue", "coffees")
            add("green/", "catalogue", "green")
            add("roasters/", "roasters")
            for p in self.profiles:
                add(f"roasters/{p['slug']}/", "roaster", p)
        return out


def _read(path: Path, default: Any = None) -> Any:
    if default is not None and not path.exists():
        return default
    return json.loads(path.read_text(encoding="utf-8"))


def load_site(root: Path = ROOT) -> Site:
    atlas = root / "atlas" / "src" / "data"
    return Site(
        beans=_read(root / "data" / "beans.json"),
        green=_read(root / "data" / "green_beans.json", {}),
        profiles=_read(root / "data" / "roaster_profiles.json"),
        history=_read(root / "data" / "roaster_history.json", {}),
        terroirs=_read(atlas / "terroirs.json"),
        i18n=_read(root / "site" / "i18n.json"),
        process_count=len(_read(atlas / "processes.json")),
    )


def generate_site(root: Path = ROOT, out: Path | None = None) -> Path:
    out = out or root / "site" / "dist"
    pages = load_site(root).pages()
    if out.exists():
        shutil.rmtree(out)
    shutil.copytree(root / "site" / "assets", out / "assets")
    (out / ".nojekyll").touch()
    for name, text in pages.items():
        target = out / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
    print(f"OK -> {out}: {len(pages)} pages, {sum(len(p) for p in pages.values()) // 1024} KB of HTML")
    return out


if __name__ == "__main__":
    generate_site()
