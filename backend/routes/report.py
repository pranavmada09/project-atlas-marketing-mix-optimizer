from io import BytesIO

from fastapi import APIRouter, Depends
from fastapi.responses import StreamingResponse

from report_generator import generate_excel_report
from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(prefix="/api", tags=["Reports"])


@router.get("/report/export")
def export_report(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    """Generate and return the current Excel briefing from cached intelligence."""
    report_data = {
        **analytics_service.get_cache(),
        "allocation_scenarios": analytics_service.get_budget_scenarios(),
    }
    output = BytesIO()
    generate_excel_report(report_data, output_file=output)
    output.seek(0)

    return StreamingResponse(
        output,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={
            "Content-Disposition": (
                'attachment; filename="PROJECT_ATLAS_EXECUTIVE_REPORT.xlsx"'
            ),
        },
    )
