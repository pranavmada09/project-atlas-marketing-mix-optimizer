"""Non-breaking V2 analytical API contracts."""

from typing import Any

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from services.analytics_service import AnalyticsService
from services.dependencies import get_analytics_service

router = APIRouter(prefix="/api", tags=["Analytics V2"])


class V2OptimizeRequest(BaseModel):
    objective: str = "expected_return"
    planning_month: str | None = None
    constraints: dict[str, Any] = Field(default_factory=dict)
    business_inputs: dict[str, Any] = Field(default_factory=dict)


@router.get("/data-quality")
def get_data_quality(service: AnalyticsService = Depends(get_analytics_service)):
    return service.get_data_quality_v2()


@router.get("/discoveries")
def get_discoveries(service: AnalyticsService = Depends(get_analytics_service)):
    return service.get_discoveries_v2()


@router.get("/model-validation")
def get_model_validation(service: AnalyticsService = Depends(get_analytics_service)):
    return service.get_model_validation_v2()


@router.get("/aggregates")
def get_aggregates(service: AnalyticsService = Depends(get_analytics_service)):
    return service.get_aggregates_v2()


@router.get("/budget/baseline")
def get_recent_mix_baseline(
    planning_month: str | None = None,
    service: AnalyticsService = Depends(get_analytics_service),
):
    try:
        return service.get_recent_mix_baseline_v2(planning_month)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.post("/budget/optimize")
def optimize_budget(
    request: V2OptimizeRequest,
    service: AnalyticsService = Depends(get_analytics_service),
):
    try:
        return service.optimize_budget_v2(
            request.objective,
            request.planning_month,
            request.constraints,
            request.business_inputs,
        )
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/budget/balanced-sensitivity")
def get_balanced_portfolio_sensitivity(
    planning_month: str | None = None,
    service: AnalyticsService = Depends(get_analytics_service),
):
    """Return the fixed continuity-policy frontier around the frozen V2 model."""
    try:
        return service.get_balanced_portfolio_sensitivity_v2(planning_month)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/budget/evidence-weighted-portfolio")
def get_evidence_weighted_portfolio(
    planning_month: str | None = None,
    service: AnalyticsService = Depends(get_analytics_service),
):
    """Return the data-derived all-channel executive portfolio."""
    try:
        return service.get_evidence_weighted_portfolio_v2(planning_month)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/budget/strategies")
def get_budget_strategies(
    planning_month: str | None = None,
    service: AnalyticsService = Depends(get_analytics_service),
):
    """Return baseline, pure frontier, evidence-weighted portfolio, and custom semantics."""
    try:
        return service.get_budget_strategies_v2(planning_month)
    except (TypeError, ValueError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


@router.get("/decision-summary")
def get_decision_summary(service: AnalyticsService = Depends(get_analytics_service)):
    return service.get_decision_summary_v2()


@router.get("/decision-audit")
def get_decision_audit(service: AnalyticsService = Depends(get_analytics_service)):
    """Return backend-generated evidence and diagnostics for the ₹50L decision."""
    return service.get_decision_audit_v2()
