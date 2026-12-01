"""CLI for the Mind the Terroir AI Coffee Sommelier (LangChain RAG)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from ai.llm import MissingAPIKeyError, UnsupportedProviderError
from ai.sommelier import DEFAULT_PERSIST_DIR, TerroirSommelier


def format_response(result: dict[str, Any]) -> str:
    """Format a sommelier answer and its matched coffee sources for CLI output."""
    lines = [str(result["answer"]).strip()]
    sources = result.get("sources") or []
    if sources:
        lines.append("\nMatched coffees:")
        for idx, doc in enumerate(sources, start=1):
            meta = doc.metadata
            name = meta.get("name") or "Unknown"
            roaster = meta.get("roaster") or "Unknown"
            origin = meta.get("origin") or "Blend"
            sec = meta.get("section") or ""
            url = meta.get("url") or ""
            lines.append(f"  {idx}. [{sec}] {name} — {roaster} ({origin}) | {url}")
    return "\n".join(lines)


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Ask the Mind the Terroir AI Coffee Sommelier about roasted & green coffees."
    )
    parser.add_argument(
        "question",
        nargs="?",
        default=None,
        help="One-shot question. Omit to launch interactive chat mode.",
    )
    parser.add_argument(
        "--section",
        choices=("roasted", "green"),
        default=None,
        help="Restrict search to roasted or green beans.",
    )
    parser.add_argument(
        "--k",
        type=int,
        default=5,
        help="Number of catalog entries to retrieve (default: 5).",
    )
    parser.add_argument(
        "--rebuild-index",
        action="store_true",
        help="Force rebuild of the local vector index.",
    )
    parser.add_argument(
        "--provider",
        choices=("gemini", "openai"),
        default=None,
        help="Override LLM_PROVIDER environment variable.",
    )
    parser.add_argument(
        "--in-memory",
        action="store_true",
        help="Use InMemoryVectorStore instead of persistent Chroma.",
    )
    parser.add_argument(
        "--persist-dir",
        type=Path,
        default=DEFAULT_PERSIST_DIR,
        help="Directory for persistent Chroma index (default: .chroma).",
    )
    return parser.parse_args(argv)


def run_cli(
    argv: list[str] | None = None,
    sommelier: TerroirSommelier | None = None,
) -> int:
    args = parse_args(argv)

    if sommelier is None:
        try:
            sommelier = TerroirSommelier(
                provider=args.provider,
                persist_dir=None if args.in_memory else args.persist_dir,
                rebuild_index=args.rebuild_index,
                use_chroma=not args.in_memory,
            )
        except (MissingAPIKeyError, UnsupportedProviderError) as exc:
            print(f"Error: {exc}", file=sys.stderr)
            return 1

    if args.question:
        result = sommelier.ask(args.question, k=args.k, section=args.section)
        print(format_response(result))
        return 0

    print("Mind the Terroir AI Sommelier (type 'exit' or 'quit' to stop)")
    while True:
        try:
            prompt = input("\nterroir> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not prompt:
            continue
        if prompt.lower() in ("exit", "quit", "q"):
            break
        result = sommelier.ask(prompt, k=args.k, section=args.section)
        print("\n" + format_response(result))
    return 0


def main() -> int:
    return run_cli()


if __name__ == "__main__":
    raise SystemExit(main())
