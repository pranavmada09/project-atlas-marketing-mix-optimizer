from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Dashboard"]
)


@router.get("/dashboard")
def get_dashboard(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    return {
        "kpis": analytics_service.get_kpis(),

        "forecast": (
            analytics_service
            .get_forecast()
            .to_dict(orient="records")
        ),

        "history": (
            analytics_service
            .get_history()
            .to_dict(orient="records")
        ),

        "budget": (
            analytics_service
            .get_budget()
            .to_dict(orient="records")
        ),

        "channels": (
            analytics_service
            .get_channel_summary()
            .reset_index()
            .to_dict(orient="records")
        ),

        "health": analytics_service.get_health(),

        "risks": analytics_service.get_risks(),

        "opportunities": analytics_service.get_opportunities(),

        "recommendations": analytics_service.get_recommendations(),
    }
