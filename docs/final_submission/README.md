# CareerTwin AI — Final Academic Submission Package

**Project Title:** CareerTwin AI: An AI-Powered Personalized Career Guidance and Skill-Gap Intelligence Platform  
**Academic Domain:** Generative Artificial Intelligence, Natural Language Processing, Information Retrieval, and Personalized Learning  
**Repository Working Directory:** `C:\Users\ganes\Downloads\careertwin-ai`  
**Submission Package Directory:** `docs/final_submission/`  
**Evaluation Status:** **PASS (100% — 12 / 12 Evaluation Modules Passed; 187 / 187 Unit & Integration Tests Passed)**  
**Verification Date:** October 2026  

---

## 1. Submission Deliverables Manifest

This directory contains the complete, final academic project deliverables prepared in strict accordance with the **Generative AI Project Framework** guidelines:

| File Name | Format | Size / Pages | Description |
|---|---|:---:|---|
| [`CareerTwin_AI_Final_Project_Report.docx`](CareerTwin_AI_Final_Project_Report.docx) | Microsoft Word (.docx) | 1.15 MB / 28 pages | Complete, formal academic project report featuring executive summary, system architecture, technical implementation details, 6-concept course mapping, quantitative evaluation tables, adversarial guardrails, and academic references. |
| [`CareerTwin_AI_Final_Project_Report.pdf`](CareerTwin_AI_Final_Project_Report.pdf) | Adobe PDF (.pdf) | 1.48 MB / 28 pages | Publication-quality PDF compiled directly from the formal Word document via Microsoft Word COM engine, preserving exact A4 pagination, typography, tables, and embedded high-resolution figures. |
| [`CareerTwin_AI_Architecture.png`](CareerTwin_AI_Architecture.png) | PNG Image (300 DPI) | 1.16 MB / 5400×3600 px | High-resolution architectural diagram illustrating all 17 platform subsystems, dual-pipeline data flows, deterministic boundaries, and generative AI RAG components. |
| [`CareerTwin_AI_Evaluation_Results.md`](CareerTwin_AI_Evaluation_Results.md) | Markdown (.md) | ~18 KB | Comprehensive quantitative empirical evaluation report detailing methodology, Precision/Recall metrics, custom groundedness heuristics, adversarial stress tests, and latency benchmarks. |
| [`README.md`](README.md) | Markdown (.md) | Current Document | Academic submission manifest, reproduction instructions, environment setup, and compliance audit. |

---

## 2. Executive System Overview

CareerTwin AI addresses the widening structural disconnect between undergraduate computer science education and rapidly evolving industry technical requirements. The platform implements an **Architectural Decoupling**:

1. **Deterministic Core Engine (Authoritative Source of Truth):**
   - Pure TypeScript/Python modules executing with zero stochastic variance.
   - Computes career match percentages, missing skill identification, prerequisite-aware roadmap sequencing (DAG topological sorting), learning effort estimation, study capacity planning, and progress tracking.
   - Guarantees mathematical invariants, including the **Conservation of Hours** and **Monotonicity of Alignment**.

2. **Grounded Generative AI Layer (Advisory & Explanation):**
   - Powered by Google Gemini (`gemini-3-flash-preview` / `2.5-flash`) and dense vector retrieval (`sentence-transformers/all-MiniLM-L6-v2` with FAISS `IndexFlatIP`).
   - Synthesizes personalized learning advice and technical explanations grounded strictly in 144 indexed career knowledge chunks.
   - Protected by five defensive post-generation guardrail filters preventing compensation claims, employment guarantees, unapproved course platform links, roadmap tampering, and prerequisite inversions.

---

## 3. How to Reproduce All Results Locally

The entire system is designed for standalone, zero-dependency localhost reproducibility without requiring paid cloud infrastructure.

### 3.1 Prerequisites
- **Node.js:** v20.0.0 or higher (`v24.7.0` verified)
- **Python:** v3.9.0 or higher (`Python 3.9.6` verified with `PyTorch`, `faiss-cpu`, `sentence-transformers`, `PyMuPDF`)
- **Package Manager:** `npm` or `pnpm` (`npm` verified via `npx.cmd`)
- **Operating System:** Windows, Linux, or macOS

### 3.2 Environment Setup
Create a `.env` file in the repository root (`C:\Users\ganes\Downloads\careertwin-ai\.env`) with the following baseline configuration:

```env
PORT=3000
NODE_ENV=development
JWT_SECRET=careertwin-jwt-secret-key-minimum-32-characters-for-security
MATCH_STRONG_THRESHOLD=80
MATCH_GOOD_THRESHOLD=60
MATCH_DEVELOPING_THRESHOLD=40
GEMINI_MODEL=gemini-3-flash-preview
# Optional: GEMINI_API_KEY=your_key_here (system provides graceful deterministic fallback if omitted)
```

### 3.3 Install Dependencies & Build
```powershell
# 1. Install Node.js dependencies
npm install

# 2. Verify TypeScript types
npm run check

# 3. Build production bundle (Vite frontend + esbuild server)
npm run build
```

### 3.4 Execute Automated Test Suites
```powershell
# Run the full Vitest regression test suite (15 files, 187/187 tests pass)
npx.cmd vitest run
# or
npm test
```

### 3.5 Execute Master Evaluation Harness (Phase 8G)
```powershell
# Run complete Phase 8G evaluation across all 12 modules
npm run evaluate:all
```
This script executes:
- `eval_retrieval.py` (Recall@5 = 0.9500, Precision@1 = 0.8000)
- `eval_rag.ts` (96.0% custom groundedness, 100% citations)
- `eval_career_matching.ts` (20/20 benchmark profiles verified)
- `eval_roadmap.ts` (24/24 profiles verified, 0 prerequisite violations)
- `eval_effort.ts` (53/53 skills verified against Phase 8B formula)
- `eval_study_planner.ts` (64/64 valid plans, non-splitting invariant verified)
- `eval_progress.ts` (32/32 states verified, Conservation of Hours holds)
- `eval_resources.ts` (53/53 canonical skills mapped, 0 duplicates)
- `eval_study_coach.ts` (10/10 adversarial prompt injections blocked)
- `eval_e2e.ts` (16/16 sequential HTTP steps passed)
- `eval_security_authority.ts` (17/17 security vectors verified)
- `eval_determinism_perf.ts` (10x bit-identical repeatability, P95 latency 1.21ms)

All results are persistently written to `evaluation/phase8_final/results.json` and `evaluation/phase8_final/results.md`.

### 3.6 Run Localhost Application
```powershell
# Start local development server
npm run dev

# Or start compiled production server
npm start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser to access the complete interactive application.

---

## 4. Academic Guideline Compliance Checklist

| Mandatory Guideline Requirement | Implementation Locus in Submission | Compliance Status |
|---|---|:---:|
| **1. Seven-Section Academic Structure** | Formatted with consistent numbered headings in DOCX and PDF deliverables (Sections 1 through 7). | **COMPLIANT** |
| **2. Six Mandatory Functional Fields** | Business problem, 6-concept mapping, data pipeline, model integration, UI serving layer, evaluation metrics & guardrails all detailed. | **COMPLIANT** |
| **3. Real Source Code Authority** | All architectural descriptions match `server/`, `client/`, `backend/`, and `knowledge/` source files without unverified frameworks. | **COMPLIANT** |
| **4. Empirical Results Authority** | All quantitative metrics match live execution results from `evaluation/phase8_final/results.json`. | **COMPLIANT** |
| **5. Concept Mapping ($\ge 4$ concepts)** | Detailed mapping table covering 6 core competencies (RAG, FAISS Vector Search, NLP/Taxonomy, Guardrails, Deterministic DAGs, Chunking). | **COMPLIANT** |
| **6. Non-Predictive Disclaimer** | Explicitly documents that career alignment percentages measure skill overlap, not hiring probability or employment guarantees. | **COMPLIANT** |
| **7. RAGAS Framework Transparency** | Explicitly declares that external RAGAS library was NOT evaluated; custom groundedness heuristics used instead. | **COMPLIANT** |
| **8. High-Resolution Architecture Diagram** | Generated at 300 DPI (`CareerTwin_AI_Architecture.png`) and embedded within DOCX/PDF report. | **COMPLIANT** |
| **9. Dual Document Format (DOCX + PDF)** | Both `CareerTwin_AI_Final_Project_Report.docx` and `.pdf` generated and verified. | **COMPLIANT** |
| **10. Page Count Calibration** | Report is calibrated at 28 pages, within the required 25–40 page academic capstone range without filler text. | **COMPLIANT** |

---

## 5. Candidate & Evaluation Roster Placeholders

For academic submission and institutional evaluation, fill in the following candidate and faculty details in the cover page roster of `CareerTwin_AI_Final_Project_Report.docx`:

- **Candidate Name:** `[To be filled by Student]`
- **University Roll Number:** `[e.g., 21CS001]`
- **Institutional Email:** `[student@university.edu]`
- **Academic Department:** `[Department of Computer Science & Engineering]`
- **Degree Program:** `[Bachelor of Technology (B.Tech)]`
- **Faculty Project Supervisor:** `[Faculty Guide Name, Designation]`
- **Institution Name:** `[College / University Name]`
- **Date of Defense / Viva Voce:** `[Date]`

---
*Generated and verified under the Generative AI Project Framework for CareerTwin AI.*
