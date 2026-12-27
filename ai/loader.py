"""Load Mind the Terroir JSON catalogs into LangChain Document objects."""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from langchain_core.documents import Document

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_BEANS_PATH = ROOT / "data" / "beans.json"
DEFAULT_GREEN_PATH = ROOT / "data" / "green_beans.json"

# Approximate FX rates to USD for cross-roaster comparison (aligned with site/generate.py).
RATE_TO_USD = {
    "USD": 1.0,
    "EUR": 1.08,
    "AED": 0.2723,
    "CNY": 0.14,
    "CAD": 0.72,
}


def _to_usd(amount: float | None, currency: str | None) -> float | None:
    if amount is None:
        return None
    rate = RATE_TO_USD.get((currency or "USD").upper())
    if rate is None:
        return None
    return round(float(amount) * rate, 2)


def roasted_to_document(bean: dict[str, Any]) -> Document:
    """Convert a single roasted bean dict from data/beans.json to a Document."""
    name = str(bean.get("name") or "").strip()
    roaster = str(bean.get("roaster") or "").strip()
    origin = str(bean.get("origin") or "").strip() or "Blend"
    process = str(bean.get("process_variety") or "").strip()
    notes = [str(n).strip() for n in (bean.get("tasting_notes") or []) if str(n).strip()]
    price_info = bean.get("price") or {}
    amount = price_info.get("amount")
    currency = price_info.get("currency") or "USD"
    price_usd = _to_usd(amount, currency)
    price_prefix = "from " if price_info.get("from") else ""
    price_str = (
        f"{price_prefix}{amount:.2f} {currency} (~${price_usd:.2f} USD)"
        if amount is not None and price_usd is not None
        else "unknown"
    )
    availability = str(bean.get("availability") or "unknown")
    url = str(bean.get("url") or "").strip()

    lines = [
        f"Coffee: {name} (Roasted Bean)",
        f"Roaster: {roaster}",
        f"Origin: {origin}",
        f"Process / Variety: {process or 'not specified'}",
        f"Tasting Notes: {', '.join(notes) if notes else 'not specified'}",
        f"Price: {price_str}",
        f"Availability: {availability}",
        f"URL: {url}",
    ]

    metadata: dict[str, Any] = {
        "section": "roasted",
        "name": name,
        "roaster": roaster,
        "origin": origin,
        "price_usd": price_usd,
        "score": None,
        "url": url,
    }
    return Document(page_content="\n".join(lines), metadata=metadata)


def green_to_document(lot: dict[str, Any]) -> Document:
    """Convert a single green coffee lot dict from data/green_beans.json to a Document."""
    lot_name = str(lot.get("lot") or "").strip()
    english_name = str(lot.get("english_name") or "").strip()
    roaster = str(lot.get("roaster") or "").strip()
    origin = str(lot.get("origin") or "").strip() or "Blend"
    process = str(lot.get("process") or "").strip()
    notes = [str(n).strip() for n in (lot.get("tasting_notes") or []) if str(n).strip()]
    score_raw = lot.get("score")
    score = float(score_raw) if score_raw is not None else None
    arrival = str(lot.get("arrival") or "").strip()
    url = str(lot.get("url") or "").strip()

    price_per_lb = lot.get("price_per_lb")
    price_display = str(lot.get("price_display") or "").strip()
    if price_per_lb is not None:
        price_usd = round(float(price_per_lb), 2)
        price_str = f"${price_usd:.2f}/lb USD"
    elif lot.get("price_cny") is not None:
        price_usd = _to_usd(lot.get("price_cny"), "CNY")
        price_str = f"{price_display or lot['price_cny']} (~${price_usd:.2f} USD/pack)"
    else:
        price_usd = None
        price_str = price_display or "Contact seller for price"

    title_line = f"{lot_name} ({english_name})" if english_name else lot_name
    lines = [
        f"Coffee: {title_line} (Green Unroasted Lot)",
        f"Supplier: {roaster}",
        f"Origin: {origin}",
        f"Process / Variety: {process or 'not specified'}",
        f"Tasting Notes: {', '.join(notes) if notes else 'not specified'}",
        f"Cupping Score: {score:.1f}" if score is not None else "Cupping Score: not specified",
        f"Arrival: {arrival or 'not specified'}",
        f"Price: {price_str}",
        f"URL: {url}",
    ]

    metadata: dict[str, Any] = {
        "section": "green",
        "name": lot_name,
        "roaster": roaster,
        "origin": origin,
        "price_usd": price_usd,
        "score": score,
        "url": url,
    }
    return Document(page_content="\n".join(lines), metadata=metadata)


def load_catalog_documents(
    beans_path: Path = DEFAULT_BEANS_PATH,
    green_path: Path = DEFAULT_GREEN_PATH,
    section: str = "all",
) -> list[Document]:
    """Load roasted and/or green coffee catalogs as LangChain Documents."""
    if section not in ("all", "roasted", "green"):
        raise ValueError(f"Unsupported section '{section}'. Expected 'all', 'roasted', or 'green'.")

    docs: list[Document] = []
    if section in ("all", "roasted") and beans_path.exists():
        beans_data = json.loads(beans_path.read_text(encoding="utf-8"))
        for bean in beans_data.get("beans", []):
            docs.append(roasted_to_document(bean))

    if section in ("all", "green") and green_path.exists():
        green_data = json.loads(green_path.read_text(encoding="utf-8"))
        for lot in green_data.get("lots", []):
            docs.append(green_to_document(lot))

    return docs
