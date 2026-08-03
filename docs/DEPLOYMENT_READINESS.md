# Project ATLAS deployment readiness

## Selected architecture

**Option B:** deploy the Vite frontend to Vercel and run FastAPI on a separate persistent Python service.

The FastAPI process builds an in-memory analytics cache from the full dataset during import. A measured cold import is approximately 15 seconds in the local environment, while warm API requests reuse that cache. A persistent Python process therefore provides more predictable executive-page and simulation latency than rebuilding the cache on serverless cold starts. The Excel export is generated in memory and streamed without a persistent runtime file write.

## Runtime structure

| Concern | Location or command |
|---|---|
| Repository root | `Project_ATLAS/` |
| Frontend root | `frontend/` |
| Backend root | `backend/` |
| ASGI entry point | `backend/app.py` |
| ASGI object | `app` |
| Local backend command | `python -m uvicorn app:app --host 127.0.0.1 --port 8000` from `backend/` |
| Frontend package manager | npm with `frontend/package-lock.json` |
| Frontend build | `npm run build` |
| Frontend output | `frontend/dist/` |
| Runtime dataset | `data/marketing_data.xlsx` |
| Evidence | calculated by `backend/engines/v2_analytics.py` and exposed through `/api/evidence` |
| Local generated reports | `backend/reports/` (ignored; not required at runtime) |
| Live report export | in-memory workbook stream; no runtime file write |

## Production-source URL and path audit

| Match | Classification |
|---|---|
| `http://127.0.0.1:8000` in central frontend API fallback and examples | Required local development configuration |
| Ports 5173 and 4173 in FastAPI CORS | Required local development/preview configuration |
| Ports 5174–5176 in FastAPI CORS | Existing local development compatibility |
| Port 8000 in README startup/health commands | Documentation |
| `VITE_API_BASE_URL` | Required production configuration on Vercel |
| `ATLAS_CORS_ORIGINS` | Required production configuration on the backend host |
| Windows absolute paths, `C:\Users\`, and OneDrive paths | No production-source matches found |
| `frontend_old/` and `atlas_source/` | Legacy reference applications; preserved locally and excluded from Git |
| Backend/frontend phase logs | Local development artifacts; excluded from Git |

## Backend behavior

- Framework: FastAPI.
- Startup: one `AnalyticsService` instance loads `data/marketing_data.xlsx` and builds the reusable analytics cache.
- Global state: the process-level `AnalyticsService` cache; no database or external service.
- Background tasks: none.
- Persistent writes: none required by the web API.
- Command-line-only writes: `backend/main.py` can generate local charts and reports; it is not the FastAPI entry point.
- Error behavior: FastAPI debug mode is off. Validation defects return HTTP 422, missing evidence returns HTTP 404, and unhandled failures use the framework's generic HTTP 500 response rather than exposing tracebacks to clients.

## Frontend-used API inventory

All analytical endpoints read the cached dataset and are read-only unless noted.

| Method | Route | Request | Response summary | Runtime files / writes |
|---|---|---|---|---|
| GET | `/health` | none | health status object | none |
| GET | `/api/data-quality` | none | dataset coverage and quality object | dataset cache; no write |
| GET | `/api/discoveries` | none | F01–F07 discovery records | dataset cache; no write |
| GET | `/api/model-validation` | none | temporal validation folds and errors | dataset cache; no write |
| GET | `/api/aggregates` | none | historical temporal/channel aggregates | dataset cache; no write |
| GET | `/api/budget/evidence-weighted-portfolio` | optional `planning_month` | ATLAS portfolio, outcomes, channel roles, support and evidence | dataset cache; no write |
| GET | `/api/budget/strategies` | optional `planning_month` | Baseline, ATLAS, Pure Efficiency and Custom semantics | dataset cache; no write |
| POST | `/api/budget/simulate` | allocations, scenario name, ₹50L budget, planning month, objective, constraints, business inputs | server-modeled portfolio and channel outcomes | dataset cache; no write |
| POST | `/api/budget/optimize` | objective, optional planning month, constraints and business inputs | optimized strategy result | dataset cache; no write |
| GET | `/api/decision-summary` | none | decision labels, assumptions and missing inputs | dataset cache; no write |
| GET | `/api/decision-audit` | none | optimizer, support, validation and sensitivity diagnostics | dataset cache; no write |
| GET | `/api/evidence?version=v2` | optional version | evidence registry records | dataset cache; no write |
| GET | `/api/evidence/{evidence_id}` | evidence ID path value | one evidence record or 404 | dataset cache; no write |
| GET | `/api/recommendations` | none | ranked recommendation records | dataset cache; no write |
| GET | `/api/risks` | none | risk records | dataset cache; no write |
| GET | `/api/opportunities` | none | opportunity records | dataset cache; no write |
| GET | `/api/report/export` | none | Excel workbook download | generated in memory; no write |

The backend additionally retains compatibility routes for dashboard, KPI, channels, forecast, health, insights, baseline, balanced sensitivity, and legacy budget scenarios. They read the same cached dataset and do not persist changes.

## Deployment blockers requiring account access

1. Install or expose a working Git client and replace the empty OneDrive `.git` placeholder with a real repository before creating commits.
2. Create the GitHub repository and push only after reviewing the staged file list.
3. Provision the persistent Python backend and obtain its HTTPS origin.
4. Import `frontend/` into Vercel and set `VITE_API_BASE_URL`.
5. Set `ATLAS_CORS_ORIGINS` on the backend to the final Vercel origin.
6. Run browser console/network and responsive checks against the deployed URLs.
