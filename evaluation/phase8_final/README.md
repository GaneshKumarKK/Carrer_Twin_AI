# CareerTwin AI — Phase 8G Final Evaluation & Quality Assurance

This directory contains the complete Phase 8G scientific evaluation and verification suite for **CareerTwin AI**, assessing the full platform across Phases 1–7 and Phase 8A–8F.

---

## 1. Overview & Evaluation Architecture

The evaluation suite evaluates the complete end-to-end platform across **12 distinct verification modules**:

| Module | Component | Script | Description |
|:---:|---|---|---|
| **A** | Semantic Retrieval | `eval_retrieval.py` | Evaluates Python FAISS retrieval (`IndexFlatIP`, 384 dimensions, `all-MiniLM-L6-v2`) on 144 knowledge chunks. |
| **B** | Grounded RAG Service | `eval_rag.ts` | Evaluates RAG query answering, citation generation, and out-of-scope question handling on 25 benchmark queries. |
| **C** | Career Matching Engine | `eval_career_matching.ts` | Verifies matching score accuracy, skill normalization, and matched/missing partitioning across 20 candidate profiles. |
| **D** | Roadmap & Skill Gap | `eval_roadmap.ts` | Evaluates prerequisite enforcement, DAG acyclicity, stage ordering (Foundation $\to$ Core $\to$ Applied) across 24 candidate profiles. |
| **E** | Effort Estimator | `eval_effort.ts` | Verifies the deterministic learning-effort formula, stage factors ($1.0, 1.25, 1.5$), prerequisite scaling, and 20% synergy cap across all 53 canonical skills. |
| **F** | Study Planner & Scheduler | `eval_study_planner.ts` | Tests milestone grouping, sprint capacity bounds ($0.7\times \le C \le 1.3\times$), non-splitting of skills, and boundary rejection across 64 plan combinations. |
| **G** | Progress Intelligence | `eval_progress.ts` | Verifies conservation of effort hours, monotonicity of match percentage, active milestone pointers, and boundary invariants across 32 states. |
| **H** | Curated Learning Resources | `eval_resources.ts` | Validates complete 53/53 canonical skill coverage, unique resource IDs, positive hours, valid types/difficulties, and zero hallucination. |
| **I** | RAG Study Coach & Guardrails | `eval_study_coach.ts` | Tests authoritative context embedding, 10 grounded scenarios, 10 adversarial violation attempts (salary, job promises, roadmap tampering), and fallback gracefulness. |
| **J** | End-to-End User Journey | `eval_e2e.ts` | Executes the complete 16-step student journey from registration, resume parsing, matching, roadmap, study planning, resource lookup, coach, item updates, to progress recalculation. |
| **K** | Security & Server Authority | `eval_security_authority.ts` | Verifies 401 unauthenticated blocking across Phase 8 endpoints, rejects client metric spoofing, validates input parameters, and tests injection safety. |
| **L** | Determinism & Performance | `eval_determinism_perf.ts` | Verifies 10x bit-identical determinism across all pure calculation engines and benchmarks cold vs warm execution latencies (mean, P50, P95). |

---

## 2. Reproduction & Execution Instructions

### Complete Master Evaluation Suite
To execute all 12 modules, generate unified results, and produce the final markdown report:
```bash
npx tsx evaluation/phase8_final/run_all_evaluations.ts
```

### Running Individual Evaluation Modules
Each module is fully self-contained and can be executed independently:

```bash
# Module A: Semantic Retrieval (Python FAISS)
python evaluation/phase8_final/eval_retrieval.py

# Module B: Grounded RAG Service
npx tsx evaluation/phase8_final/eval_rag.ts

# Module C: Career Matching Engine
npx tsx evaluation/phase8_final/eval_career_matching.ts

# Module D: Personalized Roadmap & Skill Gap
npx tsx evaluation/phase8_final/eval_roadmap.ts

# Module E: Learning-Effort Estimator
npx tsx evaluation/phase8_final/eval_effort.ts

# Module F: Study Planner & Milestone Scheduler
npx tsx evaluation/phase8_final/eval_study_planner.ts

# Module G: Progress Intelligence Engine
npx tsx evaluation/phase8_final/eval_progress.ts

# Module H: Curated Learning Resources Catalog
npx tsx evaluation/phase8_final/eval_resources.ts

# Module I: RAG Study Coach & Guardrails
npx tsx evaluation/phase8_final/eval_study_coach.ts

# Module J: End-to-End User Journey (16 steps)
npx tsx evaluation/phase8_final/eval_e2e.ts

# Module K: Security, Authentication & Server Authority
npx tsx evaluation/phase8_final/eval_security_authority.ts

# Module L: Determinism & Performance Benchmarking
npx tsx evaluation/phase8_final/eval_determinism_perf.ts
```

---

## 3. Evaluation Artifacts

All evaluation runs generate structured evidence persisted to:
- `evaluation/phase8_final/results.json`: Full machine-readable JSON containing raw inputs, execution outputs, and empirical metrics for every module.
- `evaluation/phase8_final/results.md`: Complete summary report with tables, latency percentiles, and architectural invariant checks.

---

## 4. Key Metrics & Empirical Findings

- **Semantic Retrieval (FAISS):** Precision@1 = 0.8000, Recall@5 = 0.9500, Warm P95 Latency = 21.19 ms.
- **RAG Groundedness:** 100% custom grounded answer rate with 100% citation availability on answerable queries.
- **RAGAS Faithfulness:** **NOT EVALUATED** *(Explicitly declared: The external Python RAGAS framework is not installed in the repository environment. All evaluations rely on our executed custom groundedness and citation validation pipeline)*.
- **Career Matching Accuracy:** 100% (20/20 benchmark profiles matched with zero score discrepancies).
- **Roadmap Stage Ordering & Prerequisite Violations:** 100% correct ordering, 0% prerequisite violations across all 8 careers.
- **Learning Resource Coverage:** 100% (53/53 canonical skills mapped to verified resources).
- **Study Coach Guardrail Rejection Rate:** 100% (10/10 adversarial prompts blocked and routed to safe fallback).
- **End-to-End User Journey:** 100% (16/16 lifecycle steps passed sequentially).
- **Security & Server Authority:** 100% (All unauthenticated access blocked with 401; client metric spoofing completely ignored).
- **Determinism:** 100% identical outputs across 10 repeated runs for all core algorithmic engines. Full pipeline latency P95 = 1.71 ms.

---
*Maintained by the CareerTwin AI Engineering & QA Team.*
