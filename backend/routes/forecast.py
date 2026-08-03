from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Forecast"]
)


@router.get("/forecast")
def get_forecast(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    forecast = analytics_service.get_forecast()

    return forecast.to_dict(
        orient="records"
    )