"""Deterministic unit tests for scripts/fetch_roasters.py (no network calls)."""

from __future__ import annotations

import copy
from typing import Any

import pytest

from scripts import fetch_roasters as fr


# ---------------------------------------------------------------------------
# Fixtures: realistic mock API payloads for all 5 roasteries
# ---------------------------------------------------------------------------


def make_prodigal_payload() -> dict[str, Any]:
    return {
        "products": [
            {
                "handle": "trinidad",
                "title": "Trinidad",
                "product_type": "Roasted Coffee",
                "tags": ["featured", "filter", "new", "roasted"],
                "published_at": "2026-11-28T10:00:00-07:00",
                "body_html": (
                    "<p>Trinidad is big on red fruits, featuring rhubarb, juicy citrus, and luscious red wine.</p>"
                    "<p>Process: Washed<br>Variety: Pink Bourbon<br>Region: Huila, Colombia</p>"
                ),
                "images": [{"src": "http://cdn.shopify.com/trinidad.jpg"}],
                "variants": [
                    {"price": "33.00", "available": True},
                    {"price": "120.00", "available": True},
                ],
            },
            {
                "handle": "alpenglow",
                "title": "Alpenglow",
                "product_type": "Roasted Coffee",
                "tags": ["blend", "roasted"],
                "published_at": "2026-10-01T10:00:00-07:00",
                "body_html": (
                    "<p>Process: Washed<br>Variety: Chiroso &amp; Gesha<br>"
                    "Region: Colombia &amp; Ethiopia</p>"
                ),
                "images": [{"src": "https://cdn.shopify.com/alpenglow.jpg"}],
                "variants": [
                    {"price": "25.00", "available": True},
                    {"price": "25.00", "available": True},
                ],
            },
            # Excluded: b2bonly wholesale bag
            {
                "handle": "iced-coffee",
                "title": "Iced Coffee - 2.5 Kilos",
                "product_type": "Roasted Coffee",
                "tags": ["b2bonly", "roasted"],
                "published_at": "2026-11-01T10:00:00-07:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "60.00", "available": True}],
            },
            # Excluded: wrong product_type (grinder seasoning)
            {
                "handle": "grinder-seasoning-beans",
                "title": "Grinder Seasoning Beans - 10 Pounds",
                "product_type": "",
                "tags": ["goods", "roasted"],
                "published_at": "2026-11-01T10:00:00-07:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "30.00", "available": True}],
            },
            # Excluded: gift card tag
            {
                "handle": "prodigal-gift-card",
                "title": "Prodigal Gift Card",
                "product_type": "Roasted Coffee",
                "tags": ["giftcard"],
                "published_at": "2026-11-01T10:00:00-07:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "50.00", "available": True}],
            },
            # Excluded: sold out
            {
                "handle": "sold-out-lot",
                "title": "Old Sold Out Lot",
                "product_type": "Roasted Coffee",
                "tags": ["roasted"],
                "published_at": "2026-11-01T10:00:00-07:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "28.00", "available": False}],
            },
        ]
    }


def make_sey_payload() -> dict[str, Any]:
    return {
        "products": [
            {
                "handle": "2026-keramo-ethiopia",
                "title": "2026 Keramo - Ethiopia",
                "product_type": "Coffees",
                "tags": [],
                "published_at": "2026-11-20T00:00:00-05:00",
                "body_html": "<p>A washed lot. In the cup we find berries, peach, and honeysuckle.</p>",
                "images": [{"src": "https://cdn.shopify.com/keramo.png"}],
                "variants": [
                    {"price": "25.00", "available": False},
                    {"price": "75.00", "available": True},
                ],
            },
            {
                "handle": "huila-decaffeinated",
                "title": "Huila Decaffeinated",
                "product_type": "Coffees",
                "tags": [],
                "published_at": "2026-08-01T00:00:00-05:00",
                "body_html": "<p>In the cup we find orange marmalade, dark chocolate, and strawberry.</p>",
                "images": [{"src": "https://cdn.shopify.com/huila.png"}],
                "variants": [
                    {"price": "24.25", "available": True},
                    {"price": "65.00", "available": True},
                ],
            },
            # Excluded: subscription
            {
                "handle": "sey-subscription",
                "title": "Monthly Subscription",
                "product_type": "Coffees",
                "tags": ["subscription"],
                "published_at": "2026-11-01T00:00:00-05:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "40.00", "available": True}],
            },
        ]
    }


def make_aviary_payload() -> dict[str, Any]:
    return {
        "products": [
            {
                "handle": "2026-000a",
                "title": "2026.000a",
                "product_type": "Coffee",
                "tags": ["guatemala", "catuai", "washed", "medium roast"],
                "published_at": "2026-05-01T00:00:00-04:00",
                "body_html": (
                    "<p>Presents with deep, fudgy notes of cacao nib, plum and red apple "
                    "with undertones of hibiscus, strawberry and apricot.</p>"
                ),
                "images": [{"src": "http://aviary.coffee/2026-000a.png"}],
                "variants": [
                    {"price": "29.00", "available": True},
                    {"price": "120.00", "available": True},
                ],
            },
            # Excluded: season reservation subscription
            {
                "handle": "aviary-2027-season",
                "title": "Aviary 2027 Season",
                "product_type": "Coffee",
                "tags": ["light roast", "subscription"],
                "published_at": "2026-11-15T00:00:00-04:00",
                "body_html": "<p>Season reservation</p>",
                "images": [],
                "variants": [{"price": "75.00", "available": True}],
            },
            # Excluded: sold out coffee
            {
                "handle": "033-natalia-romero",
                "title": "033 - Natalia Romero",
                "product_type": "Coffee",
                "tags": ["colombia", "washed"],
                "published_at": "2026-11-10T00:00:00-04:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "38.00", "available": False}],
            },
        ]
    }


def make_archers_payload() -> dict[str, Any]:
    return {
        "products": [
            {
                "handle": "colombia-finca-la-palma",
                "title": "Colombia - Finca La Palma",
                "product_type": "Roasted Coffee",
                "tags": [],
                "published_at": "2026-11-25T00:00:00+04:00",
                "body_html": "<p>Washed pink bourbon.</p>",
                "images": [{"src": "https://cdn.shopify.com/palma.png"}],
                "variants": [{"price": "85.00", "available": True}],
            },
            {
                "handle": "benchmark",
                "title": "Benchmark",
                "product_type": "Roasted Coffee",
                "tags": [],
                "published_at": "2025-01-01T00:00:00+04:00",
                "body_html": "<p>House espresso blend.</p>",
                "images": [{"src": "https://cdn.shopify.com/benchmark.png"}],
                "variants": [
                    {"price": "45.00", "available": True},
                    {"price": "160.00", "available": True},
                ],
            },
            # Excluded: equipment
            {
                "handle": "acaia-lunar",
                "title": "Acaia Lunar",
                "product_type": "Coffee Tools",
                "tags": [],
                "published_at": "2026-01-01T00:00:00+04:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "950.00", "available": True}],
            },
            # Excluded: capsule
            {
                "handle": "colombia-capsules",
                "title": "Colombia - Espresso Capsule",
                "product_type": "Roasted Coffee",
                "tags": [],
                "published_at": "2026-11-01T00:00:00+04:00",
                "body_html": "",
                "images": [],
                "variants": [{"price": "35.00", "available": True}],
            },
        ]
    }


def make_tanat_payload() -> list[dict[str, Any]]:
    return [
        {
            "slug": "nestor-lasso-sidra-natural",
            "name": "Nestor Lasso [Sidra Natural] &#8211; Huila",
            "is_in_stock": True,
            "permalink": "https://tanat.coffee/en/boutique/nestor-lasso-sidra-natural/",
            "categories": [{"slug": "cafes"}, {"slug": "filtre"}],
            "short_description": "<p>In the cup, notes of apricot, peach, and raspberry.</p>",
            "description": "<p>Produced in Huila, Colombia.</p>",
            "attributes": [
                {"taxonomy": "pa_process", "terms": [{"name": "Naturel"}]},
                {"taxonomy": "pa_varietal", "terms": [{"name": "Bourbon Sidra"}]},
                {"taxonomy": "pa_country", "terms": [{"name": "Colombie"}]},
            ],
            "prices": {
                "price": "2690",
                "currency_code": "EUR",
                "currency_minor_unit": 2,
                "price_range": {"min_amount": "2690", "max_amount": "9415"},
            },
            "images": [{"src": "https://tanat.coffee/wp-content/uploads/sidra.webp"}],
        },
        {
            "slug": "boa-esperanca",
            "name": "Boa Esperança",
            "is_in_stock": True,
            "permalink": "https://tanat.coffee/en/boutique/boa-esperanca/",
            "categories": [{"slug": "cafes"}, {"slug": "espresso"}],
            "short_description": "<p>Classic Brazilian espresso.</p>",
            "description": "",
            "attributes": [
                {"taxonomy": "pa_process", "terms": [{"name": "Lavé"}]},
                {"taxonomy": "pa_country", "terms": [{"name": "Brésil"}]},
                {"taxonomy": "pa_aromatique", "terms": [{"name": "Caramel"}, {"name": "Chocolat"}]},
            ],
            "prices": {
                "price": "990",
                "currency_code": "EUR",
                "currency_minor_unit": 2,
                "price_range": None,
            },
            "images": [{"src": "https://tanat.coffee/wp-content/uploads/boa.png"}],
        },
        # Excluded: merchandising box set
        {
            "slug": "coffret-plaq-x-tanat",
            "name": "PLAQ X Tanat Box Set",
            "is_in_stock": True,
            "permalink": "https://tanat.coffee/en/boutique/coffret-plaq-x-tanat/",
            "categories": [{"slug": "cafes"}, {"slug": "merchandising"}],
            "short_description": "",
            "description": "",
            "attributes": [],
            "prices": {"price": "4000", "currency_code": "EUR", "currency_minor_unit": 2},
            "images": [],
        },
        # Excluded: subscription (pa_frequence)
        {
            "slug": "coffee-lover-subscription",
            "name": "Coffee Lover Subscription",
            "is_in_stock": True,
            "permalink": "https://tanat.coffee/en/boutique/coffee-lover-subscription/",
            "categories": [{"slug": "cafes"}],
            "short_description": "",
            "description": "",
            "attributes": [{"taxonomy": "pa_frequence", "terms": [{"name": "4 semaines"}]}],
            "prices": {"price": "3000", "currency_code": "EUR", "currency_minor_unit": 2},
            "images": [],
        },
        # Excluded: out of stock
        {
            "slug": "sold-out-geisha",
            "name": "Sold Out Geisha",
            "is_in_stock": False,
            "permalink": "https://tanat.coffee/en/boutique/sold-out-geisha/",
            "categories": [{"slug": "cafes"}],
            "short_description": "",
            "description": "",
            "attributes": [],
            "prices": {"price": "5000", "currency_code": "EUR", "currency_minor_unit": 2},
            "images": [],
        },
    ]


# ---------------------------------------------------------------------------
# Per-roaster parser & filter tests
# ---------------------------------------------------------------------------


def test_prodigal_parser_and_filters() -> None:
    calls: list[tuple[str, dict[str, str] | None]] = []

    def fake_fetch(url: str, cookies: dict[str, str] | None = None) -> Any:
        calls.append((url, cookies))
        return make_prodigal_payload()

    beans = fr.fetch_shopify_roaster(
        "Prodigal",
        fr.SHOPIFY_ROASTERS["Prodigal"],
        fetcher=fake_fetch,
        delay=0,
        today="2026-12-01",
    )
    assert len(beans) == 2
    assert calls[0][1] == {"cart_currency": "USD", "localization": "US"}

    trinidad, alpenglow = beans
    assert trinidad["id"] == "prodigal-trinidad"
    assert trinidad["origin"] == "Colombia"
    assert trinidad["process_variety"] == "Washed Pink Bourbon"
    assert trinidad["tasting_notes"] == ["rhubarb", "citrus", "red wine"]
    assert trinidad["price"] == {"amount": 33.0, "currency": "USD", "from": True}
    assert trinidad["is_new"] is True
    assert trinidad["image"].startswith("https://")

    assert alpenglow["origin"] == "Colombia & Ethiopia"
    assert alpenglow["process_variety"] == "Washed Chiroso & Gesha"
    assert alpenglow["price"] == {"amount": 25.0, "currency": "USD", "from": False}
    assert alpenglow["is_new"] is False


def test_sey_parser_and_filters() -> None:
    beans = fr.fetch_shopify_roaster(
        "Sey",
        fr.SHOPIFY_ROASTERS["Sey"],
        fetcher=lambda url, cookies=None: make_sey_payload(),
        delay=0,
        today="2026-12-01",
    )
    assert len(beans) == 2
    keramo, huila = beans
    assert keramo["name"] == "2026 Keramo"
    assert keramo["origin"] == "Ethiopia"
    assert keramo["process_variety"] == "Washed"
    assert keramo["tasting_notes"] == ["berries", "peach", "honeysuckle"]
    # Cheapest *available* variant is 75.00 (25.00 variant is sold out)
    assert keramo["price"] == {"amount": 75.0, "currency": "USD", "from": False}

    assert huila["name"] == "Huila Decaffeinated"
    assert huila["origin"] == "Colombia"
    assert huila["process_variety"] == "Decaffeinated"
    assert huila["price"] == {"amount": 24.25, "currency": "USD", "from": True}


def test_aviary_parser_and_filters() -> None:
    seen_cookies: list[dict[str, str] | None] = []

    def fake_fetch(url: str, cookies: dict[str, str] | None = None) -> Any:
        seen_cookies.append(cookies)
        return make_aviary_payload()

    beans = fr.fetch_shopify_roaster(
        "Aviary",
        fr.SHOPIFY_ROASTERS["Aviary"],
        fetcher=fake_fetch,
        delay=0,
        today="2026-12-01",
    )
    assert len(beans) == 1
    assert seen_cookies[0] == {"cart_currency": "USD", "localization": "US"}
    bean = beans[0]
    assert bean["name"] == "2026.000a"
    assert bean["origin"] == "Guatemala"
    assert bean["process_variety"] == "Washed Catuai"
    assert "cacao nib" in bean["tasting_notes"]
    assert "hibiscus" in bean["tasting_notes"]
    assert bean["price"] == {"amount": 29.0, "currency": "USD", "from": True}
    assert bean["image"] == "https://aviary.coffee/2026-000a.png"


def test_archers_parser_and_filters() -> None:
    beans = fr.fetch_shopify_roaster(
        "Archers",
        fr.SHOPIFY_ROASTERS["Archers"],
        fetcher=lambda url, cookies=None: make_archers_payload(),
        delay=0,
        today="2026-12-01",
    )
    assert len(beans) == 2
    palma, benchmark = beans
    assert palma["origin"] == "Colombia"
    assert palma["name"] == "Finca La Palma"
    assert palma["process_variety"] == "Washed"
    assert palma["price"] == {"amount": 85.0, "currency": "AED", "from": False}

    assert benchmark["origin"] == ""
    assert benchmark["name"] == "Benchmark"
    assert benchmark["price"] == {"amount": 45.0, "currency": "AED", "from": True}


def test_tanat_parser_and_filters() -> None:
    beans = fr.fetch_tanat(
        fetcher=lambda url, cookies=None: make_tanat_payload(),
        delay=0,
        today="2026-12-01",
    )
    assert len(beans) == 2
    sidra, boa = beans
    assert sidra["id"] == "tanat-nestor-lasso-sidra-natural"
    assert sidra["name"] == "Nestor Lasso [Sidra Natural] – Huila"
    assert sidra["origin"] == "Colombia"
    assert sidra["process_variety"] == "Natural · Bourbon Sidra"
    assert sidra["tasting_notes"] == ["apricot", "peach", "raspberry"]
    assert sidra["price"] == {"amount": 26.9, "currency": "EUR", "from": True}

    assert boa["origin"] == "Brazil"
    assert boa["process_variety"] == "Washed"
    assert boa["tasting_notes"] == ["caramel", "chocolate"]
    assert boa["price"] == {"amount": 9.9, "currency": "EUR", "from": False}


# ---------------------------------------------------------------------------
# Per-roaster safe fallback tests
# ---------------------------------------------------------------------------


def offline_pages(url: str) -> str:
    raise RuntimeError("network down")


def _base_snapshot() -> dict[str, Any]:
    return {
        "meta": {"project": "Mind the Terroir", "version": "0.3", "updated_at": "2026-11-06T00:00:00+00:00"},
        "roasters": [],
        "beans": [
            {"id": "prodigal-old", "roaster": "Prodigal", "name": "Old Prodigal"},
            {"id": "sey-old", "roaster": "Sey", "name": "Old Sey"},
            {"id": "aviary-old", "roaster": "Aviary", "name": "Old Aviary"},
            {"id": "tanat-old", "roaster": "Tanat", "name": "Old Tanat"},
            {"id": "archers-old", "roaster": "Archers", "name": "Old Archers"},
        ],
    }


def test_update_beans_data_fallback_when_one_roaster_errors() -> None:
    def fake_fetch(url: str, cookies: dict[str, str] | None = None) -> Any:
        if "getprodigal.com" in url:
            return make_prodigal_payload()
        if "seycoffee.com" in url:
            return make_sey_payload()
        if "aviary.coffee" in url:
            raise TimeoutError("aviary timed out")
        if "tanat.coffee" in url:
            return make_tanat_payload()
        if "archerscoffee.com" in url:
            return make_archers_payload()
        raise AssertionError(f"Unexpected URL: {url}")

    updated, summary = fr.update_beans_data(
        _base_snapshot(), fetcher=fake_fetch, page_fetcher=offline_pages, delay=0, today="2026-12-01"
    )
    assert summary["Prodigal"]["status"] == "updated"
    assert summary["Sey"]["status"] == "updated"
    assert summary["Tanat"]["status"] == "updated"
    assert summary["Archers"]["status"] == "updated"
    assert summary["Aviary"]["status"] == "fallback_error"
    assert summary["Aviary"]["after"] == 1

    aviary_beans = [b for b in updated["beans"] if b["roaster"] == "Aviary"]
    assert [b["id"] for b in aviary_beans] == ["aviary-old"]
    prodigal_beans = [b for b in updated["beans"] if b["roaster"] == "Prodigal"]
    assert {b["id"] for b in prodigal_beans} == {"prodigal-trinidad", "prodigal-alpenglow"}


def test_update_beans_data_fallback_when_one_roaster_returns_empty() -> None:
    def fake_fetch(url: str, cookies: dict[str, str] | None = None) -> Any:
        if "tanat.coffee" in url:
            return []
        if "getprodigal.com" in url:
            return make_prodigal_payload()
        if "seycoffee.com" in url:
            return make_sey_payload()
        if "aviary.coffee" in url:
            return make_aviary_payload()
        if "archerscoffee.com" in url:
            return make_archers_payload()
        raise AssertionError(f"Unexpected URL: {url}")

    updated, summary = fr.update_beans_data(
        _base_snapshot(), fetcher=fake_fetch, page_fetcher=offline_pages, delay=0, today="2026-12-01"
    )
    assert summary["Tanat"]["status"] == "fallback_empty"
    tanat_beans = [b for b in updated["beans"] if b["roaster"] == "Tanat"]
    assert [b["id"] for b in tanat_beans] == ["tanat-old"]


def test_update_beans_data_leaves_snapshot_untouched_when_all_fail() -> None:
    original = _base_snapshot()

    def always_fail(url: str, cookies: dict[str, str] | None = None) -> Any:
        raise RuntimeError("network down")

    updated, summary = fr.update_beans_data(
        copy.deepcopy(original), fetcher=always_fail, page_fetcher=offline_pages, delay=0, today="2026-12-01"
    )
    assert all(s["status"] == "fallback_error" for s in summary.values())
    assert updated == original
