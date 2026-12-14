from app.knowledge_loader import load_careers, load_documents, load_taxonomy


def test_all_careers_and_taxonomy_load():
    careers = load_careers()
    taxonomy = load_taxonomy()
    assert len(careers) == 8
    assert len(taxonomy) >= 50
    assert taxonomy["python"]["canonical_name"] == "Python"


def test_documents_are_clean_and_chunk_ready():
    documents = load_documents()
    assert len(documents) == 8
    assert all(document.document_id and document.title for document in documents)
    assert all(document.text.startswith("# ") for document in documents)
    assert all("Responsibilities" in document.text for document in documents)
    assert all(document.metadata["schema_version"] == "1.0" for document in documents)
