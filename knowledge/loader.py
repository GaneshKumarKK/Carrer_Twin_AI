"""Load CareerTwin knowledge files into clean document objects for later chunking."""
from __future__ import annotations

import json
from dataclasses import dataclass
from pathlib import Path
from typing import Any


ROOT = Path(__file__).resolve().parent
CAREERS_DIR = ROOT / "careers"
TAXONOMY_PATH = ROOT / "skills" / "taxonomy.json"


@dataclass(frozen=True)
class KnowledgeDocument:
    document_id: str
    title: str
    text: str
    metadata: dict[str, Any]


def load_taxonomy() -> dict[str, dict[str, Any]]:
    payload = json.loads(TAXONOMY_PATH.read_text(encoding="utf-8"))
    return {skill["canonical_name"].casefold(): skill for skill in payload["skills"]}


def load_careers() -> list[dict[str, Any]]:
    return [json.loads(path.read_text(encoding="utf-8")) for path in sorted(CAREERS_DIR.glob("*.json"))]


def _section(title: str, values: list[str]) -> str:
    return f"## {title}\n" + "\n".join(f"- {value}" for value in values) if values else ""


def career_to_document(career: dict[str, Any]) -> KnowledgeDocument:
    learning = career["learning_path"]
    blocks = [
        f"# {career['career_name']}",
        f"Category: {career['category']}",
        career["short_description"],
        _section("Responsibilities", career["responsibilities"]),
        _section("Required skills", [f"{item['name']} ({item['importance']})" for item in career["required_skills"]]),
        _section("Programming languages", career["programming_languages"]),
        _section("Frameworks", career["frameworks"]),
        _section("Databases", career["databases"]),
        _section("Cloud platforms", career["cloud_platforms"]),
        _section("Tools", career["tools"]),
        _section("AI and ML skills", career["AI_ML_skills"]),
        _section("Soft skills", career["soft_skills"]),
        _section("Education", career["education_requirements"]),
        _section("Certifications", career["certifications"]),
        _section("Typical projects", career["typical_projects"]),
        _section("Beginner learning path", learning["beginner"]),
        _section("Intermediate learning path", learning["intermediate"]),
        _section("Advanced learning path", learning["advanced"]),
        _section("Related careers", career["related_careers"]),
        f"## Industry context\n{career['industry_context']}",
    ]
    text = "\n\n".join(block for block in blocks if block)
    return KnowledgeDocument(career["career_id"], career["career_name"], text, {"category": career["category"], "schema_version": career["schema_version"]})


def load_documents() -> list[KnowledgeDocument]:
    return [career_to_document(career) for career in load_careers()]
