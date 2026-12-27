"""Tests for the multi-page bilingual site generator (site/generate.py)."""

from __future__ import annotations

import importlib.util
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from posixpath import dirname, join, normpath

import pytest

ROOT = Path(__file__).resolve().parent.parent
_spec = importlib.util.spec_from_file_location("site_generate", ROOT / "site" / "generate.py")
assert _spec and _spec.loader
gen = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(gen)

I18N = json.loads((ROOT / "site" / "i18n.json").read_text(encoding="utf-8"))
VOID = {"meta", "link", "input", "br", "img", "hr"}


class Doc(HTMLParser):
    def __init__(self, text: str) -> None:
        super().__init__()
        self.tags: list[tuple[str, dict]] = []
        self.stack: list[str] = []
        self.feed(text)
        assert not self.stack, f"Unclosed tags: {self.stack}"

    def handle_starttag(self, tag, attrs):
        self.tags.append((tag, dict(attrs)))
        if tag not in VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        assert self.stack and self.stack[-1] == tag, f"</{tag}> closes {self.stack[-3:]}"
        self.stack.pop()

    def all(self, tag):
        return [a for t, a in self.tags if t == tag]


def bean(**extra):
    base = {
        "id": "x-1", "roaster": "X", "name": "Lot", "origin": "Panama", "process_variety": "Washed Geisha",
        "tasting_notes": ["peach"], "price": {"amount": 100.0, "currency": "AED", "from": False},
        "availability": "available", "is_new": False, "url": "https://example.com/a",
    }
    return {**base, **extra}


def profile(**extra):
    base = {
        "key": "X", "slug": "x", "name": "X Coffee", "location": {"en": "Here", "id": "Sini"},
        "website": "https://example.com", "machines": [], "machine_status": "unknown", "machine_source": "",
        "about": {"en": "About.", "id": "Tentang."}, "sources": [],
    }
    return {**base, **extra}


def build(beans=(), lots=(), profiles=None, history=None):
    return gen.Site(
        {"meta": {"updated_at": "2026-12-26T07:00:00+00:00"}, "beans": list(beans)}, {"lots": list(lots)},
        profiles or [profile()], history or {}, [], I18N,
    ).pages()


@pytest.fixture(scope="module")
def real():
    return gen.load_site(ROOT)


@pytest.fixture(scope="module")
def pages(real):
    return real.pages()


def test_every_page_exists_in_both_languages(pages, real):
    english = {p for p in pages if not p.startswith("id/")}
    assert {f"id/{p}" for p in english} == set(pages) - english
    for name in ["index.html", "coffees/index.html", "green/index.html", "roasters/index.html"]:
        assert name in english
    for p in real.profiles:
        assert f"roasters/{p['slug']}/index.html" in english


def test_pages_are_well_formed_and_accessible(pages):
    for name, text in pages.items():
        doc = Doc(text)
        assert doc.all("html")[0]["lang"] == ("id" if name.startswith("id/") else "en")
        assert len(doc.all("h1")) == 1, name
        assert len(doc.all("main")) == 1, name
        ids = [a["id"] for _, a in doc.tags if a.get("id")]
        assert len(ids) == len(set(ids)), name
        labels = {a.get("for") for a in doc.all("label")}
        for field in doc.all("select") + doc.all("input"):
            assert field["id"] in labels, (name, field)
        assert "user-scalable=no" not in text
        assert "\u2014" not in re.sub(r"<li data-r=.*?</li>", "", text), name


def test_internal_links_resolve(pages):
    for name, text in pages.items():
        for link in Doc(text).all("a") + Doc(text).all("form"):
            href = link.get("href") or link.get("action")
            if not href or href.startswith(("http", "#")):
                continue
            path = re.split(r"[?#]", href)[0]
            target = normpath(join(dirname(name), path, "index.html"))
            assert target in pages, f"{name} links to {href}"


def test_i18n_keys_and_placeholders_match():
    assert set(I18N["en"]) == set(I18N["id"])
    for key, text in I18N["en"].items():
        if isinstance(text, dict):
            assert set(text) == set(I18N["id"][key])
        else:
            assert text and I18N["id"][key]
            assert set(re.findall(r"{\w+}", text)) == set(re.findall(r"{\w+}", I18N["id"][key])), key


def test_untrusted_text_is_escaped_and_bad_urls_dropped():
    evil = "</script><img src=x onerror=alert(1)>"
    out = build([bean(name=evil, tasting_notes=[evil], origin=evil, process_variety=evil, url="javascript:alert(1)")])
    for text in out.values():
        assert "<img src=x" not in text
        assert "javascript:alert" not in text


def test_all_catalogue_items_are_listed(pages, real):
    beans = json.loads((ROOT / "data" / "beans.json").read_text(encoding="utf-8"))["beans"]
    lots = json.loads((ROOT / "data" / "green_beans.json").read_text(encoding="utf-8"))["lots"]
    assert len(beans) >= 20 and len(lots) >= 100
    for prefix in ("", "id/"):
        assert pages[f"{prefix}coffees/index.html"].count("<li data-r=") == len(beans)
        assert pages[f"{prefix}green/index.html"].count("<li data-r=") == len(lots)
    assert {b["roaster"] for b in beans} <= {p["key"] for p in real.profiles}


def test_prices_weight_and_estimates_follow_language():
    row = bean(price={"amount": 1234.5, "currency": "AED", "from": True}, weight_g=150)
    out = build([row])
    assert "From AED 1,234.50<small>150 g, about $336</small>" in out["coffees/index.html"]
    assert "Mulai AED 1.234,50<small>150 g, sekitar $336</small>" in out["id/coffees/index.html"]


def test_green_prices_and_missing_values():
    lots = [
        {"lot": "A", "roaster": "Imp", "price_per_lb": 9.45, "currency": "USD", "score": 86.5, "url": ""},
        {"lot": "B", "roaster": "Imp", "price_cny": 105.0, "currency": "CNY", "url": ""},
        {"lot": "C", "roaster": "Imp", "score": 88, "url": ""},
    ]
    en, idn = (build(lots=lots)[p + "green/index.html"] for p in ("", "id/"))
    assert "$9.45 per lb" in en and "$9,45 per lb" in idn
    assert "¥105 per pack<small>about $15</small>" in en
    assert "Ask the seller" in en and "Tanya penjual" in idn
    assert "Score 86.5" in en and "Skor 86,5" in idn
    assert "Not stated" in en


@pytest.mark.parametrize("text, group", [
    ("Washed Geisha", "Washed"), ("Natural · 74158", "Natural"), ("Honey", "Honey"), ("", "Unknown"),
    ("Geisha", "Unknown"), ("Anaerobic Natural", "Experimental"), ("Washed / Natural", "Mixed"),
    ("primarily washed, with some anaerobic, natural, or honey", "Washed"), ("Anaerobic / Decaf", "Decaf"),
    ("Washed / Zero Fermentation · 74158", "Washed"), ("Natural ASD · Laurina", "Experimental"),
])
def test_process_groups(text, group):
    assert gen.process_group(text) == group


def test_french_process_terms_are_translated():
    assert gen.clean_process("Fermentation prolongée / Washed") == "Extended fermentation / Washed"


def test_analysis_counts_menu_and_archive_once():
    beans = [bean(id="a"), bean(id="b", origin="Brazil & Honduras", process_variety="Natural")]
    a = gen.analyse(beans, [{"id": "a", "name": "dup"}, {"id": "c", "name": "Pacas", "origin": "", "process_variety": ""}])
    assert (a["total"], a["current"], a["history"]) == (3, 2, 1)
    assert dict(a["origins"]) == {"Panama": 1, "Brazil": 1, "Honduras": 1, "Unknown": 1}
    assert dict(a["processes"]) == {"Washed": 1, "Natural": 1, "Unknown": 1}
    assert dict(a["varieties"]) == {"Gesha": 1, "Pacas": 1}


def test_roastery_page_states_machine_evidence_and_small_samples():
    p = profile(machines=["Loring S7"], machine_status="official", machine_source="https://example.com/about")
    text = build([bean()], profiles=[p])["roasters/x/index.html"]
    assert "Loring S7" in text and "Stated by the roastery" in text
    assert "too few to call a pattern" in text
    unwatched = build(profiles=[profile()])["roasters/x/index.html"]
    assert "Not known yet" in unwatched and "No live catalogue yet" in unwatched


def test_profiles_are_complete():
    profiles = json.loads((ROOT / "data" / "roaster_profiles.json").read_text(encoding="utf-8"))
    assert len({p["slug"] for p in profiles}) == len(profiles)
    for p in profiles:
        assert p["about"]["en"] and p["about"]["id"] and p["location"]["en"] and p["location"]["id"]
        assert gen.safe_url(p["website"])
        assert "m_" + p["machine_status"] in I18N["en"]
        # A named machine always needs a source, and an unknown one never has a name.
        assert bool(p["machines"]) == (p["machine_status"] != "unknown") == bool(p["machine_source"])


def test_roaster_without_profile_stops_the_build():
    with pytest.raises(ValueError, match="Newcomer"):
        build([bean(roaster="Newcomer")])


def test_generate_writes_a_clean_folder(tmp_path):
    out = tmp_path / "dist"
    out.mkdir()
    (out / "stale.html").write_text("old")
    gen.generate_site(ROOT, out)
    assert not (out / "stale.html").exists()
    for name in ("index.html", "id/roasters/big-sur/index.html", "assets/site.css", "assets/globe.js"):
        assert (out / name).stat().st_size > 500


def test_old_and_reported_machines_are_marked_in_lists():
    def index(status):
        p = profile(machines=["Probat 5 kg"], machine_status=status, machine_source="https://example.com")
        return build([bean()], profiles=[p])["roasters/index.html"]

    assert "Probat 5 kg (first café)" in index("past")
    assert "Probat 5 kg (reported)" in index("reported")
    assert "Probat 5 kg</span>" in index("official")


def test_mostly_unstated_processes_are_not_called_common():
    beans = [bean(id=str(i), process_variety="Washed" if i < 3 else "") for i in range(12)]
    text = build(beans)["roasters/x/index.html"]
    assert "not stated for 9 of them" in text
    assert "most common process" not in text


def test_photos_come_from_the_shop_over_https():
    shopify = "http://cdn.shopify.com/s/files/a.png?v=3&width=100&height=133&crop=center"
    assert gen.photo_url(shopify, 160) == "https://cdn.shopify.com/s/files/a.png?v=3&width=160"
    assert gen.photo_url("https://shop.test/a.png?x=1", 160) == "https://shop.test/a.png?x=1"
    assert gen.photo_url("data:image/svg+xml,x", 160) == ""


def test_photos_load_lazily_and_missing_ones_show_a_letter():
    out = build([bean(image='https://e.test/a.png?"><script>'), bean(name="Zeta", roaster="Y")],
                profiles=[profile(), profile(key="Y", slug="y", name="Y")])
    page = out["coffees/index.html"]
    assert page.count("<img ") == 1 and "<script>" not in page
    assert 'loading="lazy"' in page and 'alt=""' in page
    assert '<span class="ph" aria-hidden="true">Z</span>' in page
    assert "<img" not in build(lots=[{"lot": "A", "roaster": "I"}])["green/index.html"]


@pytest.mark.parametrize("text, tags", [
    ("Washed / Natural", ["Washed", "Natural"]), ("Anaerobic Natural", ["Experimental"]),
    ("Wet Process Kenya Type", ["Washed"]), ("Wet Hulled (Giling Basah)", ["Wet hulled"]), ("", ["Unknown"]),
])
def test_process_tags(text, tags):
    assert gen.process_tags(text) == tags


@pytest.mark.parametrize("note, tags", [
    ("orange blossom", ["floral"]), ("cherry blossom", ["floral"]), ("grapefruit", ["citrus"]),
    ("grape", ["fruit"]), ("pineapple", ["tropical"]), ("green apple", ["fruit"]), ("honeysuckle", ["floral"]),
    ("honeydew melon", ["tropical"]), ("lemongrass", ["tea"]), ("juniper berry", ["spice"]),
    ("chocolate orange", ["citrus", "chocolate"]), ("blackcurrant", ["berry"]), ("bittersweet", []),
    ("coconut", ["tropical"]), ("sweet apricot", ["stone"]), ("fruity", ["fruit"]), ("thick body", []),
    ("chocolate-forward", ["chocolate"]), ("berry-toned", ["berry"]), ("florals", ["floral"]),
])
def test_flavour_tags(note, tags):
    assert gen.flavour_tags([note]) == tags


def test_flavour_filter_says_how_many_coffees_have_notes():
    out = build([bean(), bean(id="2", tasting_notes=[])])
    assert "Only 1 of 2 coffees list tasting notes" in out["coffees/index.html"]
    assert 'data-g="Washed" data-f="stone"' in out["coffees/index.html"]


def test_control_characters_never_reach_a_page(pages):
    for name, text in pages.items():
        assert not re.search(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", text), name
