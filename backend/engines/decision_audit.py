"""Decision-audit diagnostics layered on top of the V2 analytical engine."""

from __future__ import annotations

from typing import Any, Iterable, Mapping

import pandas as pd

from engines.v2_analytics import (
    CHANNELS,
    OUTCOMES,
    OutcomeModel,
    _error_metrics,
    _planning_date,
    _predict_channel_month,
    fit_outcome_model,
    optimize_allocation,
    predict_daily,
    support_status,
    weighted_aggregate,
)


def _feature_holdout_validation(df: pd.DataFrame, channel: str) -> list[dict[str, Any]]:
    records = []
    for train_end, test_year in ((2023, 2024), (2024, 2025)):
        train = df[df["date"].dt.year <= train_end]
        holdout = df[(df["date"].dt.year == test_year) & (df["channel"] == channel)]
        baseline = predict_daily(fit_outcome_model(train, use_candidates=False), holdout, include_candidates=False)
        atlas = predict_daily(fit_outcome_model(train, use_candidates=True), holdout, include_candidates=True)
        outcomes = {}
        for outcome in OUTCOMES:
            base_error = _error_metrics(holdout[outcome], baseline[f"predicted_{outcome}"])
            atlas_error = _error_metrics(holdout[outcome], atlas[f"predicted_{outcome}"])
            outcomes[outcome] = {
                "baseline": base_error,
                "atlas": atlas_error,
                "mape_improvement_percentage_points": round(base_error["MAPE"] - atlas_error["MAPE"], 4),
            }
        records.append({"train_through_year": train_end, "test_year": test_year, "outcomes": outcomes})
    return records


def channel_level_validation(df: pd.DataFrame, channels: Iterable[str] = ("Email", "Affiliate", "SMS")) -> dict[str, Any]:
    return {channel: _feature_holdout_validation(df, channel) for channel in channels}


def full_discovery_evidence(df: pd.DataFrame, discoveries: list[Mapping[str, Any]]) -> dict[str, Any]:
    indexed = {finding["id"]: finding for finding in discoveries}
    data = df.copy()
    data["year"] = data["date"].dt.year
    data["month"] = data["date"].dt.month
    channels = weighted_aggregate(data, "channel")
    ranges = {}
    for metric in ("CTR", "CPC", "AOV", "CVR", "CPA", "CAC", "ROAS"):
        low, high = channels.loc[channels[metric].idxmin()], channels.loc[channels[metric].idxmax()]
        ranges[metric] = {
            "minimum": {"channel": str(low["channel"]), "value": round(float(low[metric]), 4)},
            "maximum": {"channel": str(high["channel"]), "value": round(float(high[metric]), 4)},
            "pearson_correlation_with_roas": 1.0 if metric == "ROAS" else round(float(channels[metric].corr(channels["ROAS"])), 4),
        }
    f03_yearly = []
    for row in indexed["F03"]["evidence"]["yearly"]:
        item = dict(row)
        item["weekend_minus_weekday_roas_percent"] = round((item["weekend_roas"] / item["weekday_roas"] - 1) * 100, 4) if item["weekday_roas"] else None
        f03_yearly.append(item)
    meta = data[data["channel"] == "Meta Ads"]
    breakpoint = indexed["F04"]["evidence"]["detected_breakpoint_daily_spend"]
    meta_rows = []
    if breakpoint is not None:
        for year, group in meta.groupby("year"):
            below, above = group[group["spend"] < breakpoint], group[group["spend"] >= breakpoint]
            if len(below) and len(above):
                low, high = weighted_aggregate(below).iloc[0], weighted_aggregate(above).iloc[0]
                meta_rows.append({"year": int(year), "below": {key: round(float(low[key]), 4) for key in ("ROAS", "CVR", "CPA", "CAC")}, "above": {key: round(float(high[key]), 4) for key in ("ROAS", "CVR", "CPA", "CAC")}, "days_below": int(len(below)), "days_above": int(len(above))})
    month_economics = weighted_aggregate(data, "month").sort_values("month")
    annual_month = weighted_aggregate(data, ["year", "month"])
    repeatability = []
    for month, group in annual_month.groupby("month"):
        repeatability.append({"month": int(month), "roas_yearly_cv": round(float(group["ROAS"].std(ddof=0) / group["ROAS"].mean()), 4) if group["ROAS"].mean() else None, "yearly_roas": group[["year", "ROAS"]].round(4).to_dict(orient="records")})
    yearly = weighted_aggregate(data, "year").sort_values("year")
    yearly["days"] = data.groupby("year")["date"].nunique().reindex(yearly["year"]).to_numpy()
    yearly["revenue_per_day"] = yearly["revenue"] / yearly["days"]
    yearly["revenue_yoy_percent"] = (yearly["revenue"].pct_change() * 100).astype(object)
    yearly.loc[yearly["revenue_yoy_percent"].isna(), "revenue_yoy_percent"] = None
    monthly = weighted_aggregate(data.assign(period=data["date"].dt.to_period("M").astype(str)), "period").sort_values("period")
    seasonal_roas = month_economics.set_index("month")["ROAS"].to_dict()
    monthly["seasonality_adjusted_roas"] = monthly.apply(lambda row: row["ROAS"] / seasonal_roas[pd.Period(row["period"]).month], axis=1)
    recent = monthly.tail(6)
    return {
        "F01": indexed["F01"],
        "F02": {**indexed["F02"], "audit_evidence": {"cross_channel_ranges": ranges, "channel_metrics": channels[["channel", "CTR", "CPC", "AOV", "CVR", "CPA", "CAC", "ROAS"]].round(4).to_dict(orient="records"), "limitation": "Cross-channel correlation is descriptive across ten aggregates, not causal evidence."}},
        "F03": {**indexed["F03"], "audit_evidence": {"yearly_weekday_weekend": f03_yearly, "feature_holdout_validation": _feature_holdout_validation(data, "Google Search")}},
        "F04": {**indexed["F04"], "audit_evidence": {"detected_breakpoint_daily_spend": breakpoint, "yearly_regime_economics": meta_rows, "feature_holdout_validation": _feature_holdout_validation(data, "Meta Ads")}},
        "F05": {**indexed["F05"], "audit_evidence": {"seasonal_indices": indexed["F05"]["evidence"]["monthly_indices"], "month_economics": month_economics[["month", "spend", "revenue", "ROAS", "CVR", "CPA"]].round(4).to_dict(orient="records"), "year_repeatability": repeatability}},
        "F06": indexed["F06"],
        "F07": {**indexed["F07"], "audit_evidence": {"annual_comparable": yearly[["year", "days", "revenue", "revenue_per_day", "revenue_yoy_percent", "spend", "ROAS"]].round(4).to_dict(orient="records"), "seasonality_adjusted_recent_months": recent[["period", "revenue", "ROAS", "seasonality_adjusted_roas"]].round(4).to_dict(orient="records")}},
    }


def _marginal(model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], channel: str, spend: float, planning_month: str, objective: str, increment: float) -> dict[str, Any]:
    _, _, days = _planning_date(planning_month)
    before, after = _predict_channel_month(model, channel, spend, planning_month), _predict_channel_month(model, channel, spend + increment, planning_month)
    revenue, customers = after["revenue"] - before["revenue"], after["new_customers"] - before["new_customers"]
    support_band = support_status(spend + increment, days, support[channel])["status"]
    channel_range = validation["empirical_residual_ranges"].get("by_channel", {}).get(channel, {}).get("revenue", validation["empirical_residual_ranges"]["revenue"])
    uncertainty = max(0.0, 1 + channel_range["p10_relative_residual"])
    support_weight = {"within_observed": 1.0, "near_observed_edge": 0.7, "not_allocated": 1.0, "extrapolation_low": 1.0, "extrapolation_high": 0.0}[support_band]
    score = customers / increment if objective == "customer_growth" else revenue / increment
    if objective == "resilient_return":
        score *= uncertainty * support_weight
    return {"increment": round(increment, 2), "marginal_revenue_per_rupee": round(revenue / increment, 8), "marginal_customers_per_rupee": round(customers / increment, 10), "objective_score_per_rupee": round(score, 8), "components": {"expected_value_term_per_rupee": round(revenue / increment, 8), "uncertainty_multiplier": round(uncertainty, 6), "model_support_multiplier": support_weight, "concentration_multiplier": 1.0, "next_increment_support": support_band}}


def optimizer_audit(model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], plan: Mapping[str, Any]) -> dict[str, Any]:
    planning_month, objective = plan["planning_month"], plan["objective"]
    _, _, days = _planning_date(planning_month)
    by_channel = {row["channel"]: row for row in plan["channels"]}
    maxima, excluded, locked = plan["constraints_applied"]["maximum_with_support"], set(plan["constraints_applied"]["excluded"]), plan["constraints_applied"]["locked"]
    ladder = []
    for channel in CHANNELS:
        row, spend = by_channel[channel], float(by_channel[channel]["spend"])
        increment = 10_000.0 if spend else support[channel]["p05"] * days
        marginal = _marginal(model, validation, support, channel, spend, planning_month, objective, increment)
        eligible = channel not in excluded and channel not in locked and spend + increment <= float(maxima[channel]) + .01
        reason = "excluded" if channel in excluded else "constraint" if channel in locked else "support_boundary" if spend and not eligible else "dominated_by_higher_marginal_return" if not spend else None
        ladder.append({"channel": channel, "recommended_monthly_spend": spend, "allocation_percent": row["allocation_percent"], "implied_daily_spend": round(spend / days, 2), "historical_daily_spend": support[channel], "model_support_classification": row["historical_support"]["status"], "expected_roas": row["expected_roas"], "expected_revenue": row["expected_revenue"], "expected_customers": row["expected_customers"], "marginal": marginal, "eligible_for_next_increment": eligible, "zero_allocation_reason": reason, "applicable_evidence_ids": plan["applicable_evidence_ids"], "warnings": row["warnings"]})
    funded = [row for row in ladder if row["recommended_monthly_spend"] > 0]
    for row in ladder:
        if row["recommended_monthly_spend"] == 0:
            row["would_enter_if"] = {"entry_monthly_spend_required_for_support": round(support[row["channel"]]["p05"] * days, 2), "entry_objective_score_per_rupee": row["marginal"]["objective_score_per_rupee"], "requires_capping_or_reallocating_from": [item["channel"] for item in funded if item["marginal"]["objective_score_per_rupee"] >= row["marginal"]["objective_score_per_rupee"]]}
    ranked = sorted(ladder, key=lambda item: (-item["marginal"]["objective_score_per_rupee"], item["channel"]))
    next_eligible = next((item["channel"] for item in ranked if item["eligible_for_next_increment"]), None)
    return {"plan_label": "MODEL-OPTIMAL ALLOCATION", "not_executable_without_business_capacity": True, "missing_business_constraints": ["Email audience/deliverability capacity", "SMS consent/send-volume capacity", "channel minimum commitments", "concentration policy"], "final_rupee": plan["optimizer_trace"]["last_selection"], "next_budget_recipient_if_total_increases": next_eligible, "marginal_ladder": ranked, "zero_allocation_channels": [row for row in ladder if row["recommended_monthly_spend"] == 0]}


def capacity_sensitivity(df: pd.DataFrame, model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], planning_month: str) -> list[dict[str, Any]]:
    cases = [("A_no_cmo_capacity_constraints", {}), ("B_email_max_1500000", {"maximum": {"Email": 1_500_000}}), ("C_email_max_1000000", {"maximum": {"Email": 1_000_000}}), ("D_email_max_1000000_sms_max_750000", {"maximum": {"Email": 1_000_000, "SMS": 750_000}}), ("E_email_max_750000_sms_max_500000", {"maximum": {"Email": 750_000, "SMS": 500_000}})]
    results = []
    for name, constraints in cases:
        plan = optimize_allocation(df, model, validation, support, planning_month, "expected_return", constraints)
        results.append({"case": name, "label": "HYPOTHETICAL CONSTRAINT CASE — not a recommended capacity cap", "total_budget": plan["total_budget"], "projected_attributed_revenue": plan["projected_attributed_revenue"], "projected_roas": plan["projected_roas"], "projected_new_customers": plan["projected_new_customers"], "model_support": plan["model_support"], "allocation": {row["channel"]: row["spend"] for row in plan["channels"]}})
    return results


def decision_summary_v2(
    optimization: Mapping[str, Any],
    evidence: list[Mapping[str, Any]],
    executive_strategy: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Keep the unconstrained frontier distinct from the CMO portfolio policy."""
    top = max(optimization["channels"], key=lambda row: (row["marginal_value"] or 0, row["channel"]))
    frontier = {
        "label": "PURE EFFICIENCY FRONTIER / MODEL-OPTIMAL FRONTIER",
        "action": f"Use the official model-optimal frontier for comparison and sensitivity analysis; it is not the executive portfolio recommendation.",
        "why": f"{top['channel']} has the highest next-increment modeled value.",
        "evidence_ids": optimization["applicable_evidence_ids"] + ["M01"],
        "classification": "strategic_inference",
        "executability": "not_executable_without_material_business_inputs",
        "missing_business_inputs": ["Email audience/deliverability capacity", "SMS consent/send-volume capacity", "minimum channel commitments", "concentration policy", "contribution margin for ROI"],
        "limitations": optimization["warnings"],
    }
    result = {"pure_efficiency_frontier": frontier, "evidence_registry_size": len(evidence)}
    if executive_strategy is not None:
        result["cmo_facing_strategy"] = {
            "label": executive_strategy.get("decision_label", "EVIDENCE-WEIGHTED PORTFOLIO"),
            "classification": "data_derived_portfolio_rule",
            "action": "Use the all-channel evidence-weighted portfolio as the CMO-facing planning default; review support and business-capacity limitations before execution.",
            "evidence_weighted_policy": executive_strategy.get("evidence_weighted_policy"),
            "limitations": executive_strategy.get("warnings", []),
        }
    return result


def build_decision_audit(df: pd.DataFrame, model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], discoveries: list[Mapping[str, Any]], planning_month: str) -> dict[str, Any]:
    expected = optimize_allocation(df, model, validation, support, planning_month, "expected_return")
    customer = optimize_allocation(df, model, validation, support, planning_month, "customer_growth")
    resilient = optimize_allocation(df, model, validation, support, planning_month, "resilient_return")
    return {"model_optimal_plan": expected, "expected_return_audit": optimizer_audit(model, validation, support, expected), "resilient_return_audit": {"formula": "marginal revenue per rupee × (1 + channel revenue P10 residual) × model-support multiplier × concentration multiplier", "components": {"uncertainty": "channel-specific P10 empirical temporal residual multiplier", "model_support": "1.0 within support, 0.7 near support edge, 0.0 high extrapolation", "concentration": "1.0 because no concentration policy was supplied"}, "plan": resilient, "marginal_ladder": optimizer_audit(model, validation, support, resilient)["marginal_ladder"], "same_as_expected_return": {row["channel"]: row["spend"] for row in resilient["channels"]} == {row["channel"]: row["spend"] for row in expected["channels"]}}, "customer_growth_plan": customer, "capacity_sensitivity": capacity_sensitivity(df, model, validation, support, planning_month), "full_discovery_evidence": full_discovery_evidence(df, discoveries), "channel_level_validation": channel_level_validation(df)}
