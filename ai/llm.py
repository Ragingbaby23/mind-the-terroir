"""Modular LangChain LLM and Embeddings factory (Gemini default, OpenAI optional)."""

from __future__ import annotations

import os
from typing import Any

try:
    from dotenv import load_dotenv
except ImportError:  # pragma: no cover - optional when running without venv
    load_dotenv = None

DEFAULT_PROVIDER = "gemini"
SUPPORTED_PROVIDERS = ("gemini", "openai")

PROVIDER_KEY_ENV = {
    "gemini": "GOOGLE_API_KEY",
    "openai": "OPENAI_API_KEY",
}

DEFAULT_CHAT_MODELS = {
    "gemini": "gemini-2.5-flash",
    "openai": "gpt-4o-mini",
}

DEFAULT_EMBEDDING_MODELS = {
    "gemini": "models/text-embedding-004",
    "openai": "text-embedding-3-small",
}

CHAT_MODEL_ENV = {
    "gemini": "GEMINI_CHAT_MODEL",
    "openai": "OPENAI_CHAT_MODEL",
}

EMBEDDING_MODEL_ENV = {
    "gemini": "GEMINI_EMBEDDING_MODEL",
    "openai": "OPENAI_EMBEDDING_MODEL",
}


class UnsupportedProviderError(ValueError):
    """Raised when LLM_PROVIDER is not one of the supported providers."""


class MissingAPIKeyError(RuntimeError):
    """Raised when the API key required for the selected provider is missing."""


def _load_env_once() -> None:
    if load_dotenv is not None:
        load_dotenv(override=False)


def get_provider(provider: str | None = None) -> str:
    """Resolve and validate the active LLM provider ('gemini' or 'openai')."""
    _load_env_once()
    raw = (provider or os.getenv("LLM_PROVIDER") or DEFAULT_PROVIDER).strip().lower()
    if raw not in SUPPORTED_PROVIDERS:
        supported = ", ".join(SUPPORTED_PROVIDERS)
        raise UnsupportedProviderError(
            f"Unsupported LLM_PROVIDER '{raw}'. Choose one of: {supported}."
        )
    return raw


def get_api_key_env(provider: str | None = None) -> str:
    """Return the environment variable name for the resolved provider."""
    resolved = get_provider(provider)
    return PROVIDER_KEY_ENV[resolved]


def has_api_key(provider: str | None = None) -> bool:
    """Return True if the required API key for the resolved provider is set."""
    env_var = get_api_key_env(provider)
    return bool((os.getenv(env_var) or "").strip())


def _require_api_key(provider: str) -> str:
    env_var = PROVIDER_KEY_ENV[provider]
    value = (os.getenv(env_var) or "").strip()
    if not value:
        raise MissingAPIKeyError(
            f"Missing {env_var} for LLM_PROVIDER='{provider}'. "
            f"Set {env_var} in your environment or .env file (see .env.example)."
        )
    return value


def get_chat_model(
    provider: str | None = None,
    model: str | None = None,
    temperature: float = 0.0,
) -> Any:
    """Create a LangChain ChatModel for the configured provider."""
    resolved = get_provider(provider)
    api_key = _require_api_key(resolved)
    chosen_model = (
        model
        or (os.getenv(CHAT_MODEL_ENV[resolved]) or "").strip()
        or DEFAULT_CHAT_MODELS[resolved]
    )

    if resolved == "gemini":
        from langchain_google_genai import ChatGoogleGenerativeAI

        return ChatGoogleGenerativeAI(
            model=chosen_model,
            google_api_key=api_key,
            temperature=temperature,
        )

    from langchain_openai import ChatOpenAI

    return ChatOpenAI(
        model=chosen_model,
        api_key=api_key,
        temperature=temperature,
    )


def get_embeddings(
    provider: str | None = None,
    model: str | None = None,
) -> Any:
    """Create a LangChain Embeddings instance for the configured provider."""
    resolved = get_provider(provider)
    api_key = _require_api_key(resolved)
    chosen_model = (
        model
        or (os.getenv(EMBEDDING_MODEL_ENV[resolved]) or "").strip()
        or DEFAULT_EMBEDDING_MODELS[resolved]
    )

    if resolved == "gemini":
        from langchain_google_genai import GoogleGenerativeAIEmbeddings

        return GoogleGenerativeAIEmbeddings(
            model=chosen_model,
            google_api_key=api_key,
        )

    from langchain_openai import OpenAIEmbeddings

    return OpenAIEmbeddings(
        model=chosen_model,
        api_key=api_key,
    )
