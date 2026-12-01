"""Unit tests for scripts/enrich_beans.py (mock structured chain, cache, dry-run, fallback)."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import pytest

from ai.schemas import BeanEnrichment
from scripts import enrich_beans


class FakeStructuredChain:
    """Deterministic fake LangChain structured output runnable."""

    def __init__(self, responses: dict[str, BeanEnrichment]) -> None:
        self.responses = responses
        self.calls: list[dict[str, Any]] = []

    def invoke(self, inputs: dict[str, Any]) -> BeanEnrichment:
        self.calls.append(inputs)
        return self.responses[inputs["name"]]


def _write_sample_catalogs(tmp_path: Path) -> tuple[Path, Path, Path]:
    beans_path = tmp_path / "beans.json"
    green_path = tmp_path / "green_beans.json"
    cache_path = tmp_path / "enrichment_cache.json"

    beans_path.write_text(
        json.dumps(
            {
                "meta": {"updated_at": "2026-11-29T00:00:00Z"},
                "beans": [
                    {
                        "id": "archers-ethiopia-halo",
                        "roaster": "Archers",
                        "name": "Halo Beriti",
                        "origin": "Ethiopia",
                        "process_variety": "",
                        "tasting_notes": [],
                        "price": {"amount": 85.0, "currency": "AED", "from": False},
                        "availability": "available",
                        "is_new": False,
                        "url": "https://archerscoffee.com/products/halo-beriti",
                    },
                    {
                        "id": "prodigal-complete",
                        "roaster": "Prodigal",
                        "name": "Complete Bean",
                        "origin": "Colombia",
                        "process_variety": "Washed",
                        "tasting_notes": ["peach", "floral"],
                        "price": {"amount": 24.0, "currency": "USD", "from": False},
                        "availability": "available",
                        "is_new": False,
                        "url": "https://getprodigal.com/products/complete",
                    },
                ],
            }
        ),
        encoding="utf-8",
    )

    green_path.write_text(
        json.dumps(
            {
                "meta": {"updated_at": "2026-11-29T00:00:00"},
                "lots": [
                    {
                        "lot": "2026 埃塞俄比亚 耶加雪菲 水洗",
                        "roaster": "Ecofarm 意可坊",
                        "origin": "Ethiopia",
                        "process": "Washed",
                        "tasting_notes": [],
                        "score": None,
                        "price_per_lb": None,
                        "price_display": "¥96 / pack",
                        "url": "https://www.taobao.com/list/item/123.htm",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    return beans_path, green_path, cache_path


def test_enrich_catalog_applies_and_caches(tmp_path: Path) -> None:
    beans_path, green_path, cache_path = _write_sample_catalogs(tmp_path)
    fake_chain = FakeStructuredChain(
        {
            "Halo Beriti": BeanEnrichment(
                origin="Kenya",  # should NOT overwrite existing "Ethiopia"
                process_variety="Washed Heirloom",
                tasting_notes=["Jasmine", "Bergamot"],
            ),
            "2026 埃塞俄比亚 耶加雪菲 水洗": BeanEnrichment(
                origin="Ethiopia",
                process_variety="Washed",
                tasting_notes=["lemon", "white tea"],
                english_name="2026 Ethiopia Yirgacheffe Washed",
            ),
        }
    )

    # First run: 2 candidates, 2 LLM calls, 0 cache hits
    stats1 = enrich_beans.enrich_catalog(
        beans_path=beans_path,
        green_path=green_path,
        cache_path=cache_path,
        chain=fake_chain,
        log=lambda _: None,
    )
    assert stats1["candidates"] == 2
    assert stats1["llm_calls"] == 2
    assert stats1["cache_hits"] == 0
    assert stats1["updated"] == 2
    assert cache_path.exists()

    beans = json.loads(beans_path.read_text(encoding="utf-8"))["beans"]
    assert beans[0]["origin"] == "Ethiopia"  # existing value preserved
    assert beans[0]["process_variety"] == "Washed Heirloom"
    assert beans[0]["tasting_notes"] == ["jasmine", "bergamot"]

    lots = json.loads(green_path.read_text(encoding="utf-8"))["lots"]
    assert lots[0]["english_name"] == "2026 Ethiopia Yirgacheffe Washed"
    assert lots[0]["tasting_notes"] == ["lemon", "white tea"]

    # Second run against fresh un-enriched copy with the same cache -> 100% cache hit, 0 LLM calls
    saved_cache = cache_path.read_text(encoding="utf-8")
    beans_path, green_path, cache_path = _write_sample_catalogs(tmp_path)
    cache_path.write_text(saved_cache, encoding="utf-8")

    stats2 = enrich_beans.enrich_catalog(
        beans_path=beans_path,
        green_path=green_path,
        cache_path=cache_path,
        chain=fake_chain,
        log=lambda _: None,
    )
    assert stats2["cache_hits"] == 2
    assert stats2["llm_calls"] == 0
    assert len(fake_chain.calls) == 2  # no extra invocations


def test_enrich_catalog_dry_run_and_limit(tmp_path: Path) -> None:
    beans_path, green_path, cache_path = _write_sample_catalogs(tmp_path)
    original_beans = beans_path.read_text(encoding="utf-8")
    fake_chain = FakeStructuredChain(
        {
            "Halo Beriti": BeanEnrichment(
                process_variety="Washed",
                tasting_notes=["peach"],
            ),
            "2026 埃塞俄比亚 耶加雪菲 水洗": BeanEnrichment(
                english_name="2026 Ethiopia Yirgacheffe Washed",
            ),
        }
    )

    stats = enrich_beans.enrich_catalog(
        beans_path=beans_path,
        green_path=green_path,
        cache_path=cache_path,
        limit=1,
        dry_run=True,
        chain=fake_chain,
        log=lambda _: None,
    )
    assert stats["llm_calls"] == 1
    assert beans_path.read_text(encoding="utf-8") == original_beans
    assert not cache_path.exists()


def test_enrich_catalog_skips_gracefully_without_api_key(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    beans_path, green_path, cache_path = _write_sample_catalogs(tmp_path)
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)

    exit_code = enrich_beans.main(
        [
            "--beans-path",
            str(beans_path),
            "--green-path",
            str(green_path),
            "--cache-path",
            str(cache_path),
        ]
    )
    assert exit_code == 0
    assert not cache_path.exists()
