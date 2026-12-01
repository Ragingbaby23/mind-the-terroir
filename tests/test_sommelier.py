"""Unit tests for ai/sommelier.py and scripts/ask_terroir.py using fake LLM & embeddings."""

from __future__ import annotations

import json
import math
from pathlib import Path

import pytest
from langchain_core.embeddings import Embeddings
from langchain_core.language_models.fake_chat_models import FakeListChatModel

from ai.sommelier import TerroirSommelier
from scripts import ask_terroir


class KeywordFakeEmbeddings(Embeddings):
    """Deterministic keyword-based embeddings for offline RAG tests."""

    VOCAB = [
        "ethiopia",
        "colombia",
        "panama",
        "gesha",
        "geisha",
        "washed",
        "natural",
        "floral",
        "jasmine",
        "chocolate",
        "roasted",
        "green",
    ]

    def _embed(self, text: str) -> list[float]:
        lower = text.lower()
        vec = [1.0 if token in lower else 0.0 for token in self.VOCAB]
        norm = math.sqrt(sum(v * v for v in vec)) or 1.0
        return [v / norm for v in vec]

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        return [self._embed(t) for t in texts]

    def embed_query(self, text: str) -> list[float]:
        return self._embed(text)


def _write_test_catalogs(tmp_path: Path) -> tuple[Path, Path]:
    beans_path = tmp_path / "beans.json"
    green_path = tmp_path / "green_beans.json"

    beans_path.write_text(
        json.dumps(
            {
                "meta": {"updated_at": "2026-11-29T00:00:00Z"},
                "beans": [
                    {
                        "id": "sey-chelbessa",
                        "roaster": "Sey",
                        "name": "Chelbessa",
                        "origin": "Ethiopia",
                        "process_variety": "Washed",
                        "tasting_notes": ["jasmine", "floral", "peach"],
                        "price": {"amount": 22.0, "currency": "USD", "from": False},
                        "availability": "available",
                        "is_new": True,
                        "url": "https://www.seycoffee.com/products/chelbessa",
                    },
                    {
                        "id": "prodigal-brazil",
                        "roaster": "Prodigal",
                        "name": "Cerrado Classic",
                        "origin": "Brazil",
                        "process_variety": "Natural",
                        "tasting_notes": ["chocolate", "hazelnut"],
                        "price": {"amount": 18.0, "currency": "USD", "from": False},
                        "availability": "available",
                        "is_new": False,
                        "url": "https://getprodigal.com/products/cerrado",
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
                        "lot": "Panama Boquete Gesha",
                        "roaster": "Coffee Shrub",
                        "origin": "Panama",
                        "process": "Washed",
                        "tasting_notes": ["jasmine", "floral"],
                        "score": 91.5,
                        "price_per_lb": 28.5,
                        "currency": "USD",
                        "url": "https://www.sweetmarias.com/products/panama-gesha",
                    }
                ],
            }
        ),
        encoding="utf-8",
    )
    return beans_path, green_path


def test_sommelier_retrieve_and_ask_with_section_filter(tmp_path: Path) -> None:
    beans_path, green_path = _write_test_catalogs(tmp_path)
    fake_llm = FakeListChatModel(
        responses=[
            "Try Sey Chelbessa (Ethiopia, washed, jasmine & floral) at "
            "https://www.seycoffee.com/products/chelbessa."
        ]
    )
    sommelier = TerroirSommelier(
        chat_model=fake_llm,
        embeddings=KeywordFakeEmbeddings(),
        beans_path=beans_path,
        green_path=green_path,
        persist_dir=None,
        use_chroma=False,
    )

    roasted_hits = sommelier.retrieve("floral jasmine Ethiopia", k=2, section="roasted")
    assert roasted_hits
    assert all(d.metadata["section"] == "roasted" for d in roasted_hits)
    assert roasted_hits[0].metadata["name"] == "Chelbessa"

    green_hits = sommelier.retrieve("Panama Gesha floral", k=2, section="green")
    assert len(green_hits) == 1
    assert green_hits[0].metadata["section"] == "green"
    assert green_hits[0].metadata["url"] == "https://www.sweetmarias.com/products/panama-gesha"

    result = sommelier.ask("Recommend a floral Ethiopian coffee", k=2, section="roasted")
    assert "Chelbessa" in result["answer"]
    assert result["sources"][0].metadata["url"] == "https://www.seycoffee.com/products/chelbessa"


def test_ask_terroir_cli_one_shot_and_missing_key(
    tmp_path: Path, capsys: pytest.CaptureFixture[str], monkeypatch: pytest.MonkeyPatch
) -> None:
    beans_path, green_path = _write_test_catalogs(tmp_path)
    fake_llm = FakeListChatModel(responses=["Recommended: Panama Boquete Gesha."])
    sommelier = TerroirSommelier(
        chat_model=fake_llm,
        embeddings=KeywordFakeEmbeddings(),
        beans_path=beans_path,
        green_path=green_path,
        persist_dir=None,
        use_chroma=False,
    )

    rc = ask_terroir.run_cli(
        ["Panama Gesha", "--section", "green", "--k", "1"],
        sommelier=sommelier,
    )
    assert rc == 0
    out = capsys.readouterr().out
    assert "Panama Boquete Gesha" in out
    assert "https://www.sweetmarias.com/products/panama-gesha" in out

    # Missing API key returns exit code 1 cleanly
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    rc_err = ask_terroir.run_cli(["any question", "--in-memory"])
    assert rc_err == 1
    err = capsys.readouterr().err
    assert "GOOGLE_API_KEY" in err


def test_sommelier_persistent_chroma_index_and_filter(tmp_path: Path) -> None:
    beans_path, green_path = _write_test_catalogs(tmp_path)
    chroma_dir = tmp_path / ".chroma"
    fake_llm = FakeListChatModel(responses=["Chroma answer."])

    sommelier = TerroirSommelier(
        chat_model=fake_llm,
        embeddings=KeywordFakeEmbeddings(),
        beans_path=beans_path,
        green_path=green_path,
        persist_dir=chroma_dir,
        rebuild_index=True,
        use_chroma=True,
    )
    assert chroma_dir.exists()

    hits = sommelier.retrieve("floral jasmine", k=2, section="roasted")
    assert hits and all(d.metadata["section"] == "roasted" for d in hits)
    assert hits[0].metadata["name"] == "Chelbessa"

