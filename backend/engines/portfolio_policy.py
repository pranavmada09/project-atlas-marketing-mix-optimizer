"""Transparent portfolio-policy constraints layered on the frozen V2 model."""

from __future__ import annotations

from copy import deepcopy
from math import isfinite, log
from typing import Any, Mapping

from engines.v2_analytics import (
    CHANNELS,
    OFFICIAL_MONTHLY_BUDGET,
    OutcomeModel,
    _planning_date,
    _predict_channel_month,
    optimize_allocation,
    recent_mix_allocation,
    recent_mix_baseline,
    simulate_allocation,
)


CONTINUITY_FRACTIONS = (0.05, 0.10, 0.15, 0.20, 0.25, 0.30, 0.40)
# The 10% default is a transparent CMO policy choice from the published
# sensitivity frontier: it is the first material concentration reduction while
# retaining the lowest extrapolation count observed across the tested cases.
DEFAULT_CONTINUITY_FRACTION = 0.10

# Numerical controls only: they do not constrain or weight any allocation.
MARGINAL_PROBE_RUPEES = 1.0
CONVERGENCE_TOLERANCE_RUPEES = 0.01
MAX_PROPORTIONAL_FAIR_ITERATIONS = 100


ROLE_EVIDENCE = {
    "Affiliate": ("scalable_growth_engine", ("F01", "F02", "F06", "M01")),
    "Email": ("efficiency_anchor", ("F01", "F02", "F06", "M01")),
    "Google Display": ("minimum_measurement_presence", ("F02", "F06", "M01")),
    "Google Search": ("intent_capture", ("F02", "F03", "M01")),
    "Influencer": ("controlled_acquisition", ("F01", "F02", "F06", "M01")),
    "Instagram Reels": ("controlled_acquisition", ("F01", "F02", "F06", "M01")),
    "Meta Ads": ("controlled_acquisition", ("F02", "F04", "M01")),
    "Organic Social": ("secondary_acquisition", ("F01", "F02", "F06", "M01")),
    "SMS": ("efficiency_anchor", ("F01", "F02", "F06", "M01")),
    "YouTube": ("minimum_measurement_presence", ("F02", "F06", "M01")),
}


def _portfolio_metrics(scenario: Mapping[str, Any]) -> dict[str, Any]:
    total = float(scenario["total_budget"])
    shares = [float(row["spend"]) / total for row in scenario["channels"]]
    ranked = sorted(shares, reverse=True)
    return {
        "all_channels_funded": all(float(row["spend"]) > 0 for row in scenario["channels"]),
        "funded_channel_count": sum(float(row["spend"]) > 0 for row in scenario["channels"]),
        "email_sms_share_percent": round(sum(float(row["spend"]) for row in scenario["channels"] if row["channel"] in {"Email", "SMS"}) / total * 100, 4),
        "top_1_share_percent": round((ranked[0] if ranked else 0.0) * 100, 4),
        "top_3_share_percent": round(sum(ranked[:3]) * 100, 4),
        "hhi": round(sum(share ** 2 for share in shares), 6),
        "allocations": [
            {
                "channel": row["channel"],
                "recommended_monthly_spend": row["spend"],
                "allocation_percent": row["allocation_percent"],
                "model_support": row["historical_support"]["status"],
            }
            for row in scenario["channels"]
        ],
    }


def _roles(scenario: Mapping[str, Any], continuity_floor: Mapping[str, float]) -> list[dict[str, Any]]:
    records = []
    for row in scenario["channels"]:
        channel = row["channel"]
        role, evidence_ids = ROLE_EVIDENCE[channel]
        marginal_per_rupee = round(float(row["marginal_value"] or 0.0) / 10_000, 8)
        warnings = list(row["warnings"])
        if channel in {"Google Display", "YouTube"}:
            warnings.append("Weak attributed direct-response economics do not measure total or incremental business value.")
        records.append({
            "channel": channel,
            "allocation": row["spend"],
            "allocation_percent": row["allocation_percent"],
            "role": role,
            "reason": (
                f"Continuity floor ₹{continuity_floor[channel]:,.2f}; remaining allocation follows the frozen V2 "
                f"expected-return marginal engine. Next ₹10,000 modeled revenue is ₹{float(row['marginal_value'] or 0.0):,.2f}."
            ),
            "marginal_revenue_per_rupee": marginal_per_rupee,
            "model_support": row["historical_support"],
            "evidence_ids": list(evidence_ids),
            "warnings": warnings,
        })
    return records


def balanced_portfolio(
    df,
    model: OutcomeModel,
    validation: Mapping[str, Any],
    support: Mapping[str, Mapping[str, float]],
    planning_month: str,
    continuity_fraction: float,
    constraints: Mapping[str, Any] | None = None,
    business_inputs: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Apply a recent-mix continuity floor, then use the existing optimizer."""
    if not 0 < float(continuity_fraction) < 1:
        raise ValueError("continuity_fraction must be greater than 0 and less than 1.")
    policy_constraints = deepcopy(dict(constraints or {}))
    excluded = set(policy_constraints.get("excluded", []))
    locked = dict(policy_constraints.get("locked", {}))
    requested_minimum = dict(policy_constraints.get("minimum", {}))
    baseline_allocation = recent_mix_allocation(df)
    continuity_floor = {
        channel: float(continuity_fraction) * baseline_allocation[channel]
        for channel in CHANNELS
    }
    effective_minimum = {}
    for channel in CHANNELS:
        # Explicit CMO exclusions and locks deliberately override the default
        # all-channel policy for a custom portfolio.
        if channel in excluded or channel in locked:
            effective_minimum[channel] = float(requested_minimum.get(channel, 0.0))
        else:
            effective_minimum[channel] = max(
                float(requested_minimum.get(channel, 0.0)),
                continuity_floor[channel],
            )
    policy_constraints["minimum"] = effective_minimum
    scenario = optimize_allocation(
        df,
        model,
        validation,
        support,
        planning_month,
        "expected_return",
        policy_constraints,
        business_inputs,
    )
    scenario["scenario_name"] = f"₹50L balanced portfolio ({float(continuity_fraction) * 100:.0f}% continuity)"
    scenario["objective"] = "expected_return_with_continuity_policy"
    scenario["decision_label"] = "BALANCED PORTFOLIO"
    scenario["strategy"] = "BALANCED_PORTFOLIO"
    scenario["continuity_policy"] = {
        "continuity_fraction": round(float(continuity_fraction), 4),
        "source_strategy": "RECENT_MIX_BASELINE",
        "rule": "minimum_i = continuity_fraction × recent_mix_allocation_i",
        "classification": "portfolio_policy_constraint",
        "not_a_data_finding": True,
        "continuity_floor": {channel: round(value, 2) for channel, value in continuity_floor.items()},
        "custom_overrides": {
            "excluded": sorted(excluded),
            "locked": locked,
            "requested_minimum": requested_minimum,
        },
    }
    scenario["portfolio_metrics"] = _portfolio_metrics(scenario)
    scenario["channel_roles"] = _roles(scenario, continuity_floor)
    scenario["warnings"] = list(scenario["warnings"]) + [
        "Balanced Portfolio continuity floors are a CMO portfolio policy, not a causal or capacity finding."
    ]
    return scenario


def balanced_portfolio_sensitivity(
    df,
    model: OutcomeModel,
    validation: Mapping[str, Any],
    support: Mapping[str, Mapping[str, float]],
    planning_month: str,
    constraints: Mapping[str, Any] | None = None,
    business_inputs: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    baseline = recent_mix_baseline(df, model, validation, support, planning_month)
    frontier = optimize_allocation(df, model, validation, support, planning_month, "expected_return", constraints, business_inputs)
    candidates = []
    for fraction in CONTINUITY_FRACTIONS:
        scenario = balanced_portfolio(
            df, model, validation, support, planning_month, fraction, constraints, business_inputs,
        )
        candidates.append({
            "continuity_fraction": fraction,
            "continuity_percent": round(fraction * 100, 1),
            "scenario": scenario,
            "performance": {
                "expected_attributed_revenue": scenario["projected_attributed_revenue"],
                "roas": scenario["projected_roas"],
                "conversions": scenario["projected_conversions"],
                "new_customers": scenario["projected_new_customers"],
                "cpa": scenario["projected_cpa"],
                "cac": scenario["projected_cac"],
                "revenue_uplift_vs_recent_mix": round(scenario["projected_attributed_revenue"] - baseline["projected_attributed_revenue"], 2),
                "revenue_opportunity_cost_vs_pure_efficiency": round(frontier["projected_attributed_revenue"] - scenario["projected_attributed_revenue"], 2),
                "roas_opportunity_cost_vs_pure_efficiency": round(frontier["projected_roas"] - scenario["projected_roas"], 4),
            },
            "concentration": scenario["portfolio_metrics"],
            "model_support": scenario["model_support"],
            "warnings": scenario["warnings"],
        })
    return {
        "planning_month": planning_month,
        "information_type": "modeled_with_portfolio_policy",
        "policy_notice": "Continuity fractions are policy sensitivity cases, not model findings or executable capacity recommendations.",
        "recent_mix_baseline": baseline,
        "pure_efficiency_frontier": frontier,
        "candidates": candidates,
        "selection_note": "The model reports the trade-off frontier. Selecting a continuity fraction is a portfolio-policy judgment."
    }


def _require_channel_mapping(value: Any, label: str) -> Mapping[str, Any]:
    if value is None:
        return {}
    if not isinstance(value, Mapping):
        raise ValueError(f"{label} must be a channel-to-currency mapping.")
    return value


def _evidence_weighted_bounds(
    support: Mapping[str, Mapping[str, float]],
    planning_month: str,
    constraints: Mapping[str, Any] | None,
    business_inputs: Mapping[str, Any] | None,
) -> tuple[dict[str, float], dict[str, float], set[str], dict[str, float]]:
    """Derive only observed-support and explicit CMO constraint bounds."""
    supplied = dict(constraints or {})
    if "continuity_fraction" in supplied:
        raise ValueError("EVIDENCE_WEIGHTED_PORTFOLIO does not accept continuity_fraction.")
    _, _, days = _planning_date(planning_month)
    minimum = _require_channel_mapping(supplied.get("minimum"), "constraints.minimum")
    maximum = _require_channel_mapping(supplied.get("maximum"), "constraints.maximum")
    locked = _require_channel_mapping(supplied.get("locked"), "constraints.locked")
    excluded = set(supplied.get("excluded", []))
    if not excluded.issubset(CHANNELS):
        raise ValueError("Excluded channels must use official channel names.")
    for mapping in (minimum, maximum, locked):
        if not set(mapping).issubset(CHANNELS):
            raise ValueError("Channel constraints must use official channel names.")
    capacity = _require_channel_mapping((business_inputs or {}).get("channel_capacity"), "business_inputs.channel_capacity")
    if not set(capacity).issubset(CHANNELS):
        raise ValueError("Channel capacity inputs must use official channel names.")
    lower = {channel: float(support[channel]["min"]) * days for channel in CHANNELS}
    upper = {channel: float(support[channel]["p95"]) * days for channel in CHANNELS}
    for channel, value in minimum.items():
        if not isinstance(value, (int, float)) or not isfinite(value) or value < 0:
            raise ValueError("Minimum constraints must be finite non-negative currency values.")
        lower[channel] = max(lower[channel], float(value))
    for channel, value in maximum.items():
        if not isinstance(value, (int, float)) or not isfinite(value) or value < 0:
            raise ValueError("Maximum constraints must be finite non-negative currency values.")
        upper[channel] = min(upper[channel], float(value))
    for channel, value in capacity.items():
        if not isinstance(value, (int, float)) or not isfinite(value) or value < 0:
            raise ValueError("Channel capacities must be finite non-negative monthly currency values.")
        upper[channel] = min(upper[channel], float(value))
    max_share = supplied.get("concentration_max_share")
    if max_share is not None:
        if not isinstance(max_share, (int, float)) or not 0 < float(max_share) <= 1:
            raise ValueError("concentration_max_share must be between 0 and 1.")
        for channel in CHANNELS:
            upper[channel] = min(upper[channel], OFFICIAL_MONTHLY_BUDGET * float(max_share))
    for channel in excluded:
        lower[channel] = upper[channel] = 0.0
    for channel, value in locked.items():
        if not isinstance(value, (int, float)) or not isfinite(value) or value < 0:
            raise ValueError("Locked allocations must be finite non-negative currency values.")
        lower[channel] = upper[channel] = float(value)
    conflicts = [channel for channel in CHANNELS if lower[channel] > upper[channel] + CONVERGENCE_TOLERANCE_RUPEES]
    if conflicts:
        raise ValueError(f"Minimum, maximum, lock, capacity, or observed-support constraints conflict for: {', '.join(conflicts)}.")
    if sum(lower.values()) > OFFICIAL_MONTHLY_BUDGET + CONVERGENCE_TOLERANCE_RUPEES:
        raise ValueError("Observed-support lower bounds and CMO constraints exceed the official ₹50L budget.")
    if sum(upper.values()) < OFFICIAL_MONTHLY_BUDGET - CONVERGENCE_TOLERANCE_RUPEES:
        raise ValueError("Observed-support upper bounds and CMO constraints cannot fund the official ₹50L budget.")
    return lower, upper, excluded, {channel: float(value) for channel, value in capacity.items()}


def _marginal_economic_values(model: OutcomeModel, allocation: Mapping[str, float], planning_month: str) -> dict[str, float]:
    values = {}
    for channel in CHANNELS:
        current = _predict_channel_month(model, channel, float(allocation[channel]), planning_month)["revenue"]
        next_value = _predict_channel_month(
            model, channel, float(allocation[channel]) + MARGINAL_PROBE_RUPEES, planning_month,
        )["revenue"]
        values[channel] = max(0.0, (next_value - current) / MARGINAL_PROBE_RUPEES)
    return values


def _weighted_proportional_fair_solution(
    weights: Mapping[str, float],
    lower: Mapping[str, float],
    upper: Mapping[str, float],
) -> dict[str, float]:
    """Solve max Σ wᵢ log(xᵢ) with empirical/explicit bounds by water-filling."""
    active = [channel for channel in CHANNELS if upper[channel] > 0]
    if any(weights[channel] <= 0 for channel in active):
        raise ValueError("Evidence-weighted allocation requires positive V2 marginal economic values.")
    low_lambda = 1e-15
    high_lambda = max(weights[channel] / max(lower[channel], MARGINAL_PROBE_RUPEES) for channel in active)
    for _ in range(200):
        midpoint = (low_lambda + high_lambda) / 2
        allocation = {
            channel: 0.0 if channel not in active else min(upper[channel], max(lower[channel], weights[channel] / midpoint))
            for channel in CHANNELS
        }
        if sum(allocation.values()) > OFFICIAL_MONTHLY_BUDGET:
            low_lambda = midpoint
        else:
            high_lambda = midpoint
    allocation = {
        channel: 0.0 if channel not in active else min(upper[channel], max(lower[channel], weights[channel] / high_lambda))
        for channel in CHANNELS
    }
    delta = OFFICIAL_MONTHLY_BUDGET - sum(allocation.values())
    if abs(delta) > CONVERGENCE_TOLERANCE_RUPEES:
        candidates = sorted(active, key=lambda channel: (weights[channel], channel), reverse=delta > 0)
        for channel in candidates:
            room = (upper[channel] - allocation[channel]) if delta > 0 else (allocation[channel] - lower[channel])
            adjustment = min(abs(delta), max(0.0, room))
            allocation[channel] += adjustment if delta > 0 else -adjustment
            delta += -adjustment if delta > 0 else adjustment
            if abs(delta) <= CONVERGENCE_TOLERANCE_RUPEES:
                break
    if abs(OFFICIAL_MONTHLY_BUDGET - sum(allocation.values())) > CONVERGENCE_TOLERANCE_RUPEES:
        raise ValueError("Proportional-fair allocation could not reconcile the official budget.")
    return allocation


def _bottom_five_percent_roas(df) -> dict[str, float]:
    values = {}
    for channel in CHANNELS:
        group = df[df["channel"] == channel]
        threshold = float(group["spend"].quantile(.05))
        low_spend = group[group["spend"] <= threshold]
        values[channel] = float(low_spend["revenue"].sum() / low_spend["spend"].sum()) if low_spend["spend"].sum() else 0.0
    return values


def _normalized_weight_comparison(marginal: Mapping[str, float], low_spend_roas: Mapping[str, float]) -> dict[str, Any]:
    marginal_total = sum(marginal.values())
    empirical_total = sum(low_spend_roas.values())
    marginal_rank = {channel: index + 1 for index, channel in enumerate(sorted(CHANNELS, key=lambda channel: (-marginal[channel], channel)))}
    empirical_rank = {channel: index + 1 for index, channel in enumerate(sorted(CHANNELS, key=lambda channel: (-low_spend_roas[channel], channel)))}
    rows = []
    for channel in CHANNELS:
        modeled_share = marginal[channel] / marginal_total * 100 if marginal_total else 0.0
        empirical_share = low_spend_roas[channel] / empirical_total * 100 if empirical_total else 0.0
        rows.append({
            "channel": channel,
            "v2_marginal_economic_value": round(marginal[channel], 8),
            "bottom_5_percent_weighted_roas": round(low_spend_roas[channel], 8),
            "v2_normalized_share_percent": round(modeled_share, 4),
            "empirical_low_spend_normalized_share_percent": round(empirical_share, 4),
            "difference_percentage_points": round(modeled_share - empirical_share, 4),
            "v2_rank": marginal_rank[channel],
            "empirical_low_spend_rank": empirical_rank[channel],
            "rank_consistent": marginal_rank[channel] == empirical_rank[channel],
        })
    largest = max(rows, key=lambda row: (abs(row["difference_percentage_points"]), row["channel"]))
    return {"channels": rows, "largest_weight_disagreement": largest}


def _evidence_weighted_roles(
    scenario: Mapping[str, Any],
    marginal: Mapping[str, float],
    lower: Mapping[str, float],
) -> list[dict[str, Any]]:
    records = []
    for row in scenario["channels"]:
        channel = row["channel"]
        role, evidence_ids = ROLE_EVIDENCE[channel]
        warnings = list(row["warnings"])
        if channel in {"Google Display", "YouTube"}:
            warnings.append("Weak attributed direct-response economics do not measure total or incremental business value.")
        records.append({
            "channel": channel,
            "allocation": row["spend"],
            "allocation_percent": row["allocation_percent"],
            "role": role,
            "reason": (
                f"The proportional-fair objective uses current V2 marginal economic value of ₹{marginal[channel]:.8f} "
                f"per additional ₹1, subject to the observed minimum monthly support bound of ₹{lower[channel]:,.2f}."
            ),
            "marginal_economic_value_per_rupee": round(marginal[channel], 8),
            "model_support": row["historical_support"],
            "evidence_ids": list(evidence_ids),
            "warnings": warnings,
        })
    return records


def evidence_weighted_portfolio(
    df,
    model: OutcomeModel,
    validation: Mapping[str, Any],
    support: Mapping[str, Mapping[str, float]],
    planning_month: str,
    constraints: Mapping[str, Any] | None = None,
    business_inputs: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """Data-derived all-channel allocation using weighted proportional fairness."""
    lower, upper, excluded, capacity = _evidence_weighted_bounds(
        support, planning_month, constraints, business_inputs,
    )
    allocation = dict(lower)
    converged = False
    iterations = []
    for iteration in range(1, MAX_PROPORTIONAL_FAIR_ITERATIONS + 1):
        marginal = _marginal_economic_values(model, allocation, planning_month)
        candidate = _weighted_proportional_fair_solution(marginal, lower, upper)
        max_change = max(abs(candidate[channel] - allocation[channel]) for channel in CHANNELS)
        objective = sum(marginal[channel] * log(candidate[channel]) for channel in CHANNELS if candidate[channel] > 0)
        iterations.append({"iteration": iteration, "max_allocation_change_rupees": round(max_change, 6), "objective": round(objective, 6)})
        allocation = candidate
        if max_change <= CONVERGENCE_TOLERANCE_RUPEES:
            converged = True
            break
    if not converged:
        raise ValueError("Evidence-weighted proportional-fair allocation did not converge within the documented iteration limit.")
    final_marginal = _marginal_economic_values(model, allocation, planning_month)
    scenario = simulate_allocation(
        df, model, validation, support, allocation, planning_month,
        "₹50L evidence-weighted portfolio", business_inputs,
        ("F01", "F02", "F03", "F04", "F05", "F06", "F07", "M01"),
    )
    lower_by_channel = {
        channel: {
            "historical_min_daily_spend": round(float(support[channel]["min"]), 2),
            "minimum_supported_monthly_spend": round(lower[channel], 2),
            "support_upper_monthly_spend_p95": round(upper[channel], 2),
        }
        for channel in CHANNELS
    }
    for row in scenario["channels"]:
        row["marginal_economic_value_per_rupee"] = round(final_marginal[row["channel"]], 8)
    baseline = recent_mix_baseline(df, model, validation, support, planning_month)
    frontier = optimize_allocation(df, model, validation, support, planning_month, "expected_return")
    low_spend_roas = _bottom_five_percent_roas(df)
    scenario["strategy"] = "EVIDENCE_WEIGHTED_PORTFOLIO"
    scenario["decision_label"] = "EVIDENCE-WEIGHTED PORTFOLIO"
    scenario["objective"] = "sum(marginal_economic_value_i * log(monthly_spend_i))"
    scenario["evidence_weighted_policy"] = {
        "classification": "data_derived_portfolio_rule",
        "objective": "maximize Σ marginal_economic_value_i × log(monthly_spend_i)",
        "marginal_measurement": "Current V2 modeled next-₹1 attributed-revenue derivative at the converged allocation.",
        "marginal_probe_rupees": MARGINAL_PROBE_RUPEES,
        "convergence_tolerance_rupees": CONVERGENCE_TOLERANCE_RUPEES,
        "max_iterations": MAX_PROPORTIONAL_FAIR_ITERATIONS,
        "iterations": iterations,
        "converged": converged,
        "observed_support_bounds": lower_by_channel,
        "historical_support_is_not_business_capacity": True,
        "excluded_channels": sorted(excluded),
        "channel_capacity_inputs": capacity,
    }
    scenario["portfolio_metrics"] = _portfolio_metrics(scenario)
    scenario["channel_roles"] = _evidence_weighted_roles(scenario, final_marginal, lower)
    scenario["low_spend_empirical_robustness"] = _normalized_weight_comparison(final_marginal, low_spend_roas)
    periods = max(int(df["date"].dt.to_period("M").nunique()), 1)
    scenario["historical_budget_context"] = {
        "historical_average_monthly_portfolio_spend": round(float(df["spend"].sum()) / periods, 2),
        "official_monthly_budget": OFFICIAL_MONTHLY_BUDGET,
        "official_budget_as_percent_of_historical_average_monthly_spend": round(OFFICIAL_MONTHLY_BUDGET / (float(df["spend"].sum()) / periods) * 100, 4),
    }
    scenario["comparison"] = {
        "revenue_uplift_vs_recent_mix": round(scenario["projected_attributed_revenue"] - baseline["projected_attributed_revenue"], 2),
        "revenue_opportunity_cost_vs_pure_efficiency": round(frontier["projected_attributed_revenue"] - scenario["projected_attributed_revenue"], 2),
        "roas_opportunity_cost_vs_pure_efficiency": round(frontier["projected_roas"] - scenario["projected_roas"], 4),
        "recent_mix": baseline,
        "pure_efficiency_frontier": frontier,
    }
    scenario["warnings"] = list(scenario["warnings"]) + [
        "Evidence-weighted proportional fairness is an allocation rule, not a business-capacity or causal-incrementality claim."
    ]
    return scenario
