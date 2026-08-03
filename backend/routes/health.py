from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Marketing Health"]
)


@router.get("/marketing-health")
def get_marketing_health(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    health = analytics_service.get_health()

    if hasattr(health, "to_dict"):
        return health.to_dict(orient="records")

    return health