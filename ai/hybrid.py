"""Hybrid retrieval (Okapi BM25 + Reciprocal Rank Fusion) for Mind the Terroir.

Implements Stanford CS329Z Lecture 3 retrieval best practices:
combining lexical BM25 search with dense semantic search via RRF.
"""

from __future__ import annotations

from collections import Counter
import math
import re
from typing import Any, Callable, Sequence

_TOKEN_RE = re.compile(r"[a-z0-9]+|[\u4e00-\u9fff]")


def tokenize(text: str) -> list[str]:
    """Tokenize English words/numbers and CJK characters for lexical matching."""
    return _TOKEN_RE.findall((text or "").lower())


def _doc_key(doc: Any) -> str:
    meta = getattr(doc, "metadata", None) or {}
    url = str(meta.get("url") or "").strip()
    name = str(meta.get("name") or "").strip()
    section = str(meta.get("section") or "").strip()
    if url:
        return f"{section}::{url}"
    return f"{section}::{name}::{getattr(doc, 'page_content', '')[:80]}"


class BM25Index:
    """Zero-dependency Okapi BM25 lexical index over catalog documents."""

    def __init__(
        self,
        documents: Sequence[Any],
        k1: float = 1.5,
        b: float = 0.75,
    ) -> None:
        self.documents = list(documents)
        self.k1 = k1
        self.b = b
        self._doc_freqs: list[Counter[str]] = []
        self._doc_lens: list[int] = []
        self._idf: dict[str, float] = {}

        df: Counter[str] = Counter()
        for doc in self.documents:
            tokens = tokenize(getattr(doc, "page_content", ""))
            tf = Counter(tokens)
            self._doc_freqs.append(tf)
            self._doc_lens.append(len(tokens))
            for term in tf:
                df[term] += 1

        n_docs = len(self.documents)
        self._avgdl = (sum(self._doc_lens) / n_docs) if n_docs else 1.0
        for term, freq in df.items():
            # Standard Okapi BM25 IDF with +1 smoothing to avoid negative weights
            self._idf[term] = math.log(1.0 + (n_docs - freq + 0.5) / (freq + 0.5))

    def search(
        self,
        query: str,
        k: int = 10,
        predicate: Callable[[Any], bool] | None = None,
    ) -> list[Any]:
        """Return up to k documents ranked by BM25 relevance score."""
        if k <= 0 or not self.documents:
            return []

        q_terms = tokenize(query)
        if not q_terms:
            return []

        scored: list[tuple[float, int]] = []
        for idx, doc in enumerate(self.documents):
            if predicate is not None and not predicate(doc):
                continue
            tf_map = self._doc_freqs[idx]
            dl = self._doc_lens[idx]
            score = 0.0
            for term in q_terms:
                tf = tf_map.get(term, 0)
                if tf == 0:
                    continue
                idf = self._idf.get(term, 0.0)
                denom = tf + self.k1 * (1.0 - self.b + self.b * (dl / self._avgdl))
                score += idf * ((tf * (self.k1 + 1.0)) / denom)
            if score > 0.0:
                scored.append((score, idx))

        scored.sort(key=lambda item: (-item[0], item[1]))
        return [self.documents[idx] for _, idx in scored[:k]]


def reciprocal_rank_fusion(
    ranked_lists: Sequence[Sequence[Any]],
    rrf_k: int = 60,
    top_k: int = 5,
) -> list[Any]:
    """Fuse multiple ranked document lists via Reciprocal Rank Fusion (RRF)."""
    if top_k <= 0:
        return []

    scores: dict[str, float] = {}
    first_seen: dict[str, tuple[int, Any]] = {}
    order_counter = 0

    for ranked in ranked_lists:
        seen_in_list: set[str] = set()
        for rank, doc in enumerate(ranked, start=1):
            key = _doc_key(doc)
            if key in seen_in_list:
                continue
            seen_in_list.add(key)
            scores[key] = scores.get(key, 0.0) + (1.0 / (rrf_k + rank))
            if key not in first_seen:
                first_seen[key] = (order_counter, doc)
                order_counter += 1

    fused = sorted(
        scores.items(),
        key=lambda item: (-item[1], first_seen[item[0]][0]),
    )
    return [first_seen[key][1] for key, _ in fused[:top_k]]
