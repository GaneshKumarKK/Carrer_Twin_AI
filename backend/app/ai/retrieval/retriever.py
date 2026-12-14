from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from app.ai.embeddings.embedding_service import get_embedding_service
from app.ai.vector_store.faiss_store import FaissVectorStore


DEFAULT_INDEX_DIR = Path(os.getenv("CAREERTWIN_INDEX_DIR", str(Path(__file__).resolve().parents[4] / "backend" / "artifacts" / "faiss")))


class SemanticRetriever:
    def __init__(self, index_dir: Path | None = None) -> None:
        self.index_dir = index_dir or DEFAULT_INDEX_DIR
        self.store = FaissVectorStore(self.index_dir)
        self._loaded = False

    def _ensure_loaded(self) -> None:
        if not self._loaded:
            self.store.load()
            self._loaded = True

    def retrieve(self, query: str, top_k: int = 5) -> list[dict[str, Any]]:
        query = query.strip()
        if not query:
            raise ValueError("Search query cannot be empty")
        self._ensure_loaded()
        service = get_embedding_service(self.store.manifest.get("embedding_model"))
        vector = service.embed_text(query)
        results: list[dict[str, Any]] = []
        for metadata, score in self.store.search(vector, top_k):
            result = dict(metadata)
            result["text"] = result.get("text", "")
            result["score"] = score
            results.append(result)
        return results

    @property
    def manifest(self) -> dict[str, Any]:
        self._ensure_loaded()
        return self.store.manifest
