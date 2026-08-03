import logging
from contextlib import redirect_stdout
from io import StringIO

from services.analytics_service import AnalyticsService

logger = logging.getLogger(__name__)


def build_analytics_service() -> AnalyticsService:
    """Build the process-level cache without legacy console-format output."""
    logger.info("Building the Project ATLAS analytics cache.")
    with redirect_stdout(StringIO()):
        service = AnalyticsService()
    logger.info("Project ATLAS analytics cache is ready.")
    return service


analytics_service = build_analytics_service()


def get_analytics_service():
    return analytics_service
