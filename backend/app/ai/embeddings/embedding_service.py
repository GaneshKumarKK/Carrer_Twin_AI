from __future__ import annotations

import os
from typing import Any
import numpy as np
from sentence_transformers import SentenceTransformer

DEFAULT_MODEL_NAME = os.getenv("CAREERTWIN_EMBEDDING_MODEL", "sentence-transformers/all-MiniLM-L6-v2")
DEFAULT_DIMENSION = 384


class EmbeddingService:
    def __init__(self, model_name: str = DEFAULT_MODEL_NAME) -> None:
        self.model_name = model_name
        self.dimension = DEFAULT_DIMENSION
        self._model = SentenceTransformer(self.model_name)

    def embed_text(self, text: str) -> np.ndarray:
        embedding = self._model.encode(text, normalize_embeddings=True, convert_to_numpy=True)
        return np.ascontiguousarray(embedding, dtype=np.float32)

    def embed_documents(self, texts: list[str]) -> np.ndarray:
        if not texts:
            return np.empty((0, self.dimension), dtype=np.float32)
        embeddings = self._model.encode(
            texts,
            normalize_embeddings=True,
            convert_to_numpy=True,
            batch_size=32,
            show_progress_bar=False,
        )
        return np.ascontiguousarray(embeddings, dtype=np.float32)


_service_cache: dict[str, EmbeddingService] = {}


def get_embedding_service(model_name: str | None = None) -> EmbeddingService:
    name = model_name or DEFAULT_MODEL_NAME
    if name not in _service_cache:
        _service_cache[name] = EmbeddingService(name)
    return _service_cache[name]
