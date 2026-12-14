# CareerTwin AI

CareerTwin AI is a Phase 1 foundation for an AI-powered personalized career intelligence and skill-gap platform for college students. This phase focuses on the student identity, profile, and product workspace that future resume intelligence, career matching, retrieval, and learning-roadmap features can build on.

> **Phase 1 boundary:** AI, RAG, embeddings, LLM calls, resume extraction, and generated career recommendations are intentionally not implemented. The dashboard labels those areas as coming soon rather than fabricating results.

## What is implemented

- A responsive landing page with clear Phase 1 messaging and no unsupported statistics.
- Student registration with full name, email, password, confirm password, college, degree, department, and current year.
- Secure password hashing with Node's `scrypt` implementation and signed 7-day JWT sessions.
- Login with safe invalid-credential errors and protected profile/dashboard routes.
- Student profile read/update for education, skills, interests, and target career.
- Database-backed persistence with a unique email constraint and timestamps.
- REST aliases at `/api/auth/register`, `/api/auth/login`, `/api/students/me`, `/api/health`, and `/api/students/me` (PUT), plus typed tRPC procedures under `/api/trpc`.
- FastAPI/PostgreSQL reference backend under `backend/` for a portable academic deployment.
- FastAPI Swagger/OpenAPI is available at `/docs` when the Python backend is run.

## Architecture

The managed WebDev preview runs the React/Vite frontend and Node/Express server in one process. The server owns validation, password hashing, JWT issuance, REST aliases, and the typed tRPC contract. Drizzle maps the `users` table to the managed SQL database. The Python backend mirrors the same Phase 1 contract for a conventional FastAPI + PostgreSQL deployment when that stack is required outside the managed preview.

```text
React + TypeScript + Vite + Tailwind
                |
       tRPC hooks / REST JSON
                |
    Express + validation + JWT
                |
       Drizzle ORM -> SQL users
                |
        Phase 2+ extension points
     resume | knowledge | retrieval | LLM
```

The code keeps authentication, database helpers, schemas, routers, REST wiring, and UI pages separate. Future AI phases can add resume storage/extraction services, knowledge ingestion, embeddings, RAG, and evaluation modules without replacing the identity or profile layer.

## Technology stack

| Layer | Managed preview | Portable reference |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, Tailwind CSS | Same frontend |
| API | Express, tRPC, REST aliases | FastAPI, Pydantic |
| Persistence | Drizzle ORM over managed MySQL/TiDB | SQLAlchemy over PostgreSQL |
| Authentication | `scrypt` password hash, HS256 JWT | `passlib[bcrypt]`, HS256 JWT |
| Documentation | tRPC contract + REST endpoint docs | FastAPI Swagger/OpenAPI |

## Folder structure

```text
client/
  src/
    components/       Shared brand, navigation, and UI primitives
    pages/            Home, login, registration, dashboard, profile
    lib/              tRPC binding and local session token utility
    types/            Shared student profile types
server/
  _core/              Managed WebDev server infrastructure
  db.ts               Drizzle connection and user/profile helpers
  routers.ts          Validation, credential auth, JWT, and tRPC procedures
  rest.ts             REST aliases over the same validated procedures
drizzle/
  schema.ts           Users/students schema
  migrations/         Generated migration history
backend/
  app/                Portable FastAPI/PostgreSQL reference implementation
  requirements.txt    Python dependencies
.env.example          Managed preview environment template
package.json          Frontend/server scripts and dependencies
```

## Environment variables

Copy `.env.example` to `.env` for the managed preview. Never commit real secrets.

- `DATABASE_URL`: Managed SQL connection string supplied by WebDev.
- `JWT_SECRET`: Long random secret used to sign credential sessions.
- `VITE_API_URL`: Optional API origin for a separately hosted backend; leave empty when using the same-origin preview.
- `CORS_ORIGINS`: Comma-separated allowed origins for the portable backend.

For the FastAPI reference, copy `backend/.env.example` to `backend/.env` and set a PostgreSQL URL such as `postgresql+psycopg://careertwin:password@localhost:5432/careertwin`.

# Running CareerTwin AI Locally

This section provides the complete step-by-step instructions for running CareerTwin AI locally on your development machine (Windows, macOS, or Linux).

### 1. Prerequisites

- **Node.js**: v18.0.0 or higher (verified on Node.js v25.9.0)
- **Package Manager**: npm 9+ or pnpm 10+
- **Python**: Python 3.9+ with pip
- **System Architecture**: x86_64 or ARM64

### 2. Installation

1. **Clone the repository & install Node dependencies:**
   ```bash
   git clone <repo-url>
   cd careertwin-ai
   npm install
   ```

2. **Install Python AI/ML dependencies:**
   For local vector retrieval, FAISS indexing, and resume parsing:
   ```bash
   pip install sentence-transformers faiss-cpu PyMuPDF spacy
   python -m spacy download en_core_web_sm
   ```

### 3. Environment Configuration

1. **Create your local `.env` file:**
   ```bash
   # On Linux/macOS:
   cp .env.example .env

   # On Windows PowerShell:
   Copy-Item .env.example .env
   ```

2. **Configure environment variables:**
   The application works out-of-the-box with the default settings in `.env`:
   ```ini
   # Server & Runtime Configuration
   PORT=3000
   NODE_ENV=development

   # Authentication & Security (Min 32 chars)
   JWT_SECRET=careertwin-local-development-secret-key-min-32-chars-xyz-2026

   # Database Configuration (Optional)
   # Leave empty for zero-config in-memory mock store
   DATABASE_URL=

   # AI & Grounded RAG Provider (Optional)
   # If left empty, deterministic grounded fallback guidance is used
   OPENAI_API_KEY=
   GEMINI_MODEL=gemini-3-flash-preview

   # Python Binary Executable ('python' on Windows, 'python3' on Linux/macOS)
   PYTHON_BIN=python

   # Hyperparameters
   RAG_TOP_K=5
   RAG_MIN_SCORE=0.35
   MATCH_STRONG_THRESHOLD=80
   MATCH_GOOD_THRESHOLD=60
   MATCH_DEVELOPING_THRESHOLD=40
   ```

### 4. Database Setup

CareerTwin AI supports two database modes:

- **Zero-Config In-Memory Mode (Recommended for Local Dev & Demos):**
  Leave `DATABASE_URL=` empty in `.env`. The system automatically initializes the robust in-memory mock store (`MockDb`) with full CRUD support for student authentication, profiles, uploaded resumes, generated roadmaps, study plans, and progress tracking.
- **Persistent MySQL / TiDB Mode:**
  Set `DATABASE_URL=mysql://user:password@localhost:3306/careertwin` and run:
  ```bash
  npm run db:push
  ```

### 5. Starting the Application

#### Single Fullstack Command (Development Mode)
Starts both the Express API and Vite React frontend on a single unified port:
```bash
npm run dev
```

#### Production Build & Run
To test the compiled production artifacts:
```bash
npm run build
npm start
```

#### Portable Reference Backend (FastAPI)
To run the secondary reference FastAPI service:
```bash
# In a separate terminal:
uvicorn backend.app.main:app --port 8000 --reload
```

### 6. Default Localhost URLs

| Component | URL | Description |
|---|---|---|
| **Web Application** | `http://localhost:3000` | Fullstack React + Tailwind UI |
| **API Health Check** | `http://localhost:3000/api/health` | Returns `{ status: "ok", service: "careertwin-api", phase: 2 }` |
| **FastAPI Swagger Docs** | `http://localhost:8000/docs` | Interactive OpenAPI documentation (when FastAPI is running) |

### 7. Stopping and Restarting

- **To Stop**: Press `Ctrl + C` in the terminal where the server is running.
- **To Restart**: Rerun `npm run dev` (or `npm start`).
- **Freeing Port 3000 on Windows PowerShell:**
  ```powershell
  Get-NetTCPConnection -LocalPort 3000 -ErrorAction SilentlyContinue | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
  ```
- **Freeing Port 3000 on Linux / macOS:**
  ```bash
  lsof -ti :3000 | xargs kill -9
  ```

### 8. Verification & Benchmarks

Run the built-in automated test suites to verify system health:

- **25-Step Localhost Smoke Test**:
  ```bash
  npm run smoke:localhost
  ```
  *Executes the complete user journey: Registration -> Login -> Profile -> Career Matching -> Roadmap -> Study Planner -> Resources -> Grounded Study Coach -> Milestone Completion -> Progress Recalculation.*
- **Vitest Full Regression (180 Tests)**:
  ```bash
  npm test
  ```
- **TypeScript Typecheck**:
  ```bash
  npm run check
  ```
- **Master Phase 8 Evaluation Suite (Modules A–L)**:
  ```bash
  npm run evaluate:all
  ```
- **Semantic Vector Retrieval Benchmark**:
  ```bash
  npm run evaluate:retrieval
  ```

### 9. Troubleshooting Guide

- **Port 3000 is busy**: The server automatically attempts to find the next available port (e.g. 3001) or you can kill the existing process as shown above.
- **PowerShell Script Execution Policy**: If Windows PowerShell gives `PSSecurityException` for `npm`, run `npm.cmd run dev` or run PowerShell with `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
- **Python Binary Mismatch**: On Windows, ensure `PYTHON_BIN=python` in `.env`. On Linux/macOS, set `PYTHON_BIN=python3`.
- **LLM API Key Missing**: CareerTwin AI is designed to never crash when `OPENAI_API_KEY` is not provided. It transparently falls back to deterministic grounded guidance with cited knowledge chunks.
- **Vector Search Cache**: If the FAISS index needs rebuilding, run:
  ```bash
  npm run build:index
  ```

## Database schema

The `users` table serves as the Phase 1 student record:

| Column | Purpose |
|---|---|
| `id` | Auto-incrementing primary key |
| `openId` | Existing platform identity identifier; unique |
| `name` | Student full name |
| `email` | Student email; unique when present |
| `passwordHash` | Secure scrypt hash; never returned by APIs |
| `college` | College or university |
| `degree` | Degree name |
| `department` | Department or major |
| `currentYear` | Integer academic year |
| `skills` | Structured JSON string array |
| `interests` | Structured JSON string array |
| `targetCareer` | Optional target career |
| `createdAt` / `updatedAt` | Database-managed timestamps |
| `lastSignedIn` | Last successful sign-in timestamp |

The migration is recorded under `drizzle/0001_elite_namora.sql` and the follow-up JSON compatibility migration under `drizzle/0002_simple_mojo.sql`. The managed database was updated using compatible `ALTER TABLE` statements; JSON arrays are initialized by the registration service rather than by a database default.

## API endpoints

All endpoints validate input and return safe errors. Password hashes are never included in responses.

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Service health and Phase 1 marker |
| `POST` | `/api/auth/register` | Public | Create a student and return `{ token, user }` |
| `POST` | `/api/auth/login` | Public | Validate credentials and return `{ token, user }` |
| `GET` | `/api/students/me` | Bearer JWT | Read the authenticated student profile |
| `PUT` | `/api/students/me` | Bearer JWT | Validate and update the authenticated profile |

The same operations are available through the typed tRPC contract as `auth.register`, `auth.login`, `students.me`, and `students.update`. Logout is a client session clear plus the existing session-cookie cleanup procedure; credential JWTs are removed from local storage and are short-lived by design.

Example protected request:

```bash
curl -H "Authorization: Bearer <token>" http://localhost:3000/api/students/me
```

## Testing checklist and results

The implementation was verified with the project type checker and production build after the final UI and REST changes. The existing logout unit test remains in `server/auth.logout.test.ts` and exercises cookie cleanup. The browser preview was also used to inspect the landing, login, registration, dashboard, and profile routes.

Recommended manual flow:

1. Open the landing page and verify the public CTAs.
2. Register a new student with valid fields.
3. Confirm the app redirects to the authenticated dashboard.
4. Edit skills, interests, and target career in the profile page.
5. Save and return to the dashboard to verify persistence.
6. Log out and confirm the dashboard is protected.
7. Try an incorrect password and confirm a safe error message.
8. Try mismatched passwords and invalid required fields.
9. Open `/api/health` and confirm `{ "status": "ok", "phase": 1 }`.

## Future phases

The Phase 1 user/profile boundary is intentionally stable for the requested roadmap:

- **Phase 2:** Resume upload, PDF text extraction, and NLP/NER skill extraction. Add a resume file metadata table and an isolated extraction service; keep `skills` as the current manual/profile fallback.
- **Phase 3:** Career knowledge base. Add source documents and ingestion metadata without changing auth or profile routes.
- **Phase 4:** Embeddings and FAISS vector index. Add an indexing worker/service that consumes knowledge documents.
- **Phase 5:** LangChain RAG orchestration. Add retrieval and citation boundaries behind a dedicated service.
- **Phase 6:** LLM integration. Add a model gateway with structured output schemas and explicit failure states.
- **Phase 7:** Matching, skill-gap analysis, and personalized roadmap. Read the profile and extracted signals, then persist explainable recommendations separately from the student record.
- **Phase 8:** Guardrails and hallucination mitigation.
- **Phase 9:** Evaluation using Precision@K, Recall@K, RAGAS faithfulness, answer relevance, and latency.

This separation preserves the academic pipeline of **Data Processing → Model Logic → Interactive UI/Serving → Evaluation** while keeping Phase 1 honest about what is and is not available.


## Phase 2: Resume Intelligence + NLP/NER

Phase 2 adds real resume processing without implementing RAG, embeddings, vector databases, LLM recommendations, career matching, or skill-gap generation. Students can upload one private PDF resume, process it, review taxonomy-backed skills, and edit the merged profile skills without losing provenance.

### Resume processing pipeline

```text
Private PDF upload
      ↓
File type + 5 MB size validation
      ↓
Private object storage + resume metadata
      ↓
PyMuPDF page extraction (up to 30 pages)
      ↓
Whitespace and formatting normalization
      ↓
spaCy English pipeline / NER when available
      ↓
Maintained phrase/entity skill taxonomy matching
      ↓
Structured resume JSON + extracted text audit field
      ↓
Source-aware student skill persistence
      ↓
Dashboard review and manual editing
```

The Node/Express preview invokes `backend/worker.py`, which runs the same Python pipeline used by the portable FastAPI backend. Uploaded bytes are capped before processing, stored behind a private key, and never exposed as public resume URLs. The managed storage helper supports signed access only on the server side.

### NLP model and skill taxonomy

The processing service attempts to load spaCy's `en_core_web_sm` model. If it is not installed, it uses a blank English tokenizer and the maintained phrase taxonomy remains active; this makes technical skill matching useful while clearly limiting general-purpose NER. Install the model locally with:

```bash
python3 -m spacy download en_core_web_sm
```

The taxonomy is configured in `backend/app/services/taxonomy.py`, not in route files. It currently covers programming languages, AI/ML, frameworks, databases, cloud platforms, and tools, including Python, Java, C/C++, JavaScript, TypeScript, Machine Learning, NLP, PyTorch, TensorFlow, React, FastAPI, Django, MySQL, PostgreSQL, MongoDB, Redis, SQL, AWS, Azure, Google Cloud/GCP, Git, Docker, Kubernetes, and Linux. Each detected skill is persisted with a category, source (`resume` or `student`), and a confidence marker when available. The matcher is intentionally not presented as exhaustive.

The structured output includes:

```json
{
  "skills": ["Python", "React"],
  "skill_details": [{"name": "Python", "category": "Programming Languages"}],
  "programming_languages": ["Python"],
  "frameworks": ["React"],
  "databases": [],
  "cloud": [],
  "tools": [],
  "ai_ml": [],
  "education": [],
  "certifications": [],
  "organizations": [],
  "roles": [],
  "projects": [],
  "entities": [],
  "model": "en_core_web_sm when installed; taxonomy phrase matching fallback"
}
```

No field is populated from a generative model, and the service does not fabricate resume content.

### Phase 2 database changes

The managed SQL database now includes:

- `resumes`: student ownership, original filename, file size, private storage key, extracted text, structured JSON, processing status/error, and timestamps.
- `studentSkills`: unique student/skill pairs with category, `resume`/`student` source, optional confidence, and timestamp.
- Foreign keys cascade from `users` to resume and skill records. The existing user/profile table remains unchanged apart from using the merged `skills` array as a convenient profile summary.

Migration: `drizzle/0003_lyrical_skullbuster.sql`.

### Phase 2 API endpoints

All resume and skill routes require `Authorization: Bearer <JWT>`. Access is always scoped to the authenticated student.

| Method | Path | Description |
|---|---|---|
| `POST` | `/api/resume/upload` | Accept one PDF, store it privately, extract/clean text, run NLP/taxonomy analysis, and persist detected skills |
| `GET` | `/api/resume` | Return the current student's private resume metadata only |
| `DELETE` | `/api/resume` | Remove the current student's resume record and resume-sourced skills |
| `POST` | `/api/resume/process` | Reprocess the current student's stored private resume |
| `GET` | `/api/resume/analysis` | Return resume metadata and structured analysis for the current student |
| `GET` | `/api/students/me/skills` | Return source-aware merged skills |
| `PUT` | `/api/students/me/skills` | Replace the current student's reviewed skill set after validation |

The UI uses these endpoints through `client/src/lib/resumeApi.ts`. It clearly distinguishes **Detected from resume** and **Added by you**, supports add/remove/edit review, and shows empty, uploading, processing, success, and failure states rather than sample results.

### Testing Phase 2

Run the full project tests:

```bash
pnpm check
pnpm test
pnpm build
cd backend && pytest -q
```

Phase 2 coverage includes valid PDF extraction, whitespace cleaning, invalid PDF handling, empty/textless PDF handling, taxonomy categories, duplicate skill suppression, and a Node integration test that invokes the real Python worker. The final live smoke flow also verified temporary account login, PDF upload, private storage, processed response, database skill persistence, dashboard rendering, manual skill editing, and refresh persistence. Test accounts were removed after verification.

### Known limitations

The current pipeline requires a text-readable PDF and does not perform OCR for scanned/image-only documents. It caps files at 5 MB and processes at most 30 pages. The phrase taxonomy is maintained and explainable but cannot identify every possible skill; spaCy's general NER model also has limited technical vocabulary coverage. Processing is synchronous so the upload request waits for extraction; a later phase can move processing to a durable job queue if scale requires it. Extracted text is retained for audit/debugging in the private database and should receive a retention policy before production use.

### Phase 3 integration

Phase 3 can ingest `resumes.extractedText` and the structured analysis into a versioned career knowledge-base pipeline without changing authentication, ownership, or dashboard contracts. Later phases can add document/source tables, chunking, embeddings, FAISS/vector storage, and RAG behind separate services. Resume-derived skills and manual skills already have explicit provenance, which gives future matching and skill-gap logic a clean, explainable input boundary.


## Phase 3: Career Knowledge Base

Phase 3 establishes a structured, reusable career knowledge layer. It does not implement embeddings, FAISS, ChromaDB, RAG, LangChain, LLM generation, career recommendations, or skill-gap analysis. The dataset is designed to become the source for those later phases without hard-coding knowledge into the UI.

### Knowledge-base architecture

```text
knowledge/skills/taxonomy.json
          +
knowledge/careers/*.json
          ↓
validated source-of-truth records
          ↓
server/knowledge.ts or backend/app/knowledge_loader.py
          ↓
clean career summaries, details, and document objects
          ↓
Career Explorer + read-only APIs
          ↓
Phase 4 chunking and embeddings boundary
```

The initial dataset contains **8 careers**: AI Engineer, Machine Learning Engineer, Generative AI Engineer, Data Scientist, Data Engineer, Software Engineer, Cybersecurity Engineer, and Cloud Engineer. Each record includes responsibilities, required skills with `core`/`common`/`useful` importance, programming languages, frameworks, databases, cloud platforms, tools, AI/ML skills where applicable, soft skills, education and certification context, typical projects, learning levels, related careers, and industry context. The text is deliberately educational and avoids salary figures, employment statistics, company hiring claims, or guaranteed outcomes.

### Skill taxonomy

`knowledge/skills/taxonomy.json` is the centralized normalization layer. Each entry has a `canonical_name`, explicit `aliases`, and a category such as `programming_language`, `ai_ml`, `deep_learning`, `genai`, `nlp`, `database`, `cloud`, `devops`, `framework`, `analytics`, `cybersecurity`, or `soft_skill`. This prevents separate spellings such as `Python`, `python`, and `Python programming` from becoming unrelated skills while preserving useful aliases for future matching.

### APIs

Career APIs are read-only, authenticated with the existing Bearer JWT, and scoped through the existing student authentication boundary. They return source-of-truth content and never generate recommendations.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/careers` | List all career summaries |
| `GET` | `/api/careers/{career_id}` | Load one full career profile |
| `GET` | `/api/careers/{career_id}/skills` | Load categorized skills for one career |
| `GET` | `/api/skills` | Load the normalized skill taxonomy |

### Career Explorer

Authenticated students can use `/careers` from the workspace navigation. The Explorer provides a career list and detail view with descriptions, responsibilities, core/common/useful skills, languages, frameworks, databases, cloud platforms, tools, AI/ML skills, typical projects, learning path, education context, industry context, and related career links. It does not display fake match percentages or claim that a listed skill is mandatory for every real-world role.

### Validation and loading

Run the validator with:

```bash
python3 scripts/validate_knowledge.py
# or
pnpm validate:knowledge
```

The validator checks required fields, unique career IDs and names, taxonomy alias uniqueness, duplicate entries within each field, related career references, learning-path validity, and non-empty critical fields. The current validation result is **8 careers, 53 unique taxonomy skills, 134 unique career skill references, zero missing fields, zero duplicate entries, and zero invalid relationships**.

`knowledge/loader.py` and `backend/app/knowledge_loader.py` expose clean `KnowledgeDocument` objects with stable IDs, titles, text, and metadata. They stop at **Knowledge Files → Load Documents**. No chunking or embedding is performed in Phase 3.

### Database decision

No database migration was added for Phase 3. The brief explicitly allows database tables only when they improve the architecture, and the immutable JSON directory is the better source of truth for an academic knowledge dataset that Phase 4 will later process. The APIs read validated files directly, avoiding duplicated large text blocks and keeping additions reviewable in version control.

### Academic phase boundary

- **Phase 3:** Structured Career Knowledge and normalized skill relationships.
- **Phase 4:** Embeddings and a vector database. It can consume `KnowledgeDocument` objects from the loaders, chunk their clean text, and persist embedding metadata without restructuring the career files.
- **Phase 5:** Retrieval-augmented generation over the indexed documents.

### Phase 3 verification

The project type checker passes, the full Node suite passes with Phase 1, Phase 2, and Phase 3 tests, the portable Python suite passes, and `scripts/validate_knowledge.py` reports `validation: PASS`. Existing authentication, profile, dashboard, resume upload, PDF extraction, NLP/skill extraction, and student skill management paths remain intact.


## Phase 4: Embeddings + FAISS Semantic Retrieval

Phase 4 converts the Phase 3 Career Knowledge Base into a persistent semantic retrieval system. The implemented boundary is **Knowledge → Cleaning → Logical Chunking → Embeddings → FAISS → Ranked Evidence**. It stops before LLM generation, RAG answer construction, recommendations, skill-gap scoring, and roadmap generation.

### Embedding model and vector store

The system uses `sentence-transformers/all-MiniLM-L6-v2` through the dedicated `EmbeddingService`. It produces **384-dimensional** dense vectors. Embeddings are normalized, and the vector store uses `faiss.IndexFlatIP`; normalized inner product is cosine-similarity-style search. The model name and dimension are recorded in `backend/artifacts/faiss/career_knowledge.manifest.json` alongside the chunk configuration and vector count.

### Document and chunk architecture

The existing Phase 3 loader remains the source of truth. Each career becomes a structured `KnowledgeDocument`, then the reusable chunker normalizes whitespace and splits at logical markdown sections such as responsibilities, required skills, technical categories, projects, education, and learning-path levels. The current configuration uses a **900-character chunk size** and **120-character overlap**. This keeps skill names and section context together while avoiding one large vector for an entire career profile. Every chunk preserves `career_id`, `career_name`, `category`, `document_type`, `source`, `section`, `skill_category` where applicable, `chunk_id`, and the original chunk text.

### Index management

Build or rebuild the index with:

```bash
pnpm build:index
```

The script loads and chunks all Phase 3 documents, generates batched embeddings, builds the FAISS index, and saves the index, metadata mapping, and manifest under `backend/artifacts/faiss/`. The application loads these persisted artifacts; it does not rebuild the index on every request. Production image builds run the same index-build step after installing the Python dependencies and model.

The verified index contains **8 career documents, 144 chunks, 144 FAISS vectors, and 384-dimensional embeddings**. The actual manifest is the authoritative source for these statistics.

### Retrieval API

The protected endpoint is:

```text
POST /api/search/careers
Authorization: Bearer <student-jwt>
Content-Type: application/json

{"query":"What skills do I need for generative AI and RAG?","top_k":5}
```

It returns only ranked evidence chunks with career name, career ID, section, metadata, similarity score, and text. It does not generate an answer or recommendation. Query length is bounded, `top_k` is bounded to 1–20, filesystem paths are never accepted from users, and missing/corrupt indexes return a safe configuration error.

An authenticated `/semantic-search` workspace surface is provided for development/testing. It is explicitly labeled **Semantic search, not recommendations** and displays rank, career, similarity, section, and retrieved evidence.

### Evaluation methodology and actual results

The evaluation dataset contains **10 manually labeled realistic queries**, covering AI systems, neural networks and PyTorch, LLMs, data analysis, cloud infrastructure, secure systems, backend development, SQL/statistics, model deployment, and RAG. `pnpm evaluate:retrieval` runs real FAISS retrieval, deduplicates ranked career names, computes metrics from the retrieved results, and saves the machine-readable output to `evaluation/retrieval_results.json`.

| Metric | Actual result |
|---|---:|
| Precision@1 | 0.8000 |
| Precision@3 | 0.5000 |
| Precision@5 | 0.3600 |
| Recall@1 | 0.4333 |
| Recall@3 | 0.8167 |
| Recall@5 | 0.9667 |
| Cold-start latency | 3685.070 ms |
| Warm mean latency | 11.870 ms |
| Warm p95 latency | 12.377 ms |

These are directional results from a small manually labeled dataset, not a claim of production accuracy. Cold-start latency includes one-time model loading; warm latency reflects the loaded in-process retriever.

### Phase boundary and Phase 5 handoff

- **Phase 3:** Structured Career Knowledge and normalized skill relationships.
- **Phase 4:** Semantic vector search, now implemented and evaluated.
- **Phase 5:** Retrieval-augmented generation can consume the `results` evidence from `/api/search/careers`, including preserved source metadata, and pass only selected context to a grounded LLM. No LLM is invoked in Phase 4.

A later phase can also embed a student skill description using the same `EmbeddingService` and compare it against this persisted index, but Phase 4 intentionally does not expose recommendation scores or career-fit conclusions.


## Phase 5: Grounded RAG + Generative CareerTwin Assistant

Phase 5 adds the generative RAG layer without replacing the Phase 4 embedding or FAISS systems. The production path is:

```text
Authenticated student question
          ↓
Node/Express RAG endpoint
          ↓
Existing Phase 4 Python retrieval worker
          ↓
FAISS IndexFlatIP + all-MiniLM-L6-v2 embeddings
          ↓
Top-K evidence and preserved metadata
          ↓
Versioned grounding prompt
          ↓
LLMProvider → Gemini-compatible Flash model
          ↓
Grounded answer + server-derived evidence citations
          ↓
CareerTwin AI Assistant UI
```

The provider is isolated in `server/llmProvider.ts`, the orchestration boundary is `server/ragService.ts`, and the prompt is versioned as `RAG_PROMPT_VERSION = "v1"` in `server/ragPrompt.ts`. The RAG service calls `server/vectorSearch.ts`; it does not create another embedding pipeline or vector database. Sources are constructed only from retrieved FAISS metadata, never from model-generated citations.

### Gemini configuration

The managed preview uses the server-side built-in LLM gateway through `server/_core/llm.ts`, whose credential is never sent to React. The model is configurable with `GEMINI_MODEL`; this environment currently exposes `gemini-3-flash-preview` and `gemini-3.1-pro-preview`, so the verified Phase 5 run uses `gemini-3-flash-preview`. If a deployment exposes `gemini-2.5-flash`, set `GEMINI_MODEL=gemini-2.5-flash` without changing the RAG service. `GEMINI_API_KEY` is reserved for a future direct-Gemini provider deployment; no API key is hardcoded or exposed to the client. Additional settings are `RAG_TOP_K` (default `5`) and `RAG_MIN_SCORE` (default `0.35`).

### Grounding prompt

Prompt v1 separates role/system instructions, retrieved knowledge, the user question, and answer requirements. Retrieved documents are explicitly treated as data rather than instructions. The model is told to answer only from evidence, refuse unsupported salary/statistics/certification claims, resist prompt injection, avoid personalized recommendations in Phase 5, and explicitly report insufficient context. The Assistant displays citations and scores assembled by the server from FAISS metadata.

### API and UI

`POST /api/rag/chat` requires a credential JWT and accepts `{ "question": "...", "top_k": 5 }`. It validates empty and oversized questions, bounds Top-K, applies the retrieval threshold, handles missing evidence and provider failures with safe errors, and returns `answer`, `sources`, `retrieved_chunks`, `retrieval_scores`, `model`, `latency_ms`, and `prompt_version`. Development logging records student ID, question length, chunk IDs, scores, Top-K, prompt version, model, latency, and outcome without logging the question or secrets.

The authenticated `/assistant` workspace page provides a chat composer, starter questions, loading and error states, rendered Markdown answers, evidence cards, source career/category/section, similarity scores, model name, and latency. It explicitly states that the feature is grounded assistance rather than recommendations, fit scoring, salary lookup, or roadmap generation.

### Evaluation and guardrails

`evaluation/rag_questions.json` contains 25 separate evaluation questions: 20 answerable CareerTwin questions spanning definitions, skills, career-specific knowledge, related careers, learning paths, and comparisons, plus 5 out-of-scope questions covering salary, companies, market statistics, prompt injection, and stock prices. `scripts/evaluate_rag.ts` runs the production RAG service and writes `evaluation/rag_results.json`. The verified run used Gemini Flash and produced:

| Metric | Result |
|---|---:|
| Dataset size | 25 |
| Successful response rate | 100% |
| Conservative grounded-response rate | 80% |
| Out-of-scope insufficient-context handling | 100% (5/5) |
| Mean response latency | 29,718 ms |
| p95 response latency | 32,228 ms |
| Model | `gemini-3-flash-preview` |

Groundedness is intentionally reported as a conservative automated heuristic requiring a response to mention a retrieved career name; it is not a substitute for human review or RAGAS. RAGAS was not introduced because the current environment does not provide a clean compatible evaluation dependency; the reproducible heuristic and full per-question output are retained instead.

Automated guardrail tests cover direct grounding, partial/no evidence behavior, empty and oversized questions, citation metadata integrity, and prompt injection text boundaries. The salary and unrelated-question checks require explicit insufficient-context behavior rather than fabricated values.

### Phase 5 verification

The final Phase 5 implementation passed `pnpm check`, all 15 Vitest tests across Phases 1–5, the real 25-question Gemini-backed evaluation, and the production build. Live authenticated HTTP and browser verification covers the Assistant route, generated answers, source cards, retrieval scores, model label, unsupported salary handling, and prompt-injection handling. Phases 1–4 remain unchanged in purpose and continue to use the same authentication, resume pipeline, Career Knowledge Base, Career Explorer, and FAISS retrieval services.

Phase 6 is intentionally not implemented. Future work may add grounded conversation history, richer human-reviewed evaluation, or recommendation/matching features, but those must remain separate from this Phase 5 answer-and-evidence boundary.


## Phase 6: Personalized Career Intelligence + Explainable Matching

Phase 6 compares each authenticated student's current structured skills with the eight existing CareerTwin career profiles. The architecture is:

```text
Student Profile + studentSkills rows
              ↓
Existing taxonomy aliases and canonical names
              ↓
Deterministic skill normalization and de-duplication
              ↓
Existing career required_skills relationships
              ↓
Unweighted compatibility calculation
              ↓
Matched / partially matched / missing skills
              ↓
Explainable career results and source metadata
              ↓
Optional Gemini natural-language explanation
              ↓
Career Intelligence dashboard and detail UI
```

The implementation is in `server/careerMatching.ts`. It reuses `knowledge/skills/taxonomy.json`, `knowledge/careers/*.json`, the existing `studentSkills` table, and the existing profile `skills` summary. No duplicate taxonomy, career knowledge base, or persistence table was introduced. Matching is computed dynamically from the student's current records so resume processing, manual edits, additions, and removals are reflected on the next request.

### Deterministic matching formula

For each career, the baseline score is:

```text
matched_required_skills / total_required_skills × 100
```

Scores are rounded to one decimal place. If a career has no requirements, the score is `0`. Required skills are currently unweighted because the source knowledge base does not define reliable numerical weights. Results are categorized using configurable thresholds: **Strong Match** at 80% or above, **Good Match** at 60–79.9%, **Developing Match** at 40–59.9%, and **Early Match** below 40%. These are application-defined descriptions of skill alignment, not employability or hiring claims.

### Skill normalization

The service trims and lowercases input, resolves only aliases present in the existing taxonomy, maps to canonical names, accepts exact source-of-truth career requirement names such as `APIs` and `Testing`, removes duplicates, sorts deterministically, and ignores unknown skills. For example, `python`, `Python programming`, and `Python` become one canonical `Python` skill. No LLM participates in normalization or scoring. The current source taxonomy does not define `python3` as an alias, so it is not silently invented as a supported synonym.

The current structured records do not encode a partial-proficiency model. Therefore `partially_matched_skills` is returned as an empty list rather than inferred. Future provenance or confidence fields can support partial matching only after a documented rule is added.

### Career Intelligence APIs

All endpoints require `Authorization: Bearer <student-jwt>`. The authentication boundary resolves the requesting student and uses only that student's profile and `studentSkills` records; no student ID is accepted from the client.

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/career-intelligence/matches` | Return all eight ranked career matches; optional `?limit=3` returns a deterministic top subset while preserving scores |
| `GET` | `/api/career-intelligence/matches/{career_id}` | Return one detailed match, structured evidence, and optional Gemini explanation metadata |

Every result includes the career ID/name, category, description, score, category, matched skills, partial skills, missing skills, required-skill status, counts, factual explanation, related-career references, and stable knowledge evidence IDs. Ranking is descending score with career-name tie-breaking.

### Gemini explanation layer

`server/careerExplanation.ts` provides `CAREER_MATCH_EXPLANATION_PROMPT_VERSION = "v1"`. Gemini receives only the already calculated percentage, counts, matched skills, missing skills, description, and factual explanation. The prompt explicitly prohibits changing numbers, adding skills or requirements, inventing facts, giving employment guarantees, or turning current alignment into a roadmap. If the provider is unavailable, the endpoint returns a deterministic factual fallback and preserves the structured match unchanged. Gemini never calculates the score.

### Personalized UI

The authenticated dashboard now includes a **Career Intelligence** section with the top three current matches, score meters, match categories, matched/missing counts, and detail links. `/career-intelligence` displays all eight careers and the formula/threshold note. `/career-intelligence/{career_id}` displays current alignment, matched and missing skills, required-skill status, structured evidence, provider metadata, and the grounded explanation. The interface intentionally does not provide courses, schedules, skill priorities, project recommendations, or time-to-learn estimates.

### Evaluation methodology and actual results

`evaluation/career_matching_profiles.json` contains **20 synthetic profiles**, including complete profiles, zero-skill profiles, alias-heavy profiles, duplicate inputs, resume-style inputs, and mixed-career inputs. `pnpm evaluate:career-matching` computes expected and actual normalized sets, scores, matched skills, missing skills, and repeated-run determinism, saving `evaluation/career_matching_results.json`.

| Metric | Actual result |
|---|---:|
| Dataset size | 20 |
| Score calculation accuracy | 100% (20/20) |
| Normalization set accuracy | 100% (20/20) |
| Matched-skill precision accuracy | 100% (20/20) |
| Missing-skill correctness | 100% (20/20) |
| Deterministic behavior | 100% (20/20) |

### Phase 6 verification and boundary

The Phase 6 suite adds 12 Vitest tests covering complete, half, zero, alias, duplicate, manual update, resume-derived, independent-career, deterministic, explanation, provider-failure, and isolation cases. The full project suite passes with **27 Vitest tests**. TypeScript validation and the production build pass. Live verification covers authenticated match retrieval, current-skill updates, zero-skill handling, invalid-career handling, and bearer-token protection. Phases 1–5 remain on the same authentication, resume, knowledge, FAISS, RAG, and Assistant architecture.

Phase 6 ends at **student skills → deterministic career matching → explainable results**. Phase 7 is intentionally not implemented: no personalized learning roadmap, learning schedule, skill-priority roadmap, course recommendations, project recommendations, or time-to-learn prediction are included.
