from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Recommendations"]
)


@router.get("/recommendations")
def get_recommendations(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    recommendations = analytics_service.get_recommendations()

    if hasattr(recommendations, "to_dict"):
        return recommendations.to_dict(orient="records")

    return recommendations