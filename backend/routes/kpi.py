from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["KPIs"]
)


@router.get("/kpis")
def get_kpis(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
  return analytics_service.get_kpis()