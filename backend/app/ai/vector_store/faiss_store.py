from __future__ import annotations

import json
from pathlib import Path
from typing import Any
import faiss
import numpy as np


class IndexNotReadyError(Exception):
    """Raised when the FAISS vector index is not built or files are missing."""
    pass


INDEX_FILENAME = "career_knowledge.index"
METADATA_FILENAME = "career_knowledge.metadata.json"
MANIFEST_FILENAME = "career_knowledge.manifest.json"


class FaissVectorStore:
    def __init__(self, index_dir: Path | str) -> None:
        self.index_dir = Path(index_dir)
        self.index: faiss.IndexFlatIP | None = None
        self.metadata: list[dict[str, Any]] = []
        self.manifest: dict[str, Any] = {}

    def build(
        self,
        vectors: np.ndarray,
        metadata: list[dict[str, Any]],
        model_name: str,
        dimension: int,
        chunk_size: int,
        chunk_overlap: int,
    ) -> dict[str, Any]:
        float_vectors = np.ascontiguousarray(vectors, dtype=np.float32)
        if float_vectors.ndim != 2 or float_vectors.shape[1] != dimension:
            raise ValueError(f"Expected vectors of shape (N, {dimension}), got {float_vectors.shape}")

        self.index = faiss.IndexFlatIP(dimension)
        self.index.add(float_vectors)
        self.metadata = list(metadata)
        self.manifest = {
            "index_type": "IndexFlatIP",
            "similarity": "inner_product",
            "embedding_model": model_name,
            "dimension": dimension,
            "total_vectors": int(float_vectors.shape[0]),
            "total_chunks": len(metadata),
            "chunk_size": chunk_size,
            "chunk_overlap": chunk_overlap,
        }
        return self.manifest

    def save(self) -> None:
        if self.index is None:
            raise ValueError("No index has been built or loaded to save.")
        self.index_dir.mkdir(parents=True, exist_ok=True)
        faiss.write_index(self.index, str(self.index_dir / INDEX_FILENAME))
        (self.index_dir / METADATA_FILENAME).write_text(
            json.dumps(self.metadata, indent=2, ensure_ascii=False), encoding="utf-8"
        )
        (self.index_dir / MANIFEST_FILENAME).write_text(
            json.dumps(self.manifest, indent=2, ensure_ascii=False), encoding="utf-8"
        )

    def load(self) -> FaissVectorStore:
        index_path = self.index_dir / INDEX_FILENAME
        metadata_path = self.index_dir / METADATA_FILENAME
        manifest_path = self.index_dir / MANIFEST_FILENAME

        if not index_path.exists() or not metadata_path.exists() or not manifest_path.exists():
            raise IndexNotReadyError(
                f"FAISS vector store files not found in {self.index_dir}. Run build_vector_index.py first."
            )

        self.index = faiss.read_index(str(index_path))
        self.metadata = json.loads(metadata_path.read_text(encoding="utf-8"))
        self.manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
        return self

    def search(self, query_vector: np.ndarray, top_k: int = 5) -> list[tuple[dict[str, Any], float]]:
        if self.index is None:
            raise IndexNotReadyError("Index must be loaded before searching.")
        vec = np.ascontiguousarray(query_vector, dtype=np.float32)
        if vec.ndim == 1:
            vec = vec.reshape(1, -1)
        k = min(max(1, top_k), self.index.ntotal)
        if k <= 0:
            return []
        distances, indices = self.index.search(vec, k)
        results: list[tuple[dict[str, Any], float]] = []
        for idx, dist in zip(indices[0], distances[0]):
            if 0 <= idx < len(self.metadata):
                results.append((self.metadata[idx], float(dist)))
        return results
