from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(prefix="/api", tags=["Insights"])


@router.get("/insights")
def get_insights(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    """Expose structured findings from the existing insight engines."""
    return {
        "marketing": analytics_service.get_marketing_insights().to_dict(orient="records"),
        "forecast": analytics_service.get_forecast_insights().to_dict(orient="records"),
    }
