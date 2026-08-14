# Project ATLAS

## Overview

Project ATLAS is a marketing mix optimizer for allocating a ₹50L monthly budget across 10 marketing channels. It combines a Python analytics service with a six-workspace executive application so leaders can inspect evidence, compare strategies, change allocations, and export a decision brief.

## Problem

The Mosaic Fellowship challenge asks how a CMO should allocate a fixed marketing budget when channel economics, historical support, uncertainty, and operating constraints differ. ATLAS turns three years of daily channel performance into a traceable planning decision without presenting modeled outcomes as guarantees.

## What ATLAS Does

- Discovers persistent cross-channel, temporal, and spend-regime patterns.
- Produces a full-channel ATLAS Recommended Mix and retains baseline and pure-efficiency benchmarks.
- Evaluates user-edited ₹50L allocations through the backend scenario engine.
- Compares plan outcomes, allocation movements, support, and historical-model ranges.
- Links recommendations to evidence and validation records.
- Generates an Excel executive briefing from current backend intelligence.

## Product Workspaces

1. **Executive Answer** — summarizes the decision, modeled outcome, allocation movement, and evidence trail.
2. **Discovery Studio** — explains the analytical findings that materially affect allocation.
3. **Budget Lab** — lets the CMO edit, balance, constrain, and simulate the ₹50L allocation.
4. **Scenario Lab** — compares Baseline Mix, ATLAS Recommended Mix, and a valid custom plan.
5. **Why Trust ATLAS?** — exposes evidence, validation, limitations, and business checks.
6. **Executive Brief** — turns the selected plan into a leadership-ready brief and Excel export.

## Architecture

- **Frontend:** React, TypeScript, Vite, React Router, TanStack Query, and Axios in `frontend/`.
- **Backend:** Python and FastAPI in `backend/`; the ASGI application is `backend/app.py` and the application object is `app`.
- **API relationship:** the frontend uses one `VITE_API_BASE_URL` value and calls authoritative FastAPI `/api/...` routes. React performs presentation and allocation-management logic but does not calculate modeled business outcomes.
- **Runtime data:** `data/marketing_data.xlsx` is loaded through a path derived from the backend module location. Analytics are cached once per backend process.

The recommended production architecture is a Vercel-hosted static frontend plus a separately hosted, persistent Python backend. This avoids rebuilding the process-level analytics cache on serverless cold starts and keeps report generation on a suitable Python service.

## Data Context

- Historical period: 1 January 2023 through 30 December 2025.
- Grain: one channel-day row.
- Records: 10,950 channel-day records.
- Channels: 10.
- Runtime source: `data/marketing_data.xlsx`.

## Run Locally

Open terminals from the repository root.

Backend terminal:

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

Frontend development terminal:

```powershell
cd frontend
npm.cmd ci
npm.cmd run dev
```

Frontend production build and preview:

```powershell
cd frontend
npm.cmd run build
npm.cmd run preview -- --host localhost --port 4173
```

Local URLs:

- Frontend preview: `http://localhost:4173`
- Backend health: `http://127.0.0.1:8000/health`

## Environment Variables

### Frontend

`VITE_API_BASE_URL` is the FastAPI origin without a trailing slash.

```text
VITE_API_BASE_URL=http://127.0.0.1:8000
```

Set it to the deployed backend origin in Vercel Preview and Production environments.

### Backend

`ATLAS_CORS_ORIGINS` is a comma-separated list of deployed frontend origins allowed by FastAPI.

```text
ATLAS_CORS_ORIGINS=https://your-atlas-project.vercel.app
```

Local Vite development and preview origins are already explicitly allowed. Wildcard production CORS is not enabled.

## Deployment

### Frontend — Vercel

- Repository root in Vercel: `frontend`
- Framework preset: Vite
- Install command: `npm ci`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://<deployed-fastapi-origin>`

`frontend/vercel.json` preserves direct refreshes for all client-side routes.

### Backend — separate Python service

Deploy from the repository root so the service bundle contains both `backend/` and `data/`. Install with:

```text
pip install -r backend/requirements.txt
```

Then start the service with:

```text
cd backend && uvicorn app:app --host 0.0.0.0 --port <platform PORT>
```

Set `ATLAS_CORS_ORIGINS` to the final Vercel origin. The host must preserve the repository layout because the backend resolves `../data/marketing_data.xlsx` relative to its own module.

## Analytical Limitations

ATLAS outputs are modeled estimates based on attributed historical performance. Historical-model ranges are not guaranteed outcomes. Attributed revenue is not profit and does not prove incremental or causal impact. Channel capacity, contractual commitments, contribution margin, and other operating constraints must be supplied by leadership before execution.

## Links

- Live application: https://project-atlas-marketing-mix-optimiz.vercel.app/
- GitHub repository: https://github.com/pranavmada09/project-atlas-marketing-mix-optimizer.git
- Loom walkthrough: https://www.loom.com/share/8c2d9024d6bc4321bfd0e785504f7469
