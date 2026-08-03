from typing import Annotated, Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(
    prefix="/api",
    tags=["Budget"]
)


class BudgetSimulationRequest(BaseModel):
    allocations: dict[str, float] = Field(
        description="A percentage allocation for every known channel. Values must total 100.",
    )
    scenario_name: str = Field(default="Custom allocation", min_length=1, max_length=80)
    total_budget: float | None = Field(default=None, gt=0)
    planning_month: str | None = None
    objective: str = "custom"
    constraints: dict[str, Any] = Field(default_factory=dict)
    business_inputs: dict[str, Any] = Field(default_factory=dict)


@router.get("/budget")
def get_budget(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    return analytics_service.get_budget().to_dict(
        orient="records"
    )


@router.get("/budget/scenarios")
def get_budget_scenarios(
    analytics_service: AnalyticsService = Depends(get_analytics_service),
):
    """Return backend-evaluated baseline and optimizer allocation scenarios."""
    return analytics_service.get_budget_scenarios()


@router.post("/budget/simulate")
def simulate_budget(
    request: BudgetSimulationRequest,
    analytics_service: Annotated[AnalyticsService, Depends(get_analytics_service)],
):
    """Evaluate a user allocation through the backend allocation model."""
    try:
        if request.total_budget is not None:
            return analytics_service.simulate_budget_v2(
                request.total_budget,
                request.allocations,
                request.planning_month,
                request.objective,
                request.constraints,
                request.business_inputs,
            )
        return analytics_service.simulate_budget_allocation(
            request.allocations,
            request.scenario_name,
        )
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error
