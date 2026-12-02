"""Agent safety & grounding guardrails for Mind the Terroir.

Implements Stanford CS329Z Lecture 4 & Lecture 14 defenses:
1. Untrusted-data delimiting & sanitization against Indirect Prompt Injection.
2. Deterministic citation grounding verifier to flag hallucinated URLs.
"""

from __future__ import annotations

import re
from typing import Any, Sequence

_CONTROL_TAG_RE = re.compile(
    r"</?\s*(?:catalog_data|system|assistant|developer|instructions?)\b[^>]*>",
    re.IGNORECASE,
)
_URL_RE = re.compile(r"https?://[^\s\)\]\}>\"',;]+", re.IGNORECASE)


def sanitize_untrusted_text(text: str) -> str:
    """Neutralize delimiter-breakout tags from scraped third-party catalog text."""
    if not text:
        return ""
    cleaned = _CONTROL_TAG_RE.sub("[redacted-tag]", text)
    return cleaned.replace("\x00", "").strip()


def wrap_untrusted_context(docs: Sequence[Any]) -> str:
    """Format retrieved catalog docs inside explicit <catalog_data> boundaries."""
    if not docs:
        return "<catalog_data>\n(No matching coffee entries found in the catalog.)\n</catalog_data>"

    blocks = []
    for idx, doc in enumerate(docs, start=1):
        safe_content = sanitize_untrusted_text(getattr(doc, "page_content", ""))
        blocks.append(f"[{idx}]\n{safe_content}")
    return "<catalog_data>\n" + "\n\n".join(blocks) + "\n</catalog_data>"


def _normalize_url(url: str) -> str:
    return url.strip().rstrip(".,;:!?")


def verify_citations(answer: str, sources: Sequence[Any]) -> dict[str, Any]:
    """Verify every URL cited in an LLM answer exists in retrieved source docs."""
    allowed_urls = {
        _normalize_url(str((getattr(doc, "metadata", None) or {}).get("url") or ""))
        for doc in sources
        if (getattr(doc, "metadata", None) or {}).get("url")
    }

    cited_raw = _URL_RE.findall(answer or "")
    cited_urls: list[str] = []
    for raw in cited_raw:
        norm = _normalize_url(raw)
        if norm and norm not in cited_urls:
            cited_urls.append(norm)

    verified_urls = [u for u in cited_urls if u in allowed_urls]
    hallucinated_urls = [u for u in cited_urls if u not in allowed_urls]

    return {
        "grounded": len(hallucinated_urls) == 0,
        "cited_urls": cited_urls,
        "verified_urls": verified_urls,
        "hallucinated_urls": hallucinated_urls,
    }
