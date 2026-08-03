from fastapi import APIRouter, Depends, HTTPException

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(prefix="/api", tags=["Evidence"])


@router.get("/evidence")
def get_evidence(
    version: str | None = None,
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    """Return the backend-produced evidence ledger used by recommendations."""
    if version == "v2":
        return analytics_service.get_evidence_v2()
    return analytics_service.get_evidence()


@router.get("/evidence/{evidence_id}")
def get_evidence_by_id(
    evidence_id: str,
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    item = analytics_service.get_evidence_v2_by_id(evidence_id)
    if item is None:
        raise HTTPException(status_code=404, detail="Evidence ID not found.")
    return item
