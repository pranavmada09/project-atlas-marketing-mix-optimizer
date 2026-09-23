# Project ATLAS

**An evidence-driven marketing decision system that helps teams allocate a fixed monthly budget across channels using historical performance, business constraints, scenario testing, and structured recommendations.**

Built on **10,950 channel-day records across 3 years and 10 marketing channels**, ATLAS turns raw performance data into an interactive planning workflow where users can inspect evidence, compare strategies, modify allocations, test constraints, and export a decision brief.

- **Live Application:** https://project-atlas-marketing-mix-optimiz.vercel.app/
- **Source Code:** https://github.com/pranavmada09/project-atlas-marketing-mix-optimizer
- **Product Walkthrough:** https://www.loom.com/share/8c2d9024d6bc4321bfd0e785504f7469

---

## The Problem

Marketing teams may have large amounts of channel performance data but still face a harder question:

**How should a fixed marketing budget actually be allocated when channel efficiency, historical support, uncertainty, and operating constraints differ?**

Project ATLAS addresses this problem using three years of daily marketing performance data.

Instead of producing a single unexplained recommendation, ATLAS lets decision-makers inspect the evidence, compare alternatives, test business constraints, modify allocations, and understand the trade-offs behind a recommended plan.

The project originated from the **Mosaic Wellness Fellowship marketing mix challenge** and evolved into a deployed full-stack decision-support application.

---

## What ATLAS Does

- Analyses persistent **cross-channel, temporal, and spend-regime performance patterns**.
- Generates a full-channel **ATLAS Recommended Mix** while retaining baseline and pure-efficiency benchmarks for comparison.
- Lets users edit and rebalance a **₹50 lakh monthly marketing allocation**.
- Applies business constraints while evaluating alternative budget plans.
- Evaluates user-created plans through the backend scenario engine.
- Compares modeled outcomes, allocation movements, historical support, and model ranges.
- Links recommendations back to supporting evidence and validation checks.
- Generates a leadership-ready **Executive Brief and Excel export**.

---

## What I Built & Owned

I took ATLAS from an open-ended business problem to a deployed full-stack decision-support product.

My work included:

- Framing the marketing budget-allocation problem and translating it into a structured product workflow.
- Working with **10,950 historical channel-day records** across 10 marketing channels.
- Analysing channel efficiency, acquisition metrics, spend behaviour, temporal patterns, and performance variation.
- Designing the recommendation, constraint, and scenario-comparison workflows.
- Designing the user journey across six decision workspaces.
- Building and connecting the frontend and Python backend through APIs.
- Implementing interactive budget editing, scenario comparison, and decision-support workflows.
- Deploying the frontend and backend as a working web application.
- Building a workflow that makes analytical evidence and limitations visible instead of presenting modeled outputs as guaranteed outcomes.

---

## AI-Assisted Build Process

AI tools were used as development collaborators during the build of ATLAS to accelerate research, implementation, debugging, and iteration.

I used AI assistance to:

- Explore implementation approaches.
- Debug frontend and backend issues.
- Review and refine application logic.
- Think through product flows and edge cases.
- Accelerate development and deployment iterations.
- Improve the clarity of analytical and product outputs.

I remained responsible for defining the business problem, validating analytical outputs, making product decisions, testing application behaviour, and deploying the final system.

ATLAS itself is primarily an **analytics and decision-support product rather than an LLM wrapper**. AI was used as part of the build workflow rather than added superficially to the final product.

---

## Product Experience

ATLAS is organised into six connected workspaces:

1. **Executive Answer**  
   Summarises the recommended decision, modeled outcome, allocation movement, and supporting evidence.

2. **Discovery Studio**  
   Surfaces analytical findings that materially affect the budget-allocation decision.

3. **Budget Lab**  
   Lets users edit, balance, constrain, and simulate the ₹50 lakh monthly allocation.

4. **Scenario Lab**  
   Compares the **Baseline Mix**, **ATLAS Recommended Mix**, and a valid custom allocation.

5. **Why Trust ATLAS?**  
   Exposes evidence, validation checks, analytical limitations, and business assumptions.

6. **Executive Brief**  
   Converts the selected plan into a leadership-ready summary and Excel export.

---

## How ATLAS Makes a Decision

The high-level decision flow is:

**Historical Data → Pattern Discovery → Channel Evaluation → Business Constraints → Recommended Allocation → Scenario Comparison → Evidence & Validation → Executive Recommendation**

ATLAS does not simply rank channels using one metric such as ROAS.

It analyses multiple performance signals and historical patterns, combines them with business constraints, and allows users to compare the recommended allocation with baseline and custom scenarios.

The goal is not only to answer **"What should the allocation be?"**, but also:

- Why should the allocation change?
- Which channels gain or lose budget?
- What historical evidence supports the recommendation?
- What happens when business constraints are changed?
- How does a custom plan compare with the recommended plan?
- What limitations should leadership consider before execution?

---

## System Architecture

### Frontend

Built with:

- React
- TypeScript
- Vite
- React Router
- TanStack Query
- Axios

Frontend source is located in:

```text
frontend/
```

The React application handles presentation, user interactions, allocation editing, and scenario workflow management.

It does **not** calculate authoritative modeled business outcomes.

---

### Backend

Built with:

- Python
- FastAPI

Backend source is located in:

```text
backend/
```

The ASGI application is:

```text
backend/app.py
```

and the application object is:

```text
app
```

The backend contains the analytical and scenario logic used by the product.

---

### API Relationship

The frontend uses:

```text
VITE_API_BASE_URL
```

to communicate with authoritative FastAPI:

```text
/api/...
```

routes.

The frontend manages the user experience and allocation workflow, while the backend remains the authoritative source for modeled analytical outcomes.

---

### Runtime Data

The application loads:

```text
data/marketing_data.xlsx
```

through a path derived from the backend module location.

Analytics are cached once per backend process.

---

### Production Architecture

The production setup uses:

**Vercel-hosted React frontend → FastAPI backend → analytics/scenario engine → marketing dataset**

The frontend is deployed separately from the persistent Python backend.

This avoids rebuilding the process-level analytics cache on serverless frontend cold starts and keeps analytical processing and report generation on an appropriate Python service.

---

## Data & Decision Context

- **Historical period:** 1 January 2023 – 30 December 2025
- **Records:** 10,950 channel-day records
- **Channels:** 10
- **Granularity:** One row per channel per day
- **Monthly planning budget:** ₹50 lakh
- **Runtime source:** `data/marketing_data.xlsx`

The analysis uses marketing and customer-acquisition performance measures including:

- ROAS
- CTR
- CPC
- CPA
- CAC
- Conversion Rate

The dataset is used to identify channel-level performance patterns, efficiency differences, temporal behaviour, and evidence relevant to marketing budget allocation.

---

## Trust, Validation & Limitations

ATLAS intentionally exposes uncertainty and limitations instead of presenting modeled recommendations as guaranteed business outcomes.

Key considerations:

- ATLAS outputs are **modeled estimates based on attributed historical performance**.
- Historical-model ranges are not guaranteed future outcomes.
- Attributed revenue is not equivalent to profit.
- Historical association does not prove incremental or causal impact.
- Channel capacity may affect the feasibility of recommended allocations.
- Contractual commitments may restrict budget movement.
- Contribution margin may change the economic attractiveness of a channel.
- Additional operating constraints should be provided by leadership before execution.

The **Why Trust ATLAS?** workspace makes evidence, validation, limitations, and business checks visible to the decision-maker.

---

## Run Locally

Open terminals from the repository root.

### Backend

```powershell
cd backend
..\.venv\Scripts\python.exe -m pip install -r requirements.txt
..\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
```

If a virtual environment does not exist yet:

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

### Frontend Development

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

### Frontend Production Build and Preview

```powershell
cd frontend
npm.cmd run build
npm.cmd run preview -- --host localhost --port 4173
```

### Local URLs

- Frontend preview: `http://localhost:4173`
- Backend health: `http://127.0.0.1:8000/health`

---

## Environment Variables

### Frontend

`VITE_API_BASE_URL` is the FastAPI origin without a trailing slash.

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

For Vercel Preview and Production environments, set this to the deployed backend origin.

---

### Backend

`ATLAS_CORS_ORIGINS` is a comma-separated list of deployed frontend origins allowed by FastAPI.

```text
ATLAS_CORS_ORIGINS=https://your-atlas-project.vercel.app
```

Local Vite development and preview origins are already explicitly allowed.

Wildcard production CORS is not enabled.

---

## Deployment

### Frontend — Vercel

Configuration:

- **Repository root:** `frontend`
- **Framework preset:** Vite
- **Install command:** `npm ci`
- **Build command:** `npm run build`
- **Output directory:** `dist`

Environment variable:

```text
VITE_API_BASE_URL=https://<deployed-fastapi-origin>
```

`frontend/vercel.json` preserves direct refreshes for client-side routes.

---

### Backend — Python Service

Deploy from the repository root so the service bundle contains both:

```text
backend/
data/
```

Install dependencies using:

```text
pip install -r backend/requirements.txt
```

Start the service using:

```text
cd backend && uvicorn app:app --host 0.0.0.0 --port <platform PORT>
```

Set:

```text
ATLAS_CORS_ORIGINS
```

to the final Vercel frontend origin.

The host must preserve the repository layout because the backend resolves:

```text
../data/marketing_data.xlsx
```

relative to its own module.

---

## Demo & Links

- **Live Application:** https://project-atlas-marketing-mix-optimiz.vercel.app/
- **GitHub Repository:** https://github.com/pranavmada09/project-atlas-marketing-mix-optimizer
- **Loom Walkthrough:** https://www.loom.com/share/8c2d9024d6bc4321bfd0e785504f7469
