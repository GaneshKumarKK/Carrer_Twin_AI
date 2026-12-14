# CareerTwin Career Knowledge Base

This directory is the Phase 3 source of truth for structured career knowledge. The eight initial profiles live in `careers/` and the canonical skill taxonomy lives in `skills/taxonomy.json`.

## Schema

Every career file includes a stable `career_id`, display name, category, description, responsibilities, categorized required skills, technologies, soft skills, education and certification context, typical projects, beginner/intermediate/advanced skills, related careers, a matching `learning_path`, and industry context. Repeated skills across sections are intentional relationships; duplicates within one field are invalid.

## Add a career

1. Copy an existing JSON file into `knowledge/careers/` with a new snake_case `career_id`.
2. Keep all required fields and ensure `related_careers` uses exact existing `career_name` values.
3. Reuse canonical taxonomy spellings; add a taxonomy entry and explicit aliases in `skills/taxonomy.json` when a new skill is needed.
4. Keep the three `learning_path` arrays identical to their corresponding level arrays.
5. Run `python3 scripts/validate_knowledge.py` and the project tests.

The loader produces clean document objects with stable IDs, titles, metadata, and markdown-like text. Phase 4 can consume these objects for chunking and embeddings without changing the source dataset.
