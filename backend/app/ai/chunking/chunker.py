from __future__ import annotations

import re
from dataclasses import dataclass
from typing import Any

from app.knowledge_loader import KnowledgeDocument


@dataclass(frozen=True)
class Chunk:
    chunk_id: str
    text: str
    metadata: dict[str, Any]


def normalize_text(text: str) -> str:
    cleaned = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.strip() for line in cleaned.split("\n")]
    result = "\n".join(lines).strip()
    return re.sub(r"\n{3,}", "\n\n", result)


def _split_into_sections(text: str) -> list[tuple[str, str]]:
    normalized = normalize_text(text)
    blocks = re.split(r"(?:\n\n|\A)(?=##?\s+)", normalized)
    sections: list[tuple[str, str]] = []
    for block in blocks:
        block = block.strip()
        if not block:
            continue
        lines = block.split("\n", 1)
        header_line = lines[0].strip()
        if header_line.startswith("## "):
            title = header_line[3:].strip()
        elif header_line.startswith("# "):
            title = "Overview"
        else:
            title = "Overview"
        sections.append((title, block))
    return sections


def chunk_document(
    document: KnowledgeDocument,
    chunk_size: int = 900,
    chunk_overlap: int = 120,
) -> list[Chunk]:
    sections = _split_into_sections(document.text)
    chunks: list[Chunk] = []
    chunk_index = 0

    for section_title, section_text in sections:
        clean_text = normalize_text(section_text)
        if len(clean_text) <= chunk_size:
            chunk_pieces = [clean_text]
        else:
            step = max(1, chunk_size - chunk_overlap)
            chunk_pieces = []
            for start in range(0, len(clean_text), step):
                end = min(start + chunk_size, len(clean_text))
                piece = clean_text[start:end].strip()
                if piece:
                    chunk_pieces.append(piece)
                if end >= len(clean_text):
                    break

        for piece in chunk_pieces:
            chunk_id = f"{document.document_id}:{chunk_index}"
            metadata = {
                "career_id": document.document_id,
                "career_name": document.title,
                "category": document.metadata.get("category", ""),
                "document_type": "career_profile",
                "source": "career_profile",
                "section": section_title,
                "chunk_id": chunk_id,
            }
            chunks.append(Chunk(chunk_id=chunk_id, text=piece, metadata=metadata))
            chunk_index += 1

    return chunks


def chunk_documents(
    documents: list[KnowledgeDocument],
    chunk_size: int = 900,
    chunk_overlap: int = 120,
) -> list[Chunk]:
    all_chunks: list[Chunk] = []
    for doc in documents:
        all_chunks.extend(chunk_document(doc, chunk_size=chunk_size, chunk_overlap=chunk_overlap))
    return all_chunks
