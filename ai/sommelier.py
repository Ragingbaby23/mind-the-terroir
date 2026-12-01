"""AI Coffee Sommelier RAG engine for Mind the Terroir."""

from __future__ import annotations

import shutil
from pathlib import Path
from typing import Any

from langchain_core.documents import Document
from langchain_core.output_parsers import StrOutputParser
from langchain_core.prompts import ChatPromptTemplate
from langchain_core.vectorstores import InMemoryVectorStore

from ai.llm import get_chat_model, get_embeddings
from ai.loader import DEFAULT_BEANS_PATH, DEFAULT_GREEN_PATH, load_catalog_documents

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_PERSIST_DIR = ROOT / ".chroma"
COLLECTION_NAME = "mind_the_terroir"

SOMMELIER_PROMPT = ChatPromptTemplate.from_messages(
    [
        (
            "system",
            "You are the Mind the Terroir AI Coffee Sommelier. "
            "Answer the user's question using ONLY the retrieved coffee catalog entries below. "
            "Recommend specific coffees with their roaster/supplier, origin, process, "
            "tasting notes, price, and exact product URL. "
            "If the catalog context does not contain a matching coffee, say so clearly "
            "and suggest the closest available alternatives from the context.",
        ),
        (
            "human",
            "Catalog context:\n{context}\n\nUser question: {question}",
        ),
    ]
)


def _sanitize_metadata_for_chroma(doc: Document) -> Document:
    """Chroma only accepts str/int/float/bool metadata values (no None)."""
    clean_meta = {
        k: v for k, v in doc.metadata.items() if isinstance(v, (str, int, float, bool))
    }
    return Document(page_content=doc.page_content, metadata=clean_meta)


def format_documents(docs: list[Document]) -> str:
    """Format retrieved catalog Documents into a prompt context block."""
    if not docs:
        return "(No matching coffee entries found in the catalog.)"
    blocks = []
    for idx, doc in enumerate(docs, start=1):
        blocks.append(f"[{idx}]\n{doc.page_content}")
    return "\n\n".join(blocks)


def build_vector_store(
    documents: list[Document],
    embeddings: Any,
    persist_dir: Path | None = DEFAULT_PERSIST_DIR,
    rebuild: bool = False,
    use_chroma: bool = True,
) -> Any:
    """Build or load a vector store (persistent Chroma with InMemoryVectorStore fallback)."""
    if use_chroma and persist_dir is not None:
        try:
            from langchain_chroma import Chroma

            persist_path = Path(persist_dir)
            if rebuild and persist_path.exists():
                shutil.rmtree(persist_path)

            if persist_path.exists() and any(persist_path.iterdir()):
                return Chroma(
                    collection_name=COLLECTION_NAME,
                    embedding_function=embeddings,
                    persist_directory=str(persist_path),
                )

            persist_path.mkdir(parents=True, exist_ok=True)
            safe_docs = [_sanitize_metadata_for_chroma(d) for d in documents]
            return Chroma.from_documents(
                documents=safe_docs,
                embedding=embeddings,
                collection_name=COLLECTION_NAME,
                persist_directory=str(persist_path),
            )
        except ImportError:
            pass

    store = InMemoryVectorStore(embedding=embeddings)
    if documents:
        store.add_documents(documents)
    return store


class TerroirSommelier:
    """RAG coffee recommender over Mind the Terroir roasted & green catalogs."""

    def __init__(
        self,
        chat_model: Any | None = None,
        embeddings: Any | None = None,
        provider: str | None = None,
        beans_path: Path = DEFAULT_BEANS_PATH,
        green_path: Path = DEFAULT_GREEN_PATH,
        persist_dir: Path | None = DEFAULT_PERSIST_DIR,
        rebuild_index: bool = False,
        use_chroma: bool = True,
    ) -> None:
        self.chat_model = chat_model or get_chat_model(provider=provider, temperature=0.2)
        self.embeddings = embeddings or get_embeddings(provider=provider)
        self.documents = load_catalog_documents(
            beans_path=beans_path,
            green_path=green_path,
            section="all",
        )
        self.vector_store = build_vector_store(
            documents=self.documents,
            embeddings=self.embeddings,
            persist_dir=persist_dir,
            rebuild=rebuild_index,
            use_chroma=use_chroma,
        )
        self.chain = SOMMELIER_PROMPT | self.chat_model | StrOutputParser()

    def retrieve(
        self,
        query: str,
        k: int = 5,
        section: str | None = None,
    ) -> list[Document]:
        """Retrieve the top-k matching coffee documents, optionally filtered by section."""
        if section is not None and section not in ("roasted", "green"):
            raise ValueError("section must be 'roasted', 'green', or None.")

        if isinstance(self.vector_store, InMemoryVectorStore):
            if section:
                return self.vector_store.similarity_search(
                    query,
                    k=k,
                    filter=lambda doc: doc.metadata.get("section") == section,
                )
            return self.vector_store.similarity_search(query, k=k)

        search_kwargs: dict[str, Any] = {"k": k}
        if section:
            search_kwargs["filter"] = {"section": section}
        return self.vector_store.similarity_search(query, **search_kwargs)

    def ask(
        self,
        question: str,
        k: int = 5,
        section: str | None = None,
    ) -> dict[str, Any]:
        """Run RAG retrieval and return the sommelier's answer and source documents."""
        sources = self.retrieve(question, k=k, section=section)
        context = format_documents(sources)
        answer = self.chain.invoke({"context": context, "question": question})
        return {"answer": answer, "sources": sources}
