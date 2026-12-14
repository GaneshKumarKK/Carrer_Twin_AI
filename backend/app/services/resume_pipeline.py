from __future__ import annotations

import re
from pathlib import Path
from typing import Any

import fitz

from .taxonomy import SKILL_TAXONOMY, SkillDefinition


class ResumeProcessingError(Exception):
    """A safe, user-facing resume processing failure."""


def extract_pdf_text(pdf_bytes: bytes, max_pages: int = 30) -> str:
    if not pdf_bytes.startswith(b"%PDF"):
        raise ResumeProcessingError("Please upload a valid PDF resume.")
    try:
        document = fitz.open(stream=pdf_bytes, filetype="pdf")
        if document.needs_pass:
            raise ResumeProcessingError("This PDF is password-protected. Upload an unlocked, text-readable PDF.")
        if document.page_count == 0:
            raise ResumeProcessingError("The PDF has no pages to process.")
        page_text = [document.load_page(index).get_text("text") for index in range(min(document.page_count, max_pages))]
        document.close()
    except ResumeProcessingError:
        raise
    except Exception as exc:
        raise ResumeProcessingError("The PDF could not be opened. Please upload a valid, uncorrupted file.") from exc
    text = clean_extracted_text("\n".join(page_text))
    if not text:
        raise ResumeProcessingError("No selectable text was found. Please upload a text-readable PDF rather than an image-only scan.")
    return text


def clean_extracted_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[.]{4,}", "...", text)
    return "\n".join(line.strip() for line in text.splitlines()).strip()


def _phrase_matches(text: str) -> list[SkillDefinition]:
    found: list[tuple[int, SkillDefinition]] = []
    for skill in SKILL_TAXONOMY:
        for phrase in (skill.name, *skill.aliases):
            match = re.search(rf"(?<![\w+#]){re.escape(phrase)}(?![\w+#])", text, flags=re.IGNORECASE)
            if match:
                found.append((match.start(), skill))
                break
    return [skill for _, skill in sorted(found, key=lambda pair: pair[0])]


def _load_spacy():
    try:
        import spacy
        try:
            return spacy.load("en_core_web_sm")
        except OSError:
            # Keep processing useful with vocabulary matching when the optional model is not installed.
            return spacy.blank("en")
    except ImportError:
        return None


def _section_lines(text: str, headings: tuple[str, ...]) -> list[str]:
    lines = text.splitlines()
    active = False
    output: list[str] = []
    for line in lines:
        normalized = line.strip().casefold().rstrip(":")
        if any(heading in normalized for heading in headings):
            active = True
            continue
        if active and normalized and any(other in normalized for other in ("experience", "education", "skills", "projects", "certifications", "summary")):
            if not any(heading in normalized for heading in headings):
                active = False
        if active and line.strip(): output.append(line.strip())
    return output[:30]


def analyze_resume_text(text: str) -> dict[str, Any]:
    skills = _phrase_matches(text)
    nlp = _load_spacy()
    entities: list[dict[str, str]] = []
    if nlp:
        doc = nlp(text)
        entities = [{"text": entity.text.strip(), "label": entity.label_} for entity in doc.ents if entity.text.strip()]
    organizations = sorted({entity["text"] for entity in entities if entity["label"] in {"ORG", "FAC", "GPE"}})
    roles = sorted({line for line in text.splitlines() if re.search(r"\b(engineer|developer|designer|analyst|manager|scientist|intern|consultant|lead)\b", line, flags=re.I)})[:20]
    certifications = _section_lines(text, ("certification", "certificate"))
    education = _section_lines(text, ("education", "academic"))
    projects = _section_lines(text, ("project", "projects"))
    return {
        "skills": [skill.name for skill in skills],
        "skill_details": [{"name": skill.name, "category": skill.category} for skill in skills],
        "programming_languages": [skill.name for skill in skills if skill.category == "Programming Languages"],
        "frameworks": [skill.name for skill in skills if skill.category == "Frameworks"],
        "databases": [skill.name for skill in skills if skill.category == "Databases"],
        "cloud": [skill.name for skill in skills if skill.category == "Cloud"],
        "tools": [skill.name for skill in skills if skill.category == "Tools"],
        "ai_ml": [skill.name for skill in skills if skill.category == "AI/ML"],
        "education": education,
        "certifications": certifications,
        "organizations": organizations,
        "roles": roles,
        "projects": projects,
        "entities": entities,
        "model": "en_core_web_sm when installed; taxonomy phrase matching fallback",
    }


def process_resume_bytes(pdf_bytes: bytes) -> tuple[str, dict[str, Any]]:
    extracted_text = extract_pdf_text(pdf_bytes)
    return extracted_text, analyze_resume_text(extracted_text)
