from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Risks"]
)


@router.get("/risks")
def get_risks(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    risks = analytics_service.get_risks()

    if hasattr(risks, "to_dict"):
        return risks.to_dict(orient="records")

    return risks