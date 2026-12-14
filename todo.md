# CareerTwin AI Implementation Todo

## Completed: Phase 1–3

- [x] Student registration, login, profile, dashboard, and authenticated workspace.
- [x] Private resume upload, PDF extraction, NLP skill extraction, and source-aware skill editing.
- [x] Eight structured career records, 53-skill taxonomy, deterministic validation, loaders, Career Explorer, and authenticated career APIs.

## Completed: Phase 4 — Embeddings + FAISS Semantic Retrieval

- [x] Add reusable text normalization and logical section chunking with configurable 900-character chunks and 120-character overlap.
- [x] Add configurable `sentence-transformers/all-MiniLM-L6-v2` embedding service with 384-dimensional normalized vectors.
- [x] Add persistent FAISS `IndexFlatIP` store with cosine-style normalized inner-product search, metadata mapping, and manifest.
- [x] Build the actual index from 8 career documents: 144 chunks and 144 vectors.
- [x] Add safe index loading and clear missing/corrupt-index configuration errors.
- [x] Add protected `POST /api/search/careers` evidence-only retrieval endpoint with bounded query and `top_k` inputs.
- [x] Add authenticated Semantic Search development surface; explicitly labeled as not recommendations and not answer generation.
- [x] Add 10-query manually labeled evaluation dataset and machine-readable actual results.
- [x] Add Phase 4 Python and Node test coverage for chunking, model dimensions, persistence, metadata alignment, retrieval, input validation, and existing functionality.
- [x] Document the academic pipeline and Phase 5 RAG handoff boundary.

## Phase 4 verification

- [x] `pnpm check`: pass.
- [x] `pnpm test`: 10 tests pass across Phase 1–4 suites.
- [x] `backend/pytest -q`: 10 tests pass, including real sentence-transformers and FAISS retrieval.
- [x] `pnpm build:index`: pass; persisted FAISS artifacts created.
- [x] `pnpm evaluate:retrieval`: pass; Precision@1/3/5 = 0.8000/0.5000/0.3600 and Recall@1/3/5 = 0.4333/0.8167/0.9667.
- [x] Retrieval latency recorded: 3685.070 ms cold model load, 11.870 ms warm mean, 12.377 ms warm p95.
- [x] Protected live API smoke test returned ranked evidence with scores and metadata.
- [x] Browser login, authenticated navigation, and Semantic Search results verified.
- [x] `pnpm build`: pass.
- [x] Temporary Phase 4 smoke account removed after verification.

## Intentional future boundaries

- [x] No LLM generation or RAG answer construction in Phase 4.
- [x] No career recommendations, fit scores, skill-gap recommendations, or learning-roadmap generation in Phase 4.
- [x] Phase 5 may consume the evidence returned by `/api/search/careers` for grounded generation.
- [x] Evaluation metrics are directional because the labeled dataset is small; they are not production accuracy claims.

## Completed: Phase 5 — Grounded RAG + Generative Assistant

- [x] Add provider abstraction with server-side Gemini-compatible Flash integration through the managed LLM gateway.
- [x] Add versioned evidence-only prompt v1 with injection resistance, refusal boundaries, and insufficient-context behavior.
- [x] Reuse Phase 4 FAISS retrieval through an injectable RAG service boundary; no second vector store or embedding pipeline.
- [x] Add protected `POST /api/rag/chat` with validation, bounded Top-K, safe errors, server-derived citations, model, latency, and prompt version.
- [x] Add authenticated `/assistant` UI with starter questions, loading/error states, Markdown answers, evidence cards, scores, model, latency, and disclaimers.
- [x] Add 25-question evaluation dataset: 20 answerable and 5 out-of-scope/guardrail questions.
- [x] Add reproducible `pnpm evaluate:rag` evaluator and machine-readable `evaluation/rag_results.json`.
- [x] Add unit tests for grounding, citations, prompt injection boundaries, no-evidence behavior, and input validation.
- [x] Document provider configuration, prompt boundaries, API contract, evaluation methodology, metrics, and Phase 6 boundary.

## Phase 5 verification

- [x] `pnpm check`: pass.
- [x] `pnpm test`: 6 test files and 15 tests pass.
- [x] Real 25-question Gemini-backed evaluation: 100% response success, 80% conservative groundedness, 100% insufficient-context handling for 5/5 out-of-scope questions.
- [x] Evaluation latency: 29,718 ms mean and 32,228 ms p95; model `gemini-3-flash-preview`.
- [x] Live authenticated API smoke: grounded answer returned 5 evidence sources; salary question explicitly refused; prompt injection refused without inventing a career.
- [x] Browser smoke: authenticated Assistant rendered answer, evidence cards, source career/category/section, similarity scores, model, and latency.
- [x] Final `pnpm build`: pass.
- [x] Temporary Phase 5 smoke account removed after verification.
- [x] Dashboard roadmap copy corrected so CareerTwin AI Assistant is labeled **Available now / Phase 5**, not a future Phase 6 feature.

## Completed: Phase 6 — Personalized Career Intelligence

- [x] Reuse existing profile skills, `studentSkills` provenance, taxonomy aliases, and eight career records without new duplicate data models.
- [x] Implement deterministic normalization, duplicate suppression, unknown-skill filtering, and canonical matching.
- [x] Implement transparent unweighted score formula and configurable match categories.
- [x] Return matched, partially matched, missing, required, counts, descriptions, related careers, factual explanations, and evidence IDs.
- [x] Add versioned Gemini explanation prompt v1; provider failure returns deterministic fallback without changing scores.
- [x] Add protected `/api/career-intelligence/matches` and `/api/career-intelligence/matches/{career_id}` endpoints scoped to the authenticated student.
- [x] Add dashboard top matches, full Career Intelligence list, and career detail view with matched/missing requirements and evidence.
- [x] Add 20-profile evaluation dataset and `pnpm evaluate:career-matching` quantitative evaluator.
- [x] Document Phase 6 architecture, formula, normalization, thresholds, security, Gemini role, evaluation, limitations, and Phase 7 boundary.

## Phase 6 verification

- [x] Phase 6 tests: 12 tests pass; full Vitest suite: 27 tests pass with a 60-second worker timeout for the real Python resume integration test.
- [x] `pnpm check`: pass.
- [x] `pnpm evaluate:career-matching`: score accuracy 100%, normalization set accuracy 100%, matched precision 100%, missing correctness 100%, deterministic behavior 100% across 20 profiles.
- [x] `pnpm build`: pass.
- [x] Live zero-skill profile returned 0% matches.
- [x] Live manual/resume-style skill update changed normalized skills to Machine Learning + Python and changed the ranked score from 0% to 28.6%.
- [x] Live career detail returned prompt version v1 with Gemini explanation generated and unchanged structured score.
- [x] Unauthenticated career intelligence request returned HTTP 401.
- [x] Browser verified dashboard navigation, eight ranked cards, formula/threshold disclosure, detail matched/missing skills, evidence IDs, and explanation metadata.
- [x] Temporary API and browser smoke accounts removed after verification.

## Phase 6 boundary

- [x] No skill-gap roadmap, learning schedule, priority roadmap, course recommendation, project recommendation, or time-to-learn prediction was implemented.
