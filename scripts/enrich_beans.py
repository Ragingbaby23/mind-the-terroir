"""LangChain structured extraction & enrichment pipeline for Mind the Terroir.

Fills missing tasting_notes, origin, process_variety/process, and English
translations for Mandarin green lots (e.g. Ecofarm) using LangChain
`with_structured_output(BeanEnrichment)` plus a deterministic hash cache.

Safe by default: if the configured provider API key is missing, exits 0
without modifying any files so the static GitHub Pages pipeline keeps working.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any, Callable

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from langchain_core.prompts import ChatPromptTemplate

from ai.llm import get_api_key_env, get_chat_model, get_provider, has_api_key
from ai.schemas import BeanEnrichment

DEFAULT_BEANS_PATH = ROOT / "data" / "beans.json"
DEFAULT_GREEN_PATH = ROOT / "data" / "green_beans.json"
DEFAULT_CACHE_PATH = ROOT / "data" / "enrichment_cache.json"

CJK_RE = re.compile(r"[\u4e00-\u9fff]")

ENRICH_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are a specialty coffee catalog curator. Extract or normalize missing "
            "metadata from the provided coffee entry into clean English. "
            "Never invent specific tasting notes if there is no clue in the name, "
            "origin, process, or roaster context—return an empty list when unsure. "
            "Only set english_name when the source name contains non-English text "
            "(for example Mandarin Chinese).",
        ),
        (
            "human",
            "Section: {section}\n"
            "Roaster/Supplier: {roaster}\n"
            "Name/Lot: {name}\n"
            "Current origin: {origin}\n"
            "Current process/variety: {process}\n"
            "Current tasting notes: {tasting_notes}\n"
            "URL: {url}",
        ),
    ]
)


def contains_cjk(text: str | None) -> bool:
    return bool(text and CJK_RE.search(text))


def needs_enrichment(item: dict[str, Any], section: str) -> bool:
    """Return True if an item has missing fields that enrichment can improve."""
    notes = item.get("tasting_notes") or []
    origin = (item.get("origin") or "").strip()
    if section == "roasted":
        proc = (item.get("process_variety") or "").strip()
        return not notes or not origin or not proc

    proc = (item.get("process") or "").strip()
    lot_name = item.get("lot") or ""
    needs_translation = contains_cjk(lot_name) and not (item.get("english_name") or "").strip()
    return not notes or not origin or not proc or needs_translation


def item_cache_key(item: dict[str, Any], section: str) -> str:
    """Compute a deterministic cache key based on item identity and source fields."""
    identity = item.get("id") or item.get("url") or item.get("lot") or item.get("name") or ""
    fingerprint_payload = {
        "section": section,
        "identity": identity,
        "roaster": item.get("roaster") or "",
        "name": item.get("name") if section == "roasted" else item.get("lot"),
        "origin": item.get("origin") or "",
        "process": item.get("process_variety") if section == "roasted" else item.get("process"),
        "tasting_notes": item.get("tasting_notes") or [],
    }
    digest = hashlib.sha256(
        json.dumps(fingerprint_payload, sort_keys=True, ensure_ascii=False).encode("utf-8")
    ).hexdigest()[:16]
    return f"{section}:{identity}:{digest}"


def apply_enrichment(
    item: dict[str, Any],
    enrichment: BeanEnrichment | dict[str, Any],
    section: str,
) -> dict[str, Any]:
    """Return a new item dict with missing fields filled from enrichment."""
    data = enrichment.model_dump() if isinstance(enrichment, BeanEnrichment) else dict(enrichment)
    updated = dict(item)

    if not (updated.get("origin") or "").strip() and data.get("origin"):
        updated["origin"] = data["origin"].strip()

    proc_key = "process_variety" if section == "roasted" else "process"
    if not (updated.get(proc_key) or "").strip() and data.get("process_variety"):
        updated[proc_key] = data["process_variety"].strip()

    if not (updated.get("tasting_notes") or []) and data.get("tasting_notes"):
        cleaned = [
            str(n).strip().lower()
            for n in data["tasting_notes"]
            if str(n).strip()
        ][:5]
        if cleaned:
            updated["tasting_notes"] = cleaned

    if section == "green" and data.get("english_name"):
        eng = str(data["english_name"]).strip()
        if eng and not (updated.get("english_name") or "").strip():
            updated["english_name"] = eng

    return updated


def build_enrichment_chain(chat_model: Any) -> Any:
    """Build the LCEL structured extraction chain."""
    return ENRICH_PROMPT | chat_model.with_structured_output(BeanEnrichment)


def _prompt_inputs(item: dict[str, Any], section: str) -> dict[str, str]:
    name = item.get("name") if section == "roasted" else item.get("lot")
    proc = item.get("process_variety") if section == "roasted" else item.get("process")
    notes = item.get("tasting_notes") or []
    return {
        "section": section,
        "roaster": str(item.get("roaster") or ""),
        "name": str(name or ""),
        "origin": str(item.get("origin") or "unknown"),
        "process": str(proc or "unknown"),
        "tasting_notes": ", ".join(notes) if notes else "none",
        "url": str(item.get("url") or ""),
    }


def _load_cache(cache_path: Path) -> dict[str, dict[str, Any]]:
    if not cache_path.exists():
        return {}
    return json.loads(cache_path.read_text(encoding="utf-8"))


def _save_cache(cache_path: Path, cache: dict[str, dict[str, Any]]) -> None:
    cache_path.parent.mkdir(parents=True, exist_ok=True)
    cache_path.write_text(
        json.dumps(cache, indent=2, ensure_ascii=False, sort_keys=True) + "\n",
        encoding="utf-8",
    )


def enrich_catalog(
    beans_path: Path = DEFAULT_BEANS_PATH,
    green_path: Path = DEFAULT_GREEN_PATH,
    cache_path: Path = DEFAULT_CACHE_PATH,
    section: str = "all",
    limit: int | None = None,
    dry_run: bool = False,
    provider: str | None = None,
    chain: Any | None = None,
    log: Callable[[str], None] = print,
) -> dict[str, int]:
    """Run structured enrichment across roasted and/or green datasets."""
    stats = {
        "candidates": 0,
        "cache_hits": 0,
        "llm_calls": 0,
        "updated": 0,
        "skipped_no_key": 0,
    }

    if chain is None:
        resolved = get_provider(provider)
        if not has_api_key(resolved):
            env_var = get_api_key_env(resolved)
            log(
                f"[enrich] Skipping enrichment: {env_var} is not set for provider "
                f"'{resolved}'. Static pipeline continues safely."
            )
            stats["skipped_no_key"] = 1
            return stats
        chain = build_enrichment_chain(get_chat_model(provider=resolved, temperature=0.0))

    cache = _load_cache(cache_path)
    new_cache = dict(cache)
    remaining = limit

    targets: list[tuple[str, Path, str]] = []
    if section in ("all", "roasted") and beans_path.exists():
        targets.append(("roasted", beans_path, "beans"))
    if section in ("all", "green") and green_path.exists():
        targets.append(("green", green_path, "lots"))

    for sec, path, list_key in targets:
        payload = json.loads(path.read_text(encoding="utf-8"))
        items = payload.get(list_key, [])
        new_items: list[dict[str, Any]] = []
        sec_changed = False

        for item in items:
            if not needs_enrichment(item, sec):
                new_items.append(item)
                continue

            stats["candidates"] += 1
            key = item_cache_key(item, sec)

            if key in new_cache:
                stats["cache_hits"] += 1
                enriched_item = apply_enrichment(item, new_cache[key], sec)
            elif remaining is not None and remaining <= 0:
                new_items.append(item)
                continue
            else:
                result = chain.invoke(_prompt_inputs(item, sec))
                result_dict = (
                    result.model_dump()
                    if isinstance(result, BeanEnrichment)
                    else BeanEnrichment.model_validate(result).model_dump()
                )
                new_cache[key] = result_dict
                stats["llm_calls"] += 1
                if remaining is not None:
                    remaining -= 1
                enriched_item = apply_enrichment(item, result_dict, sec)

            if enriched_item != item:
                stats["updated"] += 1
                sec_changed = True
            new_items.append(enriched_item)

        if sec_changed and not dry_run:
            updated_payload = dict(payload)
            updated_payload[list_key] = new_items
            path.write_text(
                json.dumps(updated_payload, indent=1, ensure_ascii=False) + "\n",
                encoding="utf-8",
            )

    if not dry_run and new_cache != cache:
        _save_cache(cache_path, new_cache)

    mode = "DRY-RUN" if dry_run else "APPLIED"
    log(
        f"[enrich] {mode}: candidates={stats['candidates']}, "
        f"cache_hits={stats['cache_hits']}, llm_calls={stats['llm_calls']}, "
        f"updated={stats['updated']}"
    )
    return stats


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Enrich Mind the Terroir coffee catalogs using LangChain structured output."
    )
    parser.add_argument(
        "--section",
        choices=("all", "roasted", "green"),
        default="all",
        help="Which catalog section to enrich (default: all).",
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=None,
        help="Maximum number of new LLM calls to make in this run.",
    )
    parser.add_argument(
        "--dry-run",
        action="store_true",
        help="Preview enrichment without writing JSON data or cache files.",
    )
    parser.add_argument(
        "--provider",
        choices=("gemini", "openai"),
        default=None,
        help="Override LLM_PROVIDER environment variable.",
    )
    parser.add_argument("--beans-path", type=Path, default=DEFAULT_BEANS_PATH)
    parser.add_argument("--green-path", type=Path, default=DEFAULT_GREEN_PATH)
    parser.add_argument("--cache-path", type=Path, default=DEFAULT_CACHE_PATH)
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> int:
    args = parse_args(argv)
    enrich_catalog(
        beans_path=args.beans_path,
        green_path=args.green_path,
        cache_path=args.cache_path,
        section=args.section,
        limit=args.limit,
        dry_run=args.dry_run,
        provider=args.provider,
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
