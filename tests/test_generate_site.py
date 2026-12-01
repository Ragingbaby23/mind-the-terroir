"""Unit tests for the static site generator (site/generate.py)."""

from __future__ import annotations

import importlib.util
import json
import re
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
GENERATE_PATH = ROOT / "site" / "generate.py"


def _load_generate_module():
    spec = importlib.util.spec_from_file_location("site_generate", GENERATE_PATH)
    assert spec and spec.loader
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


gen = _load_generate_module()


def _extract_catalog_json(html_doc: str) -> list[dict]:
    match = re.search(
        r"<script id='catalog-data' type='application/json'>(.*?)</script>",
        html_doc,
        re.DOTALL,
    )
    assert match, "Embedded catalog-data script tag not found"
    return json.loads(match.group(1))


def test_semantic_landmarks_and_accessibility_hooks():
    sample_beans = {
        "meta": {"updated_at": "2026-11-29T19:30:43+00:00"},
        "beans": [
            {
                "name": "Gesha Harmony",
                "roaster": "Prodigal",
                "origin": "Colombia",
                "process_variety": "Washed Gesha",
                "tasting_notes": ["peach", "grape"],
                "price": {"amount": 38.0, "currency": "USD", "from": True},
                "availability": "available",
                "is_new": True,
                "url": "https://getprodigal.com/products/gesha-harmony",
                "image": "https://cdn.example.com/gesha.jpg",
            }
        ],
    }
    html_doc = gen.build_html(sample_beans, {"lots": []})

    assert "<!DOCTYPE html>" in html_doc
    assert "<html lang='en'" in html_doc
    assert "<header class='site-header'>" in html_doc
    assert "<nav class='site-nav'" in html_doc
    assert "<main class='main-content' id='main-content'>" in html_doc
    assert "<footer class='site-footer'>" in html_doc
    assert "class='skip-link'" in html_doc
    assert "aria-live='polite'" in html_doc
    assert "prefers-reduced-motion: reduce" in html_doc
    assert "user-scalable=no" not in html_doc
    assert "maximum-scale=1" not in html_doc
    assert len(re.findall(r"<h1\b", html_doc)) == 1
    assert "&mdash;" not in html_doc
    assert "\u2014" not in html_doc


def test_xss_escaping_and_unsafe_url_rejection():
    malicious_beans = {
        "meta": {"updated_at": "2026-11-29"},
        "beans": [
            {
                "name": "</script><script>alert('xss')</script>",
                "roaster": "Bad <img src=x onerror=alert(1)> Roaster",
                "origin": "\"Colombia\" & <Ethiopia>",
                "process_variety": "Washed",
                "tasting_notes": ["<svg onload=alert(1)>"],
                "price": {"amount": 20.0, "currency": "USD", "from": False},
                "availability": "available",
                "is_new": False,
                "url": "javascript:alert(1)",
                "image": "javascript:alert(2)",
            }
        ],
    }
    html_doc = gen.build_html(malicious_beans, {"lots": []})

    assert "</script><script>alert('xss')</script>" not in html_doc
    assert "<img src=x onerror=alert(1)>" not in html_doc
    assert "javascript:alert" not in html_doc

    items = _extract_catalog_json(html_doc)
    assert len(items) == 1
    assert items[0]["url"] == ""
    assert items[0]["image"] == ""
    assert items[0]["name"] == "</script><script>alert('xss')</script>"


def test_edge_cases_empty_fields_long_cjk_and_currencies():
    beans_data = {
        "meta": {"updated_at": "2026-11-29"},
        "beans": [
            {
                "name": "Archers No Notes Lot",
                "roaster": "Archers",
                "origin": None,
                "process_variety": None,
                "tasting_notes": [],
                "price": {"amount": 100.0, "currency": "AED", "from": False},
                "availability": "sold_out",
                "is_new": False,
                "url": "https://archerscoffee.com/products/test",
                "image": None,
            }
        ],
    }
    long_cjk_name = (
        "意可坊咖啡 埃塞俄比亚 耶加雪菲 沃卡村 日晒厌氧微批次 "
        "Ethiopia Yirgacheffe Worka Sakaro Anaerobic Natural Micro Lot 2026"
    )
    green_data = {
        "lots": [
            {
                "lot": long_cjk_name,
                "roaster": "Ecofarm 意可坊",
                "origin": None,
                "process": None,
                "tasting_notes": [],
                "score": None,
                "arrival": None,
                "price_per_lb": None,
                "price_display": "¥105 / pack",
                "price_cny": 105.0,
                "currency": "CNY",
                "url": "https://www.taobao.com/list/item/test.htm",
            },
            {
                "lot": "Contact For Price Lot",
                "roaster": "Crop to Cup",
                "origin": "Kenya",
                "process": "Washed",
                "tasting_notes": [],
                "score": 88.5,
                "arrival": "Mar 2026",
                "price_per_lb": None,
                "price_display": None,
                "currency": "USD",
                "url": "https://www.croptocup.com/product/test/",
            },
        ]
    }
    html_doc = gen.build_html(beans_data, green_data)
    items = _extract_catalog_json(html_doc)
    assert len(items) == 3

    roasted = items[0]
    assert roasted["origin"] == "Blend"
    assert roasted["process"] == ""
    assert roasted["notes"] == []
    assert roasted["soldOut"] is True
    assert roasted["priceDisplay"] == "AED 100.00"
    assert roasted["priceUsd"] == pytest.approx(27.23)
    assert roasted["showUsdEst"] is True
    assert roasted["image"] == ""

    ecofarm = items[1]
    assert ecofarm["name"] == long_cjk_name
    assert ecofarm["origin"] == "Blend"
    assert ecofarm["priceDisplay"] == "¥105 / pack"
    assert ecofarm["priceUsd"] == pytest.approx(14.70)
    assert ecofarm["showUsdEst"] is True
    assert ecofarm["score"] is None

    c2c = items[2]
    assert c2c["priceDisplay"] == "Contact seller"
    assert c2c["priceUsd"] is None
    assert c2c["score"] == 88.5
    assert c2c["arrival"] == "Mar 2026"


def test_production_catalog_completeness():
    beans_data = json.loads((ROOT / "data" / "beans.json").read_text(encoding="utf-8"))
    green_data = json.loads((ROOT / "data" / "green_beans.json").read_text(encoding="utf-8"))
    expected_roasted = len(beans_data["beans"])
    expected_green = len(green_data["lots"])
    assert expected_roasted >= 20
    assert expected_green >= 100

    html_doc = gen.build_html(beans_data, green_data)
    items = _extract_catalog_json(html_doc)

    assert len(items) == expected_roasted + expected_green
    assert sum(1 for i in items if i["sec"] == "roasted") == expected_roasted
    assert sum(1 for i in items if i["sec"] == "green") == expected_green
    roasted_roasters = {i["roaster"] for i in items if i["sec"] == "roasted"}
    assert {"Prodigal", "Sey", "Aviary", "Tanat", "Archers"}.issubset(roasted_roasters)
    assert all(i["name"] for i in items)
    assert all(i["roaster"] for i in items)
