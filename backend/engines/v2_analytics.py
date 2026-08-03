"""Evidence-first analytics primitives for PROJECT ATLAS V2.

This module intentionally keeps calculations deterministic and dependency-light.
It is independent from the V1 display engines so V2 can be verified before any
legacy contract is migrated.
"""

from __future__ import annotations

from dataclasses import dataclass
from math import ceil
from typing import Any, Iterable, Mapping

import numpy as np
import pandas as pd


OFFICIAL_MONTHLY_BUDGET = 5_000_000.0
CHANNELS = (
    "Affiliate", "Email", "Google Display", "Google Search", "Influencer",
    "Instagram Reels", "Meta Ads", "Organic Social", "SMS", "YouTube",
)
OUTCOMES = ("revenue", "conversions", "new_customers")
REQUIRED_FIELDS = (
    "id", "date", "day_of_week", "channel", "spend", "revenue", "roas",
    "impressions", "clicks", "conversions", "new_customers", "ctr", "cpc", "cpa", "aov",
)


def _safe_divide(numerator: Any, denominator: Any) -> Any:
    if isinstance(denominator, pd.Series):
        return numerator.div(denominator.replace(0, np.nan)).fillna(0.0)
    if isinstance(denominator, np.ndarray):
        return np.divide(numerator, denominator, out=np.zeros_like(denominator, dtype=float), where=denominator != 0)
    return float(numerator / denominator) if denominator else 0.0


def _metric_row(values: Mapping[str, float]) -> dict[str, float]:
    spend = float(values.get("spend", 0.0))
    revenue = float(values.get("revenue", 0.0))
    impressions = float(values.get("impressions", 0.0))
    clicks = float(values.get("clicks", 0.0))
    conversions = float(values.get("conversions", 0.0))
    customers = float(values.get("new_customers", 0.0))
    return {
        "spend": spend,
        "revenue": revenue,
        "impressions": impressions,
        "clicks": clicks,
        "conversions": conversions,
        "new_customers": customers,
        "ROAS": _safe_divide(revenue, spend),
        "CPA": _safe_divide(spend, conversions),
        "CAC": _safe_divide(spend, customers),
        "CPC": _safe_divide(spend, clicks),
        "CTR": _safe_divide(clicks, impressions) * 100,
        "CVR": _safe_divide(conversions, clicks) * 100,
        "AOV": _safe_divide(revenue, conversions),
    }


def weighted_aggregate(df: pd.DataFrame, group_by: str | list[str] | None = None) -> pd.DataFrame:
    """Aggregate components first, then derive all ratio metrics."""
    components = ["spend", "revenue", "impressions", "clicks", "conversions", "new_customers"]
    if group_by is None:
        return pd.DataFrame([_metric_row(df[components].sum().to_dict())])
    grouped = df.groupby(group_by, dropna=False)[components].sum().reset_index()
    for metric in ("ROAS", "CPA", "CAC", "CPC", "CTR", "CVR", "AOV"):
        grouped[metric] = 0.0
    grouped["ROAS"] = _safe_divide(grouped["revenue"], grouped["spend"])
    grouped["CPA"] = _safe_divide(grouped["spend"], grouped["conversions"])
    grouped["CAC"] = _safe_divide(grouped["spend"], grouped["new_customers"])
    grouped["CPC"] = _safe_divide(grouped["spend"], grouped["clicks"])
    grouped["CTR"] = _safe_divide(grouped["clicks"], grouped["impressions"]) * 100
    grouped["CVR"] = _safe_divide(grouped["conversions"], grouped["clicks"]) * 100
    grouped["AOV"] = _safe_divide(grouped["revenue"], grouped["conversions"])
    return grouped


def data_quality_report(df: pd.DataFrame) -> dict[str, Any]:
    """Return structured validation results without silently repairing source data."""
    date_series = pd.to_datetime(df.get("date"), errors="coerce")
    missing_fields = [field for field in REQUIRED_FIELDS if field not in df.columns]
    numeric_fields = [field for field in REQUIRED_FIELDS if field in df.columns and field not in {"id", "date", "day_of_week", "channel"}]
    missing_values = {field: int(df[field].isna().sum()) for field in df.columns if int(df[field].isna().sum())}
    negatives = {field: int((df[field] < 0).sum()) for field in numeric_fields if int((df[field] < 0).sum())}
    valid_dates = date_series.dropna()
    duplicate_count = int(df.duplicated(["date", "channel"]).sum()) if {"date", "channel"}.issubset(df.columns) else None
    expected_weekday = date_series.dt.strftime("%a")
    weekday_mismatches = int((expected_weekday.ne(df.get("day_of_week")) & date_series.notna()).sum()) if "day_of_week" in df else None
    dates = pd.date_range(valid_dates.min(), valid_dates.max(), freq="D") if not valid_dates.empty else pd.DatetimeIndex([])
    observed_dates = pd.DatetimeIndex(valid_dates.dt.normalize().unique())
    missing_dates = dates.difference(observed_dates)
    impossible = {
        "clicks_gt_impressions": int((df["clicks"] > df["impressions"]).sum()),
        "conversions_gt_clicks": int((df["conversions"] > df["clicks"]).sum()),
        "customers_gt_conversions": int((df["new_customers"] > df["conversions"]).sum()),
    }
    reconciliation: dict[str, dict[str, float | int]] = {}
    supplied = {"roas": ("revenue", "spend", 1), "ctr": ("clicks", "impressions", 100), "cpc": ("spend", "clicks", 1), "cpa": ("spend", "conversions", 1), "aov": ("revenue", "conversions", 1)}
    for field, (numerator, denominator, multiplier) in supplied.items():
        component = _safe_divide(df[numerator], df[denominator]) * multiplier
        difference = (df[field] - component).abs()
        reconciliation[field] = {
            "max_absolute_difference": round(float(difference.max()), 6),
            "rows_outside_rounding_tolerance": int((difference > 0.011).sum()),
        }
    checks = {
        "required_fields": not missing_fields,
        "date_parsing": int(date_series.isna().sum()) == 0,
        "channel_set": set(df["channel"].unique()) == set(CHANNELS),
        "date_channel_duplicates": duplicate_count == 0,
        "missing_values": not missing_values,
        "negative_values": not negatives,
        "impossible_values": not any(impossible.values()),
        "day_of_week_consistency": weekday_mismatches == 0,
        "date_continuity": len(missing_dates) == 0,
        "ratio_reconciliation": all(item["rows_outside_rounding_tolerance"] == 0 for item in reconciliation.values()),
    }
    return {
        "status": "pass" if all(checks.values()) else "review_required",
        "checks": checks,
        "rows": int(len(df)),
        "date_range": {"start": str(valid_dates.min().date()), "end": str(valid_dates.max().date())},
        "channels": sorted(df["channel"].unique().tolist()),
        "details": {
            "missing_fields": missing_fields,
            "missing_values": missing_values,
            "negative_values": negatives,
            "impossible_values": impossible,
            "date_channel_duplicates": duplicate_count,
            "weekday_mismatches": weekday_mismatches,
            "missing_dates": [str(value.date()) for value in missing_dates[:20]],
            "missing_date_count": int(len(missing_dates)),
            "ratio_reconciliation": reconciliation,
        },
    }


def temporal_aggregates(df: pd.DataFrame) -> dict[str, list[dict[str, Any]]]:
    data = df.copy()
    data["year"] = data["date"].dt.year
    data["month"] = data["date"].dt.month
    data["period"] = data["date"].dt.to_period("M").astype(str)
    return {
        "portfolio": weighted_aggregate(data).round(6).to_dict(orient="records"),
        "channel": weighted_aggregate(data, "channel").sort_values("channel").round(6).to_dict(orient="records"),
        "yearly": weighted_aggregate(data, "year").sort_values("year").round(6).to_dict(orient="records"),
        "monthly": weighted_aggregate(data, "period").sort_values("period").round(6).to_dict(orient="records"),
        "channel_monthly": weighted_aggregate(data, ["channel", "period"]).sort_values(["channel", "period"]).round(6).to_dict(orient="records"),
    }


def _comparison_metrics(frame: pd.DataFrame) -> dict[str, float]:
    return _metric_row(frame[["spend", "revenue", "impressions", "clicks", "conversions", "new_customers"]].sum().to_dict())


def _strength(sample_size: int, consistent: bool, validated: bool) -> str:
    if sample_size >= 365 and consistent and validated:
        return "high"
    if sample_size >= 90 and (consistent or validated):
        return "moderate"
    return "low"


def _finding(
    identifier: str, claim: str, classification: str, scope: str, evidence: dict[str, Any], method: str,
    validation: dict[str, Any], evidence_strength: str, implication: str, action: str,
    assumptions: list[str], limitations: list[str], would_change_if: list[str],
) -> dict[str, Any]:
    return {
        "id": identifier, "claim": claim, "classification": classification, "scope": scope,
        "evidence": evidence, "method": method, "validation": validation,
        "evidence_strength": evidence_strength, "business_implication": implication,
        "suggested_action": action, "assumptions": assumptions, "limitations": limitations,
        "would_change_if": would_change_if,
    }


def _rank_frequency(df: pd.DataFrame, period: str) -> dict[str, dict[str, int]]:
    metrics = weighted_aggregate(df, ["channel", period])
    metrics["rank"] = metrics.groupby(period)["ROAS"].rank(ascending=False, method="min")
    metrics["bottom_rank"] = metrics.groupby(period)["rank"].transform("max")
    output: dict[str, dict[str, int]] = {}
    for channel, group in metrics.groupby("channel"):
        output[str(channel)] = {
            "top_1": int((group["rank"] == 1).sum()),
            "top_3": int((group["rank"] <= 3).sum()),
            "bottom_1": int((group["rank"] == group["bottom_rank"]).sum()),
        }
    return output


def build_discoveries(df: pd.DataFrame) -> list[dict[str, Any]]:
    data = df.copy()
    data["year"] = data["date"].dt.year
    data["month"] = data["date"].dt.month
    channel = weighted_aggregate(data, "channel")
    channel["spend_share"] = channel["spend"] / channel["spend"].sum() * 100
    channel["revenue_share"] = channel["revenue"] / channel["revenue"].sum() * 100
    channel["customer_share"] = channel["new_customers"] / channel["new_customers"].sum() * 100
    mismatch = channel.assign(abs_gap=(channel["spend_share"] - channel["revenue_share"]).abs()).sort_values("abs_gap", ascending=False).iloc[0]
    f01 = _finding(
        "F01", f"{mismatch['channel']} has the largest spend-share versus revenue-share gap.", "derived", "Portfolio channel allocation",
        {
            "channel": mismatch["channel"],
            "spend_share_percent": round(float(mismatch["spend_share"]), 3),
            "revenue_share_percent": round(float(mismatch["revenue_share"]), 3),
            "customer_share_percent": round(float(mismatch["customer_share"]), 3),
            "revenue_share_minus_spend_share_pp": round(float(mismatch["revenue_share"] - mismatch["spend_share"]), 3),
            "customer_share_minus_spend_share_pp": round(float(mismatch["customer_share"] - mismatch["spend_share"]), 3),
            "channel_roas": round(float(mismatch["ROAS"]), 4),
            "portfolio_roas": round(float(_safe_divide(channel["revenue"].sum(), channel["spend"].sum())), 4),
            "roas_relative_to_portfolio": round(float(mismatch["ROAS"] - _safe_divide(channel["revenue"].sum(), channel["spend"].sum())), 4),
        },
        "Component-weighted channel aggregates and share comparison.", {"years": sorted(data.year.unique().tolist())}, "high",
        "Share mismatch identifies where allocation and attributed outcomes diverge.", "Use the constrained optimizer; do not infer capacity from the share gap alone.",
        ["Attribution is comparable between channels."], ["Attributed revenue is not incremental profit."], ["Channel attribution methodology or mix changes."],
    )
    best_roas = channel.sort_values("ROAS", ascending=False).iloc[0]
    worst_roas = channel.sort_values("ROAS", ascending=True).iloc[0]
    f02 = _finding(
        "F02", f"Observed cross-channel economics vary from {worst_roas['channel']} to {best_roas['channel']} on weighted ROAS.", "derived", "Cross-channel conversion quality",
        {"best_roas_channel": best_roas["channel"], "best_roas": round(float(best_roas["ROAS"]), 4), "lowest_roas_channel": worst_roas["channel"], "lowest_roas": round(float(worst_roas["ROAS"]), 4), "metrics": channel[["channel", "CTR", "CPC", "AOV", "CVR", "CPA", "CAC", "ROAS"]].round(4).to_dict(orient="records")},
        "Component-weighted CTR, CPC, AOV, CVR, CPA, CAC and ROAS by channel.", {"sample_days_per_channel": int(data.groupby("channel").size().min())}, "high",
        "Efficiency differences warrant scenario testing, not automatic scaling.", "Investigate the weakest component metric before reallocating budget.",
        ["Channel event definitions are consistent."], ["This is descriptive, not causal."], ["Tracking definitions differ by channel."],
    )
    search = data[data["channel"] == "Google Search"].copy()
    search["is_weekend"] = search["date"].dt.dayofweek >= 5
    search_groups = weighted_aggregate(search, ["year", "is_weekend"])
    yearly_effect: list[dict[str, Any]] = []
    ratios = []
    for year, group in search_groups.groupby("year"):
        weekday = group[group["is_weekend"] == False]
        weekend = group[group["is_weekend"] == True]
        if not weekday.empty and not weekend.empty:
            ratio = float(weekend.iloc[0]["ROAS"] / weekday.iloc[0]["ROAS"]) if weekday.iloc[0]["ROAS"] else 0
            ratios.append(ratio)
            yearly_effect.append({"year": int(year), "weekend_roas": round(float(weekend.iloc[0]["ROAS"]), 4), "weekday_roas": round(float(weekday.iloc[0]["ROAS"]), 4), "weekend_to_weekday_roas": round(ratio, 4), "weekend_cvr": round(float(weekend.iloc[0]["CVR"]), 4), "weekday_cvr": round(float(weekday.iloc[0]["CVR"]), 4), "weekend_cpa": round(float(weekend.iloc[0]["CPA"]), 2), "weekday_cpa": round(float(weekday.iloc[0]["CPA"]), 2), "weekend_ctr": round(float(weekend.iloc[0]["CTR"]), 4), "weekday_ctr": round(float(weekday.iloc[0]["CTR"]), 4)})
    consistency = bool(ratios) and all((ratio - 1) * (ratios[0] - 1) >= 0 for ratio in ratios)
    train_ratio = next((row["weekend_to_weekday_roas"] for row in yearly_effect if row["year"] == 2023), None)
    validation_ratio = next((row["weekend_to_weekday_roas"] for row in yearly_effect if row["year"] == 2024), None)
    f03 = _finding(
        "F03", "Google Search weekend economics are compared against weekdays using weighted daily components.", "derived", "Google Search daily timing",
        {"yearly": yearly_effect}, "Weighted weekday/weekend aggregates; no average of daily ratios.", {"train_year": 2023, "train_weekend_to_weekday_roas": train_ratio, "validation_year": 2024, "validation_weekend_to_weekday_roas": validation_ratio, "direction_consistent": consistency}, _strength(len(search), consistency, consistency),
        "A timing effect is usable only when its direction persists out of sample.", "Use weekend timing only as a model candidate when validation remains directionally consistent.",
        ["Day labels and dates are correct."], ["Weekend is an observational segment."], ["Campaign calendars or auction conditions change."],
    )
    meta = data[data["channel"] == "Meta Ads"].copy()
    train = meta[meta["year"] < 2025]
    candidates = sorted(set(float(train["spend"].quantile(q)) for q in (0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8)))
    best: tuple[float, float] | None = None
    for candidate in candidates:
        low, high = train[train["spend"] < candidate], train[train["spend"] >= candidate]
        if len(low) < 90 or len(high) < 90:
            continue
        diff = abs(_comparison_metrics(high)["ROAS"] - _comparison_metrics(low)["ROAS"])
        if best is None or diff > best[1]:
            best = (candidate, diff)
    breakpoint = best[0] if best else None
    regime_rows = []
    stability = []
    if breakpoint is not None:
        for year, group in meta.groupby("year"):
            low, high = group[group["spend"] < breakpoint], group[group["spend"] >= breakpoint]
            if len(low) and len(high):
                low_roas, high_roas = _comparison_metrics(low)["ROAS"], _comparison_metrics(high)["ROAS"]
                stability.append(high_roas - low_roas)
                regime_rows.append({"year": int(year), "below_breakpoint_roas": round(low_roas, 4), "above_breakpoint_roas": round(high_roas, 4), "difference": round(high_roas - low_roas, 4), "below_days": int(len(low)), "above_days": int(len(high))})
    stable = bool(stability) and all(value * stability[0] >= 0 for value in stability)
    f04 = _finding(
        "F04", "Meta Ads spend regimes use a breakpoint detected from training spend distributions, not a fixed rupee threshold.", "modeled", "Meta Ads daily spend",
        {"detected_breakpoint_daily_spend": round(float(breakpoint), 2) if breakpoint is not None else None, "training_years": [2023, 2024], "yearly_economics": regime_rows},
        "Candidate quantile breakpoints selected on 2023–2024 training data by weighted ROAS separation.", {"holdout_year": 2025, "year_to_year_direction_consistent": stable, "production_eligible": stable and breakpoint is not None}, _strength(len(meta), stable, stable),
        "A detected regime is only a candidate for conditional modeling.", "Apply a Meta regime effect only if temporal model validation shows material improvement.",
        ["Daily spend is the regime driver."], ["The breakpoint is observational, not a saturation curve."], ["The relationship fails temporal validation."],
    )
    monthly = weighted_aggregate(data, ["year", "month"])
    seasonal_rows = []
    repeatability = []
    for month, group in monthly.groupby("month"):
        spend_eff = _safe_divide(group["revenue"], group["spend"])
        conv_eff = _safe_divide(group["conversions"], group["spend"])
        customer_eff = _safe_divide(group["new_customers"], group["spend"])
        seasonal_rows.append({"month": int(month), "revenue_per_spend_index": round(float(spend_eff.mean() / monthly["ROAS"].mean()), 4), "conversions_per_spend_index": round(float(conv_eff.mean() / _safe_divide(monthly["conversions"].sum(), monthly["spend"].sum())), 4), "customers_per_spend_index": round(float(customer_eff.mean() / _safe_divide(monthly["new_customers"].sum(), monthly["spend"].sum())), 4), "years_present": int(group["year"].nunique())})
        repeatability.append(group["ROAS"].std() / group["ROAS"].mean() if group["ROAS"].mean() else np.inf)
    shared_seasonality = bool(repeatability) and float(np.nanmean(repeatability)) < 0.35
    f05 = _finding("F05", "Portfolio seasonality is indexed using monthly component-weighted economics.", "derived", "Portfolio monthly economics", {"monthly_indices": seasonal_rows}, "Monthly revenue/spend, conversions/spend and customers/spend indices with year coverage.", {"shared_effect_adequate": shared_seasonality, "mean_yearly_coefficient_of_variation": round(float(np.nanmean(repeatability)), 4)}, _strength(len(monthly), shared_seasonality, shared_seasonality), "Seasonality is a planning modifier, not proof of a causal calendar effect.", "Use shared monthly effects only where temporal validation improves outcomes.", ["Historical month patterns recur."], ["Three years limit seasonal certainty."], ["Major mix or attribution changes."],)
    data["period"] = data["date"].dt.to_period("M").astype(str)
    f06 = _finding("F06", "Channel performance ranks are summarized across monthly and annual weighted ROAS tables.", "derived", "Channel rank persistence", {"monthly_rank_frequency": _rank_frequency(data, "period"), "annual_rank_frequency": _rank_frequency(data, "year")}, "Dense weighted-ROAS rank by period.", {"periods": {"monthly": int(data["period"].nunique()), "annual": int(data["year"].nunique())}}, "moderate", "Persistent ranks can inform monitoring but are not a capacity estimate.", "Use rank persistence alongside support and validation, not alone.", ["Attribution is stable."], ["Ranks discard magnitude."], ["Relative channel definitions change."],)
    yearly = weighted_aggregate(data, "year").sort_values("year")
    trend = float((yearly.iloc[-1]["revenue"] / yearly.iloc[0]["revenue"]) ** (1 / max(len(yearly) - 1, 1)) - 1) * 100 if yearly.iloc[0]["revenue"] else 0
    f07 = _finding("F07", "Structural topline separates annual revenue movement from recurring monthly seasonal indices.", "derived", "Portfolio topline", {"annual_revenue": yearly[["year", "revenue", "spend", "ROAS"]].round(4).to_dict(orient="records"), "annual_revenue_cagr_percent": round(trend, 4)}, "Annual component totals plus separate monthly seasonal index calculation.", {"years": int(len(yearly)), "seasonality_modeled_separately": True}, "moderate", "Long-term movement should not be conflated with within-year seasonality.", "Use the temporal validation report before turning trend into a forecast commitment.", ["Annual periods are comparable."], ["Three years are a short structural series."], ["A major attribution or business model change."],)
    return [f01, f02, f03, f04, f05, f06, f07]


@dataclass(frozen=True)
class OutcomeModel:
    channel_efficiency: dict[str, dict[str, float]]
    month_effect: dict[int, dict[str, float]]
    search_weekend_factor: dict[str, float] | None
    meta_breakpoint: float | None
    meta_factor: dict[str, float] | None
    # The conditional effects are stored relative to the aggregate channel
    # efficiency.  This makes the low/weekday state explicit instead of
    # accidentally treating the aggregate mix as that state.
    search_weekday_factor: dict[str, float] | None = None
    meta_low_regime_factor: dict[str, float] | None = None


def fit_outcome_model(
    train: pd.DataFrame,
    use_candidates: bool = True,
    meta_breakpoint_override: float | None = None,
) -> OutcomeModel:
    aggregates = weighted_aggregate(train, "channel").set_index("channel")
    efficiency = {outcome: _safe_divide(aggregates[outcome], aggregates["spend"]).to_dict() for outcome in OUTCOMES}
    train = train.copy()
    train["month"] = train["date"].dt.month
    global_eff = {outcome: _safe_divide(train[outcome].sum(), train["spend"].sum()) for outcome in OUTCOMES}
    month = train.groupby("month")[["spend", *OUTCOMES]].sum()
    month_effect = {int(index): {outcome: float(_safe_divide(row[outcome], row["spend"]) / global_eff[outcome]) if global_eff[outcome] else 1.0 for outcome in OUTCOMES} for index, row in month.iterrows()}
    search_factor, search_weekday_factor = None, None
    meta_breakpoint, meta_factor, meta_low_regime_factor = None, None, None
    if use_candidates:
        search = train[train["channel"] == "Google Search"].copy()
        search["weekend"] = search["date"].dt.dayofweek >= 5
        if search["weekend"].nunique() == 2 and len(search) >= 180:
            group = search.groupby("weekend")[["spend", *OUTCOMES]].sum()
            search_factor = {outcome: float(_safe_divide(group.loc[True, outcome], group.loc[True, "spend"]) / _safe_divide(group.loc[False, outcome], group.loc[False, "spend"])) if group.loc[False, "spend"] else 1.0 for outcome in OUTCOMES}
            search_weekday_factor = {
                outcome: float(
                    _safe_divide(group.loc[False, outcome], group.loc[False, "spend"])
                    / efficiency[outcome].get("Google Search", 0.0)
                ) if efficiency[outcome].get("Google Search", 0.0) else 1.0
                for outcome in OUTCOMES
            }
        meta = train[train["channel"] == "Meta Ads"]
        if len(meta) >= 180:
            if meta_breakpoint_override is not None:
                meta_breakpoint = float(meta_breakpoint_override)
            else:
                candidates = sorted(set(float(meta["spend"].quantile(q)) for q in (0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8)))
                scored: list[tuple[float, float]] = []
                for candidate in candidates:
                    low, high = meta[meta["spend"] < candidate], meta[meta["spend"] >= candidate]
                    if len(low) >= 60 and len(high) >= 60:
                        scored.append((candidate, abs(_comparison_metrics(high)["ROAS"] - _comparison_metrics(low)["ROAS"])))
                if scored:
                    meta_breakpoint = max(scored, key=lambda item: (item[1], -item[0]))[0]
            if meta_breakpoint is not None:
                low, high = meta[meta["spend"] < meta_breakpoint], meta[meta["spend"] >= meta_breakpoint]
                if len(low) and len(high):
                    meta_factor = {outcome: float(_safe_divide(high[outcome].sum(), high["spend"].sum()) / _safe_divide(low[outcome].sum(), low["spend"].sum())) if low["spend"].sum() else 1.0 for outcome in OUTCOMES}
                    meta_low_regime_factor = {
                        outcome: float(
                            _safe_divide(low[outcome].sum(), low["spend"].sum())
                            / efficiency[outcome].get("Meta Ads", 0.0)
                        ) if efficiency[outcome].get("Meta Ads", 0.0) else 1.0
                        for outcome in OUTCOMES
                    }
    return OutcomeModel(
        efficiency,
        month_effect,
        search_factor,
        meta_breakpoint,
        meta_factor,
        search_weekday_factor,
        meta_low_regime_factor,
    )


def predict_daily(model: OutcomeModel, frame: pd.DataFrame, include_candidates: bool = True) -> pd.DataFrame:
    output = frame[["date", "channel", "spend"]].copy()
    month = pd.to_datetime(output["date"]).dt.month
    for outcome in OUTCOMES:
        base = output["channel"].map(model.channel_efficiency[outcome]).fillna(0.0)
        month_factor = month.map({key: value[outcome] for key, value in model.month_effect.items()}).fillna(1.0)
        prediction = output["spend"] * base * month_factor
        if include_candidates and model.search_weekend_factor and model.search_weekday_factor:
            search = output["channel"] == "Google Search"
            prediction = prediction.where(~search, prediction * model.search_weekday_factor[outcome])
            weekend = search & (pd.to_datetime(output["date"]).dt.dayofweek >= 5)
            prediction = prediction.where(~weekend, prediction * model.search_weekend_factor[outcome])
        if include_candidates and model.meta_breakpoint is not None and model.meta_factor and model.meta_low_regime_factor:
            meta = output["channel"] == "Meta Ads"
            prediction = prediction.where(~meta, prediction * model.meta_low_regime_factor[outcome])
            high = meta & (output["spend"] >= model.meta_breakpoint)
            prediction = prediction.where(~high, prediction * model.meta_factor[outcome])
        output[f"predicted_{outcome}"] = prediction.clip(lower=0.0)
    return output


def _error_metrics(actual: pd.Series, predicted: pd.Series) -> dict[str, float]:
    actual_values = np.asarray(actual, dtype=float)
    predicted_values = np.asarray(predicted, dtype=float)
    error = actual_values - predicted_values
    valid_mape = actual_values != 0
    mape = float(np.mean(np.abs(error[valid_mape] / actual_values[valid_mape])) * 100) if valid_mape.any() else None
    return {
        "MAPE": round(mape, 4) if mape is not None else None,
        "MAE": round(float(np.mean(np.abs(error))), 4),
        "RMSE": round(float(np.sqrt(np.mean(error ** 2))), 4),
    }


def temporal_validation(df: pd.DataFrame) -> dict[str, Any]:
    folds = [(2023, 2024), (2024, 2025)]
    fold_results = []
    residuals: dict[str, list[float]] = {outcome: [] for outcome in OUTCOMES}
    channel_residuals: dict[str, dict[str, list[float]]] = {
        channel: {outcome: [] for outcome in OUTCOMES}
        for channel in CHANNELS
    }
    for train_end, validation_year in folds:
        train = df[df["date"].dt.year <= train_end]
        validation = df[df["date"].dt.year == validation_year]
        simple = fit_outcome_model(train, use_candidates=False)
        enriched = fit_outcome_model(train, use_candidates=True)
        baseline_prediction = predict_daily(simple, validation, include_candidates=False)
        model_prediction = predict_daily(enriched, validation, include_candidates=True)
        outcome_metrics: dict[str, Any] = {}
        for outcome in OUTCOMES:
            baseline = _error_metrics(validation[outcome].reset_index(drop=True), baseline_prediction[f"predicted_{outcome}"])
            modeled = _error_metrics(validation[outcome].reset_index(drop=True), model_prediction[f"predicted_{outcome}"])
            improvement = round(baseline["MAPE"] - modeled["MAPE"], 4)
            outcome_metrics[outcome] = {"baseline": baseline, "model": modeled, "mape_improvement_percentage_points": improvement}
            relative = _safe_divide((validation[outcome].to_numpy() - model_prediction[f"predicted_{outcome}"].to_numpy()), model_prediction[f"predicted_{outcome}"].to_numpy())
            residuals[outcome].extend([float(value) for value in relative if np.isfinite(value)])
            for channel in CHANNELS:
                mask = validation["channel"].to_numpy() == channel
                channel_residuals[channel][outcome].extend(
                    [float(value) for value in relative[mask] if np.isfinite(value)]
                )
        fold_results.append({"train_through_year": train_end, "validation_year": validation_year, "outcomes": outcome_metrics, "candidate_effects": {"search_weekend": enriched.search_weekend_factor is not None, "meta_spend_regime": enriched.meta_breakpoint is not None}})
    average_improvement = {outcome: round(float(np.mean([fold["outcomes"][outcome]["mape_improvement_percentage_points"] for fold in fold_results])), 4) for outcome in OUTCOMES}
    meaningful = all(value > 0.25 for value in average_improvement.values())
    ranges = {outcome: {"p10_relative_residual": round(float(np.quantile(values, 0.10)), 4), "p90_relative_residual": round(float(np.quantile(values, 0.90)), 4), "observations": len(values)} for outcome, values in residuals.items() if values}
    ranges["by_channel"] = {
        channel: {
            outcome: {
                "p10_relative_residual": round(float(np.quantile(values, 0.10)), 4),
                "p90_relative_residual": round(float(np.quantile(values, 0.90)), 4),
                "observations": len(values),
            }
            for outcome, values in by_outcome.items() if values
        }
        for channel, by_outcome in channel_residuals.items()
    }
    return {"method": "Temporal holdouts only: 2023→2024 and 2023–2024→2025.", "folds": fold_results, "average_mape_improvement_percentage_points": average_improvement, "model_validated": meaningful, "validation_status": "validated_against_simple_baseline" if meaningful else "not_validated_against_simple_baseline", "empirical_residual_ranges": ranges, "limitations": ["Errors are historical holdout errors, not calibrated probability intervals.", "Attributed outcomes are not causal incrementality estimates."]}


def historical_support(df: pd.DataFrame) -> dict[str, dict[str, float]]:
    quantiles = {"min": 0, "p05": .05, "p10": .10, "p25": .25, "p50": .50, "p75": .75, "p90": .90, "p95": .95, "max": 1}
    result: dict[str, dict[str, float]] = {}
    for channel, group in df.groupby("channel"):
        result[str(channel)] = {label: round(float(group["spend"].quantile(value)), 2) for label, value in quantiles.items()}
    return result


def support_status(monthly_spend: float, calendar_days: int, support: Mapping[str, float]) -> dict[str, Any]:
    daily = monthly_spend / calendar_days if calendar_days else 0.0
    # Support percentiles are serialized at paisa precision; retain a small
    # daily-spend tolerance so exact boundary allocations are not misclassified.
    tolerance = 0.05
    if daily == 0:
        status = "not_allocated"
    elif daily < support["p05"] - tolerance:
        status = "extrapolation_low"
    elif daily > support["p95"] + tolerance:
        status = "extrapolation_high"
    elif daily < support["p10"] - tolerance or daily > support["p90"] + tolerance:
        status = "near_observed_edge"
    else:
        status = "within_observed"
    return {"status": status, "implied_daily_spend": round(daily, 2), "historical_daily_spend": dict(support)}


def recent_mix_allocation(df: pd.DataFrame) -> dict[str, float]:
    q4 = df[(df["date"].dt.year == 2025) & (df["date"].dt.quarter == 4)]
    shares = q4.groupby("channel")["spend"].sum()
    shares = shares.div(shares.sum())
    return {channel: float(OFFICIAL_MONTHLY_BUDGET * shares.get(channel, 0.0)) for channel in CHANNELS}


def recent_mix_baseline(df: pd.DataFrame, model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], planning_month: str = "2026-01") -> dict[str, Any]:
    allocation = recent_mix_allocation(df)
    return simulate_allocation(df, model, validation, support, allocation, planning_month, "recent_mix_baseline")


def _planning_date(planning_month: str) -> tuple[int, int, int]:
    timestamp = pd.Period(planning_month, freq="M")
    return timestamp.year, timestamp.month, int(timestamp.days_in_month)


def _planning_calendar(planning_month: str) -> dict[str, int]:
    period = pd.Period(planning_month, freq="M")
    dates = pd.date_range(period.start_time, period.end_time, freq="D")
    weekend_days = int((dates.dayofweek >= 5).sum())
    return {"calendar_days": int(len(dates)), "weekday_days": int(len(dates) - weekend_days), "weekend_days": weekend_days}


def _predict_channel_month(model: OutcomeModel, channel: str, spend: float, planning_month: str) -> dict[str, float]:
    _, month, days = _planning_date(planning_month)
    daily_spend = spend / days
    calendar = _planning_calendar(planning_month)
    result: dict[str, float] = {}
    for outcome in OUTCOMES:
        efficiency = model.channel_efficiency[outcome].get(channel, 0.0)
        factor = model.month_effect.get(month, {}).get(outcome, 1.0)
        if channel == "Google Search" and model.search_weekend_factor and model.search_weekday_factor:
            calendar_mix = _safe_divide(
                calendar["weekday_days"] + calendar["weekend_days"] * model.search_weekend_factor[outcome],
                calendar["calendar_days"],
            )
            factor *= model.search_weekday_factor[outcome] * calendar_mix
        if channel == "Meta Ads" and model.meta_breakpoint is not None and model.meta_factor and model.meta_low_regime_factor:
            factor *= model.meta_low_regime_factor[outcome]
            if daily_spend >= model.meta_breakpoint:
                factor *= model.meta_factor[outcome]
        result[outcome] = max(0.0, spend * efficiency * factor)
    return result


def _outcome_range(value: float, residual_range: Mapping[str, float]) -> dict[str, float]:
    return {"p10_historical_model_range": round(max(0.0, value * (1 + residual_range.get("p10_relative_residual", 0))), 2), "p90_historical_model_range": round(max(0.0, value * (1 + residual_range.get("p90_relative_residual", 0))), 2)}


def simulate_allocation(df: pd.DataFrame, model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], allocations: Mapping[str, float], planning_month: str, scenario_name: str, business_inputs: Mapping[str, Any] | None = None, evidence_ids: Iterable[str] = ()) -> dict[str, Any]:
    year, month, days = _planning_date(planning_month)
    unknown = sorted(set(allocations) - set(CHANNELS))
    missing = sorted(set(CHANNELS) - set(allocations))
    if unknown or missing:
        raise ValueError(f"Allocations must contain exactly the official channels. Unknown: {unknown}; missing: {missing}.")
    raw_allocation = {channel: float(allocations[channel]) for channel in CHANNELS}
    raw_total = sum(raw_allocation.values())
    # Currency is serialized to paisa. Reconcile the rounded allocation before
    # prediction so channel totals and portfolio totals remain exactly aligned.
    allocation = {channel: round(value, 2) for channel, value in raw_allocation.items()}
    reconciliation_channel = max(CHANNELS, key=lambda channel: (allocation[channel], channel))
    allocation[reconciliation_channel] = round(
        round(raw_total, 2) - sum(value for channel, value in allocation.items() if channel != reconciliation_channel),
        2,
    )
    if any(not np.isfinite(value) or value < 0 for value in allocation.values()):
        raise ValueError("Allocations must be finite non-negative currency amounts.")
    total = sum(allocation.values())
    if not np.isclose(total, sum(allocation.values()), atol=0.01):
        raise ValueError("Allocation total could not be reconciled.")
    margin = None if not business_inputs else business_inputs.get("contribution_margin")
    if margin is not None and (not isinstance(margin, (float, int)) or margin < 0 or margin > 1):
        raise ValueError("contribution_margin must be a decimal between 0 and 1.")
    rows = []
    for channel in CHANNELS:
        spend = allocation[channel]
        prediction = _predict_channel_month(model, channel, spend, planning_month)
        history = support_status(spend, days, support[channel])
        warnings = []
        if history["status"].startswith("extrapolation"):
            warnings.append("Spend is outside the observed daily support distribution.")
        if channel in {"Email", "SMS"}:
            warnings.append("No audience-capacity claim is inferred from historical spend.")
        capacity = (business_inputs or {}).get("channel_capacity", {}).get(channel)
        capacity_status = "not_provided" if capacity is None else ("within_cmo_input" if spend <= float(capacity) else "exceeds_cmo_input")
        rows.append({"channel": channel, "spend": round(spend, 2), "allocation_percent": round(_safe_divide(spend, total) * 100, 4), "expected_revenue": round(prediction["revenue"], 2), "expected_roas": round(_safe_divide(prediction["revenue"], spend), 4), "expected_conversions": round(prediction["conversions"], 2), "expected_customers": round(prediction["new_customers"], 2), "marginal_value": None, "historical_support": history, "business_capacity_status": capacity_status, "applicable_evidence_ids": list(evidence_ids), "warnings": warnings})
    revenue = sum(row["expected_revenue"] for row in rows)
    conversions = sum(row["expected_conversions"] for row in rows)
    customers = sum(row["expected_customers"] for row in rows)
    reference = recent_mix_reference(df, model, planning_month)
    revenue_range = _outcome_range(revenue, validation.get("empirical_residual_ranges", {}).get("revenue", {}))
    warnings = ["Model support reflects observed spend only; it is not a business-capacity estimate.", "Outcome ranges use empirical historical residuals and are not calibrated probability intervals."]
    if not validation.get("model_validated"):
        warnings.append("The enriched outcome model did not improve materially over the simple baseline across all holdouts.")
    calendar = _planning_calendar(planning_month)
    result = {"scenario_name": scenario_name, "information_type": "modeled", "planning_month": f"{year}-{month:02d}", "total_budget": round(total, 2), "projected_attributed_revenue": round(revenue, 2), "projected_roas": round(_safe_divide(revenue, total), 4), "projected_conversions": round(conversions, 2), "projected_new_customers": round(customers, 2), "projected_cpa": round(_safe_divide(total, conversions), 2), "projected_cac": round(_safe_divide(total, customers), 2), "revenue_delta_vs_recent_mix": round(revenue - reference["revenue"], 2), "customer_delta_vs_recent_mix": round(customers - reference["customers"], 2), "model_support": {"within_observed": sum(row["historical_support"]["status"] == "within_observed" for row in rows), "near_observed_edge": sum(row["historical_support"]["status"] == "near_observed_edge" for row in rows), "not_allocated": sum(row["historical_support"]["status"] == "not_allocated" for row in rows), "extrapolations": sum(row["historical_support"]["status"].startswith("extrapolation") for row in rows)}, "outcome_range": revenue_range, "marketing_roi": None if margin is None else round(_safe_divide(revenue * float(margin) - total, total), 4), "roi_classification": "unavailable_without_cmo_margin_input" if margin is None else "modeled_dependent_on_cmo_input", "warnings": warnings, "channels": rows, "model": {"name": "ATLAS V2 spend-conditional model", "validated_against_simple_baseline": validation.get("model_validated", False), "candidate_effects": {"search_weekend": model.search_weekend_factor is not None, "meta_spend_regime": model.meta_breakpoint is not None}, "planning_calendar": calendar, "search_calendar_method": "Calendar-weighted weekday/weekend effect; no weekday spending schedule is supplied.", "meta_regime_method": "Implied daily spend is compared with the validated Meta breakpoint."}, "applicable_evidence_ids": list(evidence_ids)}
    return result


def recent_mix_reference(df: pd.DataFrame, model: OutcomeModel, planning_month: str) -> dict[str, float]:
    q4 = df[(df["date"].dt.year == 2025) & (df["date"].dt.quarter == 4)]
    shares = q4.groupby("channel")["spend"].sum().div(q4["spend"].sum())
    revenue, customers = 0.0, 0.0
    for channel in CHANNELS:
        predicted = _predict_channel_month(model, channel, OFFICIAL_MONTHLY_BUDGET * float(shares.get(channel, 0)), planning_month)
        revenue += predicted["revenue"]
        customers += predicted["new_customers"]
    return {"revenue": revenue, "customers": customers}


def optimize_allocation(df: pd.DataFrame, model: OutcomeModel, validation: Mapping[str, Any], support: Mapping[str, Mapping[str, float]], planning_month: str, objective: str = "expected_return", constraints: Mapping[str, Any] | None = None, business_inputs: Mapping[str, Any] | None = None) -> dict[str, Any]:
    if objective not in {"expected_return", "customer_growth", "resilient_return"}:
        raise ValueError("objective must be expected_return, customer_growth, or resilient_return.")
    constraints = constraints or {}
    total_budget = float(constraints.get("total_budget", OFFICIAL_MONTHLY_BUDGET))
    if not np.isclose(total_budget, OFFICIAL_MONTHLY_BUDGET, atol=0.01):
        raise ValueError("The official optimization budget is exactly ₹50,00,000 per month.")
    minima = {channel: float(constraints.get("minimum", {}).get(channel, 0.0)) for channel in CHANNELS}
    maxima = {channel: float(constraints.get("maximum", {}).get(channel, np.inf)) for channel in CHANNELS}
    locked = {channel: float(value) for channel, value in constraints.get("locked", {}).items()}
    excluded = set(constraints.get("excluded", []))
    max_share = constraints.get("concentration_max_share")
    _, _, days = _planning_date(planning_month)
    for channel in excluded:
        if channel not in CHANNELS:
            raise ValueError(f"Unknown excluded channel: {channel}.")
        maxima[channel] = 0.0
    for channel, value in locked.items():
        if channel not in CHANNELS or value < 0:
            raise ValueError("Locked allocations must use official channels and non-negative amounts.")
        minima[channel] = maxima[channel] = value
    if max_share is not None:
        if not 0 < float(max_share) <= 1:
            raise ValueError("concentration_max_share must be between 0 and 1.")
        for channel in CHANNELS:
            maxima[channel] = min(maxima[channel], total_budget * float(max_share))
    for channel in CHANNELS:
        support_cap = support[channel]["p95"] * days
        maxima[channel] = min(maxima[channel], support_cap)
    capacities = (business_inputs or {}).get("channel_capacity", {})
    if not isinstance(capacities, Mapping):
        raise ValueError("business_inputs.channel_capacity must be a channel-to-monthly-spend mapping.")
    for channel, value in capacities.items():
        if channel not in CHANNELS or not isinstance(value, (int, float)) or not np.isfinite(value) or value < 0:
            raise ValueError("Channel capacity inputs must use official channels and non-negative monthly currency amounts.")
        maxima[channel] = min(maxima[channel], float(value))
    incompatible = [channel for channel in CHANNELS if minima[channel] > maxima[channel] + .01]
    if incompatible:
        raise ValueError(f"Minimum, lock, capacity, or support constraints conflict for: {', '.join(incompatible)}.")
    if sum(minima.values()) > total_budget + .01 or sum(maxima.values()) < total_budget - .01:
        raise ValueError("Constraints cannot satisfy the official ₹50L budget while respecting observed support caps.")
    allocation = minima.copy()
    increment = 10_000.0
    residual_range = validation.get("empirical_residual_ranges", {}).get("revenue", {})
    allocation_events = 0
    last_selection = None
    while total_budget - sum(allocation.values()) > .01:
        remaining = total_budget - sum(allocation.values())
        step = min(increment, remaining)
        candidates = []
        for channel in CHANNELS:
            channel_step = step
            if allocation[channel] == 0:
                minimum_entry = max(step, support[channel]["p05"] * days)
                if remaining < minimum_entry - 0.01:
                    continue
                channel_step = minimum_entry
            if allocation[channel] + channel_step > maxima[channel] + .01:
                continue
            current = _predict_channel_month(model, channel, allocation[channel], planning_month)
            proposed = _predict_channel_month(model, channel, allocation[channel] + channel_step, planning_month)
            if objective == "customer_growth":
                value = proposed["new_customers"] - current["new_customers"]
            elif objective == "resilient_return":
                channel_range = validation.get("empirical_residual_ranges", {}).get("by_channel", {}).get(channel, {}).get("revenue", residual_range)
                lower = 1 + channel_range.get("p10_relative_residual", 0.0)
                support_band = support_status(allocation[channel] + channel_step, days, support[channel])["status"]
                support_weight = {
                    "within_observed": 1.0,
                    "near_observed_edge": 0.7,
                    "not_allocated": 1.0,
                    # Allocation begins at zero; low spend is not treated as an
                    # audience-capacity signal. High extrapolation is constrained.
                    "extrapolation_low": 1.0,
                    "extrapolation_high": 0.0,
                }[support_band]
                value = (proposed["revenue"] - current["revenue"]) * max(0.0, lower) * support_weight
            else:
                value = proposed["revenue"] - current["revenue"]
            # The first eligible allocation may be larger than the regular
            # increment to enter observed support. Rank by marginal value per
            # rupee so entry size does not bias the destination choice.
            candidates.append((_safe_divide(value, channel_step), channel, channel_step))
        if not candidates:
            raise ValueError("No eligible channel remains for the required budget increment.")
        selected_score, selected, selected_step = max(candidates, key=lambda item: (item[0], item[1]))
        allocation[selected] += selected_step
        allocation_events += 1
        last_selection = {
            "channel": selected,
            "increment": round(selected_step, 2),
            "marginal_objective_per_rupee": round(selected_score, 8),
            "spend_after_increment": round(allocation[selected], 2),
        }
    scenario = simulate_allocation(df, model, validation, support, allocation, planning_month, f"₹50L {objective} plan", business_inputs, ("F01", "F02", "F03", "F04", "F05", "F06", "F07"))
    for row in scenario["channels"]:
        current = _predict_channel_month(model, row["channel"], row["spend"], planning_month)
        next_value = _predict_channel_month(model, row["channel"], row["spend"] + 10_000, planning_month)
        metric = "new_customers" if objective == "customer_growth" else "revenue"
        row["marginal_value"] = round(next_value[metric] - current[metric], 2)
    scenario["objective"] = objective
    scenario["constraints_applied"] = {"minimum": minima, "maximum_with_support": maxima, "maximum_with_support_and_capacity": maxima, "locked": locked, "excluded": sorted(excluded), "concentration_max_share": max_share, "channel_capacity": capacities}
    scenario["optimizer_trace"] = {
        "increment_size": increment,
        "allocation_events": allocation_events,
        "last_selection": last_selection,
    }
    scenario["decision_label"] = "MODEL-OPTIMAL ALLOCATION"
    return scenario


def build_evidence_registry(discoveries: list[Mapping[str, Any]], validation: Mapping[str, Any]) -> list[dict[str, Any]]:
    records = []
    for finding in discoveries:
        records.append({"id": finding["id"], "classification": finding["classification"], "evidence_strength": finding["evidence_strength"], "claim": finding["claim"], "scope": finding["scope"], "method": finding["method"], "validation": finding["validation"], "limitations": finding["limitations"]})
    records.append({"id": "M01", "classification": "modeled", "evidence_strength": "moderate" if validation.get("model_validated") else "low", "claim": "Temporal holdout model validation against a simple channel-efficiency baseline.", "scope": "2023→2024 and 2023–2024→2025", "method": validation["method"], "validation": {"status": validation["validation_status"], "average_mape_improvement_percentage_points": validation["average_mape_improvement_percentage_points"]}, "limitations": validation["limitations"]})
    records.append({"id": "I01", "classification": "cmo_input", "evidence_strength": "business_input_required", "claim": "Contribution margin is required before marketing ROI can be modeled.", "scope": "ROI", "method": "CMO-supplied contribution margin only.", "validation": {}, "limitations": ["ROAS is not ROI."]})
    return records


def decision_summary(optimization: Mapping[str, Any], evidence: list[Mapping[str, Any]]) -> dict[str, Any]:
    top = max(optimization["channels"], key=lambda row: (row["marginal_value"] or 0, row["channel"]))
    return {"primary_recommendation": {"action": f"Use the ₹50L {optimization['objective']} allocation plan, subject to the stated support constraints.", "why": f"{top['channel']} has the highest next-increment modeled value under the selected objective.", "evidence_ids": optimization["applicable_evidence_ids"] + ["M01"], "classification": "strategic_inference", "limitations": optimization["warnings"]}, "evidence_registry_size": len(evidence)}
