import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

# Import Routers
from routes.kpi import router as kpi_router
from routes.forecast import router as forecast_router
from routes.budget import router as budget_router
from routes.health import router as health_router
from routes.risks import router as risks_router
from routes.opportunities import router as opportunities_router
from routes.recommendations import router as recommendations_router
from routes.channels import router as channels_router
from routes.dashboard import router as dashboard_router
from routes.evidence import router as evidence_router
from routes.report import router as report_router
from routes.insights import router as insights_router
from routes.analytics_v2 import router as analytics_v2_router

app = FastAPI(
    title="Project ATLAS API",
    description="Decision Intelligence Platform",
    version="1.0.0",
)

# ------------------------------------------------------------------
# CORS
# ------------------------------------------------------------------

LOCAL_CORS_ORIGINS = [
    "http://localhost:5173",
    "http://localhost:5174",
    "http://localhost:5175",
    "http://localhost:5176",
    "http://localhost:4173",
    "http://127.0.0.1:5173",
    "http://127.0.0.1:5174",
    "http://127.0.0.1:5175",
    "http://127.0.0.1:5176",
    "http://127.0.0.1:4173",
]


def configured_cors_origins() -> list[str]:
    """Return explicit deployed origins without enabling wildcard CORS."""
    configured = os.getenv("ATLAS_CORS_ORIGINS", "")
    origins = [
        origin.strip().rstrip("/")
        for origin in configured.split(",")
        if origin.strip().startswith(("https://", "http://"))
    ]
    return list(dict.fromkeys([*LOCAL_CORS_ORIGINS, *origins]))

app.add_middleware(
    CORSMiddleware,
    allow_origins=configured_cors_origins(),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ------------------------------------------------------------------
# Register Routers
# ------------------------------------------------------------------

app.include_router(kpi_router)
app.include_router(forecast_router)
app.include_router(budget_router)
app.include_router(health_router)
app.include_router(risks_router)
app.include_router(opportunities_router)
app.include_router(recommendations_router)
app.include_router(channels_router)
app.include_router(dashboard_router)
app.include_router(evidence_router)
app.include_router(report_router)
app.include_router(insights_router)
app.include_router(analytics_v2_router)


@app.get("/")
def root():
    return {
        "project": "Project ATLAS",
        "status": "Running",
        "version": "1.0.0",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
    }
