from pathlib import Path

import numpy as np

from app.ai.chunking.chunker import chunk_document, normalize_text
from app.ai.embeddings.embedding_service import get_embedding_service
from app.ai.retrieval.retriever import SemanticRetriever
from app.ai.vector_store.faiss_store import FaissVectorStore
from app.knowledge_loader import load_documents


def test_normalization_and_logical_chunking_preserve_metadata():
    document = load_documents()[0]
    assert normalize_text(" a\r\n\r\n\r\n b ") == "a\n\nb"
    chunks = chunk_document(document, chunk_size=260, chunk_overlap=40)
    assert len(chunks) > 1
    assert all(chunk.metadata["career_id"] == document.document_id for chunk in chunks)
    assert all(chunk.metadata["document_type"] == "career_profile" for chunk in chunks)
    assert any(chunk.metadata["section"] == "Responsibilities" for chunk in chunks)


def test_embedding_model_outputs_consistent_normalized_vectors():
    service = get_embedding_service()
    vectors = service.embed_documents(["large language models and retrieval", "cloud infrastructure and Kubernetes"])
    assert vectors.shape == (2, service.dimension)
    assert service.dimension == 384
    assert np.allclose(np.linalg.norm(vectors, axis=1), 1.0, atol=1e-3)


def test_faiss_store_saves_loads_and_keeps_metadata_aligned(tmp_path: Path):
    vectors = np.asarray([[1.0, 0.0], [0.0, 1.0]], dtype="float32")
    metadata = [{"chunk_id": "a", "career_id": "ai_engineer", "text": "AI systems"}, {"chunk_id": "b", "career_id": "cloud_engineer", "text": "Cloud systems"}]
    store = FaissVectorStore(tmp_path)
    store.build(vectors, metadata, model_name="test-model", dimension=2, chunk_size=10, chunk_overlap=2)
    store.save()
    loaded = FaissVectorStore(tmp_path).load()
    results = loaded.search(np.asarray([1.0, 0.0], dtype="float32"), top_k=1)
    assert results[0][0]["chunk_id"] == "a"
    assert results[0][1] > 0.99
    assert loaded.manifest["index_type"] == "IndexFlatIP"


def test_persisted_index_retrieves_actual_career_evidence():
    retriever = SemanticRetriever()
    results = retriever.retrieve("large language models and RAG", top_k=3)
    assert results
    assert any(result["career_id"] == "genai_engineer" for result in results)
    assert all("text" in result and "score" in result for result in results)
