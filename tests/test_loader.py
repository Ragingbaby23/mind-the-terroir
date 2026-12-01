"""Unit tests for ai/loader.py against the real Mind the Terroir JSON catalogs."""

from __future__ import annotations

import json

import pytest

from ai.loader import (
    DEFAULT_BEANS_PATH,
    DEFAULT_GREEN_PATH,
    green_to_document,
    load_catalog_documents,
    roasted_to_document,
)

REQUIRED_METADATA_KEYS = {"section", "roaster", "origin", "price_usd", "score", "url"}


def test_load_real_catalog_documents_counts_and_metadata() -> None:
    beans_count = len(json.loads(DEFAULT_BEANS_PATH.read_text(encoding="utf-8"))["beans"])
    green_count = len(json.loads(DEFAULT_GREEN_PATH.read_text(encoding="utf-8"))["lots"])

    all_docs = load_catalog_documents()
    assert len(all_docs) == beans_count + green_count
    assert len(all_docs) > 0

    for doc in all_docs:
        assert REQUIRED_METADATA_KEYS.issubset(doc.metadata.keys())
        assert doc.metadata["section"] in ("roasted", "green")
        assert isinstance(doc.metadata["roaster"], str) and doc.metadata["roaster"]
        assert isinstance(doc.metadata["origin"], str) and doc.metadata["origin"]
        assert isinstance(doc.metadata["url"], str)
        assert doc.page_content.strip()


def test_load_catalog_section_filtering() -> None:
    roasted_docs = load_catalog_documents(section="roasted")
    green_docs = load_catalog_documents(section="green")

    assert roasted_docs and all(d.metadata["section"] == "roasted" for d in roasted_docs)
    assert green_docs and all(d.metadata["section"] == "green" for d in green_docs)

    with pytest.raises(ValueError, match="Unsupported section"):
        load_catalog_documents(section="instant")


def test_roasted_and_green_price_conversion() -> None:
    roasted_doc = roasted_to_document(
        {
            "name": "Gesha Harmony",
            "roaster": "Prodigal",
            "origin": "Colombia",
            "process_variety": "Washed Gesha",
            "tasting_notes": ["peach", "grape"],
            "price": {"amount": 100.0, "currency": "AED", "from": False},
            "availability": "available",
            "url": "https://example.com/gesha",
        }
    )
    assert roasted_doc.metadata["price_usd"] == 27.23
    assert roasted_doc.metadata["score"] is None
    assert "peach, grape" in roasted_doc.page_content

    green_doc = green_to_document(
        {
            "lot": "埃塞俄比亚 瑰夏",
            "english_name": "Ethiopia Geisha",
            "roaster": "Ecofarm 意可坊",
            "origin": "Ethiopia",
            "process": "Geisha · Washed",
            "tasting_notes": [],
            "score": 89.5,
            "price_per_lb": None,
            "price_cny": 100.0,
            "price_display": "¥100 / pack",
            "url": "https://example.com/ecofarm",
        }
    )
    assert green_doc.metadata["price_usd"] == 14.0
    assert green_doc.metadata["score"] == 89.5
    assert "Ethiopia Geisha" in green_doc.page_content
