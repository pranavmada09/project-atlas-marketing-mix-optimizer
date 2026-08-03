from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Opportunities"]
)


@router.get("/opportunities")
def get_opportunities(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    opportunities = analytics_service.get_opportunities()

    if hasattr(opportunities, "to_dict"):
        return opportunities.to_dict(orient="records")

    return opportunities