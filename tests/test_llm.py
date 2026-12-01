"""Unit tests for ai/llm.py provider factory and API key validation."""

from __future__ import annotations

from unittest.mock import MagicMock, patch

import pytest

from ai.llm import (
    DEFAULT_CHAT_MODELS,
    DEFAULT_EMBEDDING_MODELS,
    MissingAPIKeyError,
    UnsupportedProviderError,
    get_chat_model,
    get_embeddings,
    get_provider,
    has_api_key,
)


def test_get_provider_defaults_to_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("LLM_PROVIDER", raising=False)
    assert get_provider() == "gemini"


def test_get_provider_reads_env_and_normalizes(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "  OpenAI ")
    assert get_provider() == "openai"


def test_get_provider_rejects_unknown_provider(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "anthropic")
    with pytest.raises(UnsupportedProviderError, match="Unsupported LLM_PROVIDER"):
        get_provider()


def test_has_api_key_checks_active_provider(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    assert has_api_key() is False

    monkeypatch.setenv("GOOGLE_API_KEY", "test-google-key")
    assert has_api_key() is True

    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    assert has_api_key("openai") is False


def test_get_chat_model_missing_gemini_key_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.delenv("GOOGLE_API_KEY", raising=False)
    with pytest.raises(MissingAPIKeyError, match="GOOGLE_API_KEY"):
        get_chat_model()


def test_get_chat_model_missing_openai_key_raises(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    with pytest.raises(MissingAPIKeyError, match="OPENAI_API_KEY"):
        get_chat_model()


def test_get_chat_model_constructs_gemini(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "gemini")
    monkeypatch.setenv("GOOGLE_API_KEY", "fake-gemini-key")
    monkeypatch.delenv("GEMINI_CHAT_MODEL", raising=False)

    fake_cls = MagicMock(return_value="gemini-chat-instance")
    with patch("langchain_google_genai.ChatGoogleGenerativeAI", fake_cls):
        model = get_chat_model(temperature=0.3)

    assert model == "gemini-chat-instance"
    fake_cls.assert_called_once_with(
        model=DEFAULT_CHAT_MODELS["gemini"],
        google_api_key="fake-gemini-key",
        temperature=0.3,
    )


def test_get_chat_model_constructs_openai(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_PROVIDER", "openai")
    monkeypatch.setenv("OPENAI_API_KEY", "fake-openai-key")
    monkeypatch.delenv("OPENAI_CHAT_MODEL", raising=False)

    fake_cls = MagicMock(return_value="openai-chat-instance")
    with patch("langchain_openai.ChatOpenAI", fake_cls):
        model = get_chat_model()

    assert model == "openai-chat-instance"
    fake_cls.assert_called_once_with(
        model=DEFAULT_CHAT_MODELS["openai"],
        api_key="fake-openai-key",
        temperature=0.0,
    )


def test_get_embeddings_constructs_gemini_and_openai(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("GOOGLE_API_KEY", "fake-gemini-key")
    monkeypatch.setenv("OPENAI_API_KEY", "fake-openai-key")
    monkeypatch.delenv("GEMINI_EMBEDDING_MODEL", raising=False)
    monkeypatch.delenv("OPENAI_EMBEDDING_MODEL", raising=False)

    fake_gemini = MagicMock(return_value="gemini-emb")
    with patch("langchain_google_genai.GoogleGenerativeAIEmbeddings", fake_gemini):
        assert get_embeddings("gemini") == "gemini-emb"
    fake_gemini.assert_called_once_with(
        model=DEFAULT_EMBEDDING_MODELS["gemini"],
        google_api_key="fake-gemini-key",
    )

    fake_openai = MagicMock(return_value="openai-emb")
    with patch("langchain_openai.OpenAIEmbeddings", fake_openai):
        assert get_embeddings("openai") == "openai-emb"
    fake_openai.assert_called_once_with(
        model=DEFAULT_EMBEDDING_MODELS["openai"],
        api_key="fake-openai-key",
    )
