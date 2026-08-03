from fastapi import APIRouter, Depends

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Channels"]
)


@router.get("/channels")
def get_channels(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    return (
        analytics_service
        .get_channel_summary()
        .reset_index()
        .to_dict(orient="records")
    )