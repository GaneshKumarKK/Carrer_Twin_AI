#!/usr/bin/env python3
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))

from app.ai.chunking.chunker import chunk_documents
from app.ai.embeddings.embedding_service import get_embedding_service
from app.ai.vector_store.faiss_store import FaissVectorStore
from app.knowledge_loader import load_documents


CHUNK_SIZE = 900
CHUNK_OVERLAP = 120
INDEX_DIR = ROOT / "backend" / "artifacts" / "faiss"


def main() -> int:
    documents = load_documents()
    chunks = chunk_documents(documents, chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
    service = get_embedding_service()
    vectors = service.embed_documents([chunk.text for chunk in chunks])
    metadata = [{**chunk.metadata, "chunk_id": chunk.chunk_id, "text": chunk.text} for chunk in chunks]
    store = FaissVectorStore(INDEX_DIR)
    manifest = store.build(vectors, metadata, model_name=service.model_name, dimension=service.dimension, chunk_size=CHUNK_SIZE, chunk_overlap=CHUNK_OVERLAP)
    store.save()
    summary = {"career_documents": len(documents), "total_chunks": len(chunks), "embedding_model": service.model_name, "embedding_dimension": service.dimension, "faiss_vectors": int(vectors.shape[0]), "index_type": manifest["index_type"], "similarity": manifest["similarity"], "index_directory": str(INDEX_DIR.relative_to(ROOT))}
    print(json.dumps(summary, indent=2))
    print("Index saved successfully")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
