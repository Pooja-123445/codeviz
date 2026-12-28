# CodeViz — Every Line. A Living Story.

CodeViz is an AI-powered animated programming classroom designed to help beginners understand Java through **real code execution**, **deterministic execution tracing**, **interactive SVG visualizations**, **one expressive cartoon teacher (Prof. Viz)**, **contextual line-level doubt solving**, and **English + conversational Tamil explanations**.

---

## Architecture

```
Student Browser
      │
      ▼
React + Vite Frontend (port 5173)
  • Landing, Auth, Dashboard, Code Studio (Monaco), Processing, Report, Animated Classroom
      │
      ├──► Java Spring Boot Backend (port 8080)  [Full Maven project included]
      │       • Spring Security (BCrypt + JWT / HttpOnly cookie)
      │       • Spring Data JPA (MySQL 8 prod / H2 dev)
      │       • Orchestrates isolated execution & AI teacher services
      │
      ├──► Execution Service (port 8002)  [FastAPI + Docker JDK Worker]
      │       • Real Java syntax checking, runtime checks, test cases & deterministic tracing
      │       • Modes: LOCAL_JDK (if javac/java installed) or JAVA_SUBSET_INTERPRETER
      │
      └──► AI Teacher Service (port 8001) [FastAPI + Configurable LLM]
              • Bilingual EN/TA narration & contextual doubt solving
              • Modes: LLM_GEMINI / LLM_OPENAI (with API key) or TRACE_RULE_ENGINE (offline)
```

> **Core integrity principle:** The execution engine is the single source of truth for variable values, array states, condition outcomes, and output. The AI teacher never invents execution values.

---

## Honest Environment & Feature Status

| Module | Status | Verified Locally? | Notes |
| --- | --- | --- | --- |
| **Execution Service (`:8002`)** | Implemented | ✅ `8/8 pytest passed` | Real deterministic Java subset parser, syntax checker, runtime error detector, test-case evaluator, Stack/Queue/Array tracer. Includes `Dockerfile` + `CodeVizTracer.java` for JDK/Docker mode. |
| **AI Teacher Service (`:8001`)** | Implemented | ✅ `4/4 pytest passed` | Real bilingual (English & conversational Tamil) step narration + contextual doubt endpoint. Supports Gemini/OpenAI via env vars; falls back honestly to `TRACE_RULE_ENGINE` when no key is set. |
| **React Frontend (`:5173`)** | Implemented | Verified below | All 7 screens, Prof. Viz (7 animated states), ExecutionVisualizer (Arrays, Variables, Conditions, Loops, Stack, Queue, Output), Playback controls, line-level Ask Teacher drawer, live EN/TA switch. |
| **Spring Boot Backend (`:8080`)** | Implemented | ⚠️ Not compiled locally | Complete Maven + Java 17 + Spring Security 6 + JPA + MySQL/H2 + OpenAPI project written. **JDK 17 & Maven are not installed on this machine**, so it could not be compiled or started here. |
| **MySQL Schema & Seed SQL** | Implemented | ⚠️ Not executed locally | `database/migrations/001_init_schema.sql` (15 tables, `utf8mb4` for Tamil) & `database/seed/001_seed_data.sql` ready for MySQL 8. |
| **Docker Compose Stack** | Implemented | ⚠️ Docker daemon stopped | `docker-compose.yml` & non-root Dockerfiles created. Start Docker Desktop to run all 5 containers. |
| **LLM API Integration** | Wired | ⚠️ No API key set | Set `LLM_PROVIDER=gemini` + `GEMINI_API_KEY` (or `openai` + `OPENAI_API_KEY`) in `.env` to enable live LLM responses. |

### Known Limitations (Honest List)
- **Subset interpreter scope:** When JDK/Docker is absent, `JAVA_SUBSET_INTERPRETER` handles variables, `int[]`/`String`/`boolean`, `for`/`while`, enhanced `for`, `if`/`else`, `break`/`continue`, `Stack`, `Queue`, arithmetic, comparisons, and `System.out.print/println`. Complex custom classes, linked-list nodes, recursive trees, and full standard-library APIs require running in `LOCAL_JDK` or Docker JDK mode.
- **Email delivery:** Forgot-password / email verification endpoints are scaffolded cleanly in Spring Boot; SMTP credentials are not configured.
- **Local browser session:** When Spring Boot `:8080` is offline, the frontend clearly labels login as a local browser session so you can test the Execution Engine and AI Classroom immediately.
- **Logical correctness disclaimer:** Passing compilation does not prove logical correctness. Heuristic warnings (e.g., `int max = 0;` failing all-negative arrays) are always labelled separately from confirmed compiler/runtime errors.

---

## Quick Start (Run Now Without JDK)

You need **Python 3.12** and **Node 22** (both detected on this system):

1. **Copy environment template** (optional for offline mode):
   ```powershell
   Copy-Item .env.example .env
   ```

2. **Start Execution Service (`:8002`)**:
   ```powershell
   cd execution-service
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8002
   ```

3. **Start AI Teacher Service (`:8001`)**:
   ```powershell
   cd ai-service
   python -m uvicorn app.main:app --host 0.0.0.0 --port 8001
   ```

4. **Start React Frontend (`:5173`)**:
   ```powershell
   cd frontend
   npm run dev
   ```

5. Open **`http://localhost:5173`** and click **Start Learning** → **Submit for Analysis** → **Open Animated Classroom**!

---

## Full Stack Start (With Docker Desktop)

```powershell
docker compose up --build
```

Services: Frontend `:3000`, Backend `:8080` (Swagger at `/swagger-ui.html`), AI Service `:8001`, Execution Service `:8002`, MySQL `:3306`.

---

## Project Structure

```
CodeViz/
├── frontend/            # React + Vite + Tailwind + Framer Motion + Monaco Editor
├── backend/             # Java 17 Spring Boot 3 REST API + Security + JPA
├── ai-service/          # Python FastAPI bilingual AI Teacher service
├── execution-service/   # Isolated Docker Java runner + deterministic tracer
├── database/
│   ├── migrations/      # 001_init_schema.sql (MySQL 8, utf8mb4)
│   └── seed/            # 001_seed_data.sql (8 Java DS problems + test cases)
├── docs/
│   ├── architecture/
│   └── security/
├── docker-compose.yml
└── .env.example
```

---

## Running Tests

```powershell
# Execution Service tests (8 tests)
cd execution-service && python -m pytest -v

# AI Teacher Service tests (4 tests)
cd ai-service && python -m pytest -v

# Frontend production build
cd frontend && npm run build

# Spring Boot backend tests (requires JDK 17 + Maven)
cd backend && mvn test
```
CodeViz deployment update.

