"""Pydantic schemas for LangChain structured extraction in Mind the Terroir."""

from __future__ import annotations

from pydantic import BaseModel, Field


class BeanEnrichment(BaseModel):
    """Structured coffee metadata extracted by an LLM."""

    origin: str | None = Field(
        default=None,
        description=(
            "Country of origin in English (e.g. 'Ethiopia', 'Colombia', 'Panama'), "
            "or null if the coffee is a multi-origin blend or origin is unknown."
        ),
    )
    process_variety: str | None = Field(
        default=None,
        description=(
            "Concise processing method and/or coffee variety in English "
            "(e.g. 'Washed Gesha', 'Natural', 'Anaerobic Honey'), or null if unknown."
        ),
    )
    tasting_notes: list[str] = Field(
        default_factory=list,
        description=(
            "Up to 5 concise lowercase English tasting notes "
            "(e.g. ['jasmine', 'bergamot', 'peach']). Empty list if not determinable."
        ),
    )
    english_name: str | None = Field(
        default=None,
        description=(
            "Clean English translation or summary of the lot name when the source "
            "name contains non-English text (such as Mandarin Ecofarm lots), "
            "otherwise null."
        ),
    )
