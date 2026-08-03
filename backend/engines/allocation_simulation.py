"""Backend-owned allocation scenario evaluation for the ATLAS workspaces."""

from __future__ import annotations

from typing import Mapping, Sequence

import numpy as np
import pandas as pd

from engines.budget_planner import evaluate_budget_plan


def _as_number(value: object) -> float:
    """Convert pandas/numpy scalar values into JSON-safe Python numbers."""
    if value is None or (isinstance(value, float) and np.isnan(value)):
        return 0.0
    return float(value)


def available_allocations(df: pd.DataFrame) -> dict[str, dict[str, float]]:
    """Return the observed and optimizer allocation bases as percentages."""
    total_spend = float(df["spend"].sum())
    current = (
        df.groupby("channel")["spend"].sum().div(total_spend).mul(100).to_dict()
        if total_spend > 0
        else {}
    )
    channel_totals = df.groupby("channel")[["spend", "revenue"]].sum()
    channel_roas = channel_totals["revenue"].div(channel_totals["spend"]).fillna(0)
    roas_total = float(channel_roas.sum())
    recommended = (
        channel_roas.div(roas_total).mul(100).to_dict()
        if roas_total > 0
        else current
    )
    return {
        "current": {channel: _as_number(value) for channel, value in current.items()},
        "recommended": {channel: _as_number(value) for channel, value in recommended.items()},
    }


def evaluate_allocation_percentages(
    df: pd.DataFrame,
    allocation_percentages: Mapping[str, float],
    risks: pd.DataFrame | Sequence[Mapping[str, object]] | None = None,
    scenario_name: str = "Custom allocation",
    information_type: str = "SIMULATED",
) -> dict[str, object]:
    """Evaluate an allocation using historical channel efficiency.

    This deliberately uses the existing budget planner so all business outcomes
    remain backend-derived. The model is proportional: it applies each channel's
    observed revenue and customer efficiency to the proposed spend allocation.
    """
    channels = sorted(df["channel"].unique().tolist())
    provided = set(allocation_percentages)
    unknown = sorted(provided - set(channels))
    missing = sorted(set(channels) - provided)
    if unknown:
        raise ValueError(f"Unknown channels: {', '.join(unknown)}.")
    if missing:
        raise ValueError(f"Missing channel allocations: {', '.join(missing)}.")

    percentages = {channel: _as_number(allocation_percentages[channel]) for channel in channels}
    if any(not np.isfinite(value) or value < 0 for value in percentages.values()):
        raise ValueError("Allocation percentages must be finite, non-negative numbers.")
    percentage_total = sum(percentages.values())
    if not np.isclose(percentage_total, 100, atol=0.05):
        raise ValueError(f"Allocation percentages must total 100%; received {percentage_total:.2f}%.")

    observed_spend = float(df["spend"].sum())
    observed_revenue = float(df["revenue"].sum())
    observed_customers = float(df["new_customers"].sum())
    observed_roas = observed_revenue / observed_spend if observed_spend else 0.0
    allocations = {
        channel: observed_spend * percentage / 100
        for channel, percentage in percentages.items()
    }
    channel_results, portfolio = evaluate_budget_plan(df, allocations)

    projected_revenue = _as_number(portfolio["Projected Revenue"])
    projected_customers = _as_number(portfolio["Projected Customers"])
    projected_roas = _as_number(portfolio["Projected ROAS"])
    channel_outcomes = []
    for row in channel_results.to_dict(orient="records"):
        channel = str(row["channel"])
        actual_spend = float(df.loc[df["channel"] == channel, "spend"].sum())
        channel_outcomes.append(
            {
                "channel": channel,
                "allocation_percent": _as_number(row["Allocation %"]),
                "allocated_spend": _as_number(row["Allocated Budget"]),
                "spend_delta": _as_number(row["Allocated Budget"]) - actual_spend,
                "projected_revenue": _as_number(row["Projected Revenue"]),
                "projected_customers": _as_number(row["Projected Customers"]),
                "projected_roas": _as_number(row["Projected ROAS"]),
                "historical_roas": _as_number(row["ROAS"]),
                "performance_rating": str(row["Performance Rating"]),
                "rank": int(row["Rank"]),
            }
        )

    risk_context: list[dict[str, object]] = []
    if isinstance(risks, pd.DataFrame):
        risk_rows = risks.head(2).to_dict(orient="records")
    elif risks is None:
        risk_rows = []
    else:
        risk_rows = list(risks)[:2]
    if risk_rows:
        for row in risk_rows:
            risk_context.append(
                {
                    "risk": str(row.get("Risk", "Portfolio risk")),
                    "severity": str(row.get("Severity", "Monitor")),
                    "reason": str(row.get("Reason", "")),
                }
            )

    return {
        "scenario_name": scenario_name,
        "information_type": information_type,
        "total_budget": round(_as_number(portfolio["Total Budget"]), 2),
        "projected_revenue": round(projected_revenue, 2),
        "revenue_delta": round(projected_revenue - observed_revenue, 2),
        "projected_roas": round(projected_roas, 4),
        "roas_delta": round(projected_roas - observed_roas, 4),
        "projected_customers": round(projected_customers),
        "customer_delta": round(projected_customers - observed_customers),
        "budget_utilization": round(sum(allocations.values()) / observed_spend * 100, 2) if observed_spend else 0,
        "baseline": {
            "observed_spend": round(observed_spend, 2),
            "observed_revenue": round(observed_revenue, 2),
            "observed_roas": round(observed_roas, 4),
            "observed_customers": round(observed_customers),
        },
        "channels": channel_outcomes,
        "risk_context": risk_context,
        "confidence_context": {
            "level": "Historical efficiency model",
            "description": "Projected outcomes apply each channel's observed revenue and customer efficiency to the proposed allocation.",
        },
        "assumptions": [
            "Total budget is held at observed portfolio spend.",
            "Channel revenue and customer efficiency are held at observed historical levels.",
            "The simulation does not model saturation, seasonality changes, creative changes, or external market effects.",
        ],
        "model": {
            "name": "ATLAS historical channel-efficiency allocation model",
            "version": "1.0",
            "channels_evaluated": len(channel_outcomes),
        },
    }
