#!/usr/bin/env python3
"""Validate CareerTwin Phase 3 structured career knowledge."""
from __future__ import annotations

import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
KNOWLEDGE = ROOT / "knowledge"
CAREERS = KNOWLEDGE / "careers"
TAXONOMY = KNOWLEDGE / "skills" / "taxonomy.json"
REQUIRED = {
    "career_id", "career_name", "category", "short_description", "responsibilities", "required_skills",
    "programming_languages", "frameworks", "databases", "cloud_platforms", "tools", "AI_ML_skills",
    "soft_skills", "education_requirements", "certifications", "typical_projects", "beginner_skills",
    "intermediate_skills", "advanced_skills", "related_careers", "learning_path", "industry_context",
}


def main() -> int:
    errors: list[str] = []
    career_files = sorted(CAREERS.glob("*.json"))
    careers = []
    for path in career_files:
        try:
            careers.append(json.loads(path.read_text(encoding="utf-8")))
        except json.JSONDecodeError as exc:
            errors.append(f"{path.name}: invalid JSON ({exc})")
    names = [career.get("career_name") for career in careers]
    ids = [career.get("career_id") for career in careers]
    if len(names) != len(set(names)): errors.append("duplicate career_name values")
    if len(ids) != len(set(ids)): errors.append("duplicate career_id values")
    taxonomy = json.loads(TAXONOMY.read_text(encoding="utf-8"))["skills"]
    canonical = {skill["canonical_name"] for skill in taxonomy}
    aliases = [alias.casefold() for skill in taxonomy for alias in skill["aliases"]]
    if len(aliases) != len(set(aliases)): errors.append("duplicate taxonomy aliases")
    career_names = set(names)
    all_skill_names: set[str] = set()
    for career in careers:
        missing = REQUIRED - set(career)
        if missing: errors.append(f"{career.get('career_id')}: missing fields {sorted(missing)}")
        list_fields = ("programming_languages", "frameworks", "databases", "cloud_platforms", "tools", "AI_ML_skills", "soft_skills", "beginner_skills", "intermediate_skills", "advanced_skills")
        for field in list_fields:
            values = [str(item).casefold() for item in career.get(field, [])]
            if len(values) != len(set(values)): errors.append(f"{career.get('career_id')}: duplicate entries in {field}")
            all_skill_names.update(values)
        required_names = [str(item.get("name", "")).casefold() for item in career.get("required_skills", [])]
        if len(required_names) != len(set(required_names)): errors.append(f"{career.get('career_id')}: duplicate entries in required_skills")
        all_skill_names.update(required_names)
        for related in career.get("related_careers", []):
            if related not in career_names: errors.append(f"{career.get('career_id')}: invalid related career {related}")
        learning = career.get("learning_path", {})
        for level in ("beginner", "intermediate", "advanced"):
            if not learning.get(level): errors.append(f"{career.get('career_id')}: empty learning path level {level}")
            if learning.get(level) != career.get(f"{level}_skills"): errors.append(f"{career.get('career_id')}: learning path mismatch for {level}")
        if not career.get("short_description") or not career.get("responsibilities"): errors.append(f"{career.get('career_id')}: empty critical field")
    print(f"careers: {len(careers)}")
    print(f"unique taxonomy skills: {len(canonical)}")
    print(f"unique career skill references: {len(all_skill_names)}")
    print(f"missing fields: {sum('missing fields' in error for error in errors)}")
    print(f"duplicate skills: {sum('duplicate' in error for error in errors)}")
    print(f"invalid relationships: {sum('invalid related career' in error for error in errors)}")
    if errors:
        print("\nValidation errors:")
        print("\n".join(f"- {error}" for error in errors))
        return 1
    print("validation: PASS")
    return 0


if __name__ == "__main__":
    sys.exit(main())
