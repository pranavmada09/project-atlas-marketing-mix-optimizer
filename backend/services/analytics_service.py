from data_loader import load_data

from kpi_analysis import marketing_kpis
from channel_analysis import channel_performance
from budget_optimizer import optimize_budget
from insight_engine import generate_insights

from business_metrics import build_business_metrics

from forecast_engine import (
    prepare_monthly_data,
    calculate_growth,
    calculate_average_growth,
    forecast_next_three_months,
)

from engines.scenario_simulator import simulate_budget_shift
from engines.allocation_simulation import (
    available_allocations,
    evaluate_allocation_percentages,
)
from engines.forecast_insights import forecast_insights

from engines.health_score import calculate_marketing_health
from engines.risk_engine import generate_risk_report
from engines.opportunity_engine import generate_opportunity_report
from engines.evidence_engine import build_evidence
from engines.executive_recommendation_engine import (
    generate_executive_recommendations,
)
from engines.v2_analytics import (
    OFFICIAL_MONTHLY_BUDGET,
    build_discoveries,
    build_evidence_registry,
    data_quality_report,
    decision_summary,
    fit_outcome_model,
    historical_support,
    optimize_allocation,
    recent_mix_baseline,
    simulate_allocation,
    temporal_aggregates,
    temporal_validation,
)
from engines.decision_audit import (
    build_decision_audit,
    decision_summary_v2,
)
from engines.portfolio_policy import (
    DEFAULT_CONTINUITY_FRACTION,
    balanced_portfolio,
    balanced_portfolio_sensitivity,
    evidence_weighted_portfolio,
)


class AnalyticsService:

    def __init__(self):
        self.cache = self._build_cache()

    def get_cache(self):
        return self.cache

    def _build_cache(self):

    # =====================================================
    # Load Dataset
    # =====================================================

        df = load_data()

    # =====================================================
    # KPI Analysis
    # =====================================================

        kpis = marketing_kpis(df)

    # =====================================================
    # Channel Performance
    # =====================================================

        channel_summary, best_channel, worst_channel = channel_performance(df)

    # =====================================================
    # Budget Optimization
    # =====================================================

        budget_summary = optimize_budget(df)

    # =====================================================
    # Marketing Insights
    # =====================================================

        marketing_insights = generate_insights(df)

    # =====================================================
    # Scenario Simulator
    # =====================================================

        scenario_summary = simulate_budget_shift(
            df,
            increase_channel="Email",
            decrease_channel="Google Display",
            shift_percent=15,
        )

    # =====================================================
    # Forecast Engine
    # =====================================================

        monthly = prepare_monthly_data(df)

        growth = calculate_growth(monthly)

        avg_growth = calculate_average_growth(growth)

        forecast_df = forecast_next_three_months(
            monthly,
            avg_growth,
        )

        forecast_insights_summary = forecast_insights(forecast_df)

    # =====================================================
    # Business Metrics
    # =====================================================

        metrics = build_business_metrics(
            monthly,
            avg_growth,
            forecast_df,
        )

    # =====================================================
    # Marketing Health
    # =====================================================

        health_scores = calculate_marketing_health(
            monthly,
            avg_growth,
            forecast_df,
        )

    # =====================================================
    # Risk Assessment
    # =====================================================

        risk_report = generate_risk_report(
            monthly,
            avg_growth,
            forecast_df,
        )

    # =====================================================
    # Opportunities
    # =====================================================

        opportunities = generate_opportunity_report(
            monthly,
            forecast_df,
            channel_summary,
            best_channel,
        )

    # =====================================================
    # Evidence
    # =====================================================

        evidence = build_evidence(
            health_scores,
            risk_report,
            opportunities,
        )

    # =====================================================
    # Executive Recommendations
    # =====================================================

        executive_recommendations = generate_executive_recommendations(
            health_scores,
            risk_report,
            opportunities,
            evidence,
            metrics,
            channel_summary,
            best_channel,
            forecast_df,
        )

        # V2 remains isolated from legacy frontend contracts until verified.
        quality_v2 = data_quality_report(df)
        aggregates_v2 = temporal_aggregates(df)
        discoveries_v2 = build_discoveries(df)
        validation_v2 = temporal_validation(df)
        meta_finding_v2 = next((finding for finding in discoveries_v2 if finding["id"] == "F04"), None)
        validated_meta_breakpoint_v2 = (
            meta_finding_v2["evidence"].get("detected_breakpoint_daily_spend")
            if meta_finding_v2 and meta_finding_v2.get("validation", {}).get("production_eligible")
            else None
        )
        model_v2 = fit_outcome_model(
            df,
            use_candidates=validation_v2["model_validated"],
            meta_breakpoint_override=validated_meta_breakpoint_v2,
        )
        support_v2 = historical_support(df)
        planning_month_v2 = self._default_planning_month(df)
        baseline_v2 = recent_mix_baseline(df, model_v2, validation_v2, support_v2, planning_month_v2)
        evidence_v2 = build_evidence_registry(discoveries_v2, validation_v2)
        expected_return_v2 = optimize_allocation(df, model_v2, validation_v2, support_v2, planning_month_v2)
        evidence_weighted_default_v2 = evidence_weighted_portfolio(
            df, model_v2, validation_v2, support_v2, planning_month_v2,
        )
        decision_v2 = decision_summary_v2(expected_return_v2, evidence_v2, evidence_weighted_default_v2)
        decision_audit_v2 = build_decision_audit(
            df,
            model_v2,
            validation_v2,
            support_v2,
            discoveries_v2,
            planning_month_v2,
        )

    # =====================================================
    # Build Cache
    # =====================================================

        return {
            "raw_data": df,
            "history": monthly,
            "kpis": kpis,
            "channel_summary": channel_summary,
            "best_channel": best_channel,
            "worst_channel": worst_channel,
            "forecast": forecast_df,
            "metrics": metrics,
            "health": health_scores,
            "risks": risk_report,
            "opportunities": opportunities,
            "evidence": evidence,
            "recommendations": executive_recommendations,
            "budget": budget_summary,
            "scenario": scenario_summary,
            "forecast_insights": forecast_insights_summary,
            "marketing_insights": marketing_insights,
            "v2": {
                "data_quality": quality_v2,
                "aggregates": aggregates_v2,
                "discoveries": discoveries_v2,
                "validation": validation_v2,
                "model": model_v2,
                "support": support_v2,
                "baseline": baseline_v2,
                "evidence": evidence_v2,
                "expected_return": expected_return_v2,
                "evidence_weighted_default": evidence_weighted_default_v2,
                "decision_summary": decision_v2,
                "decision_audit": decision_audit_v2,
            },
        }

    @staticmethod
    def _default_planning_month(df):
        return str(df["date"].max().to_period("M") + 1)

    # ==========================
    # Public Getters
    # ==========================

    def get_kpis(self):
        return self.cache["kpis"]

    def get_channel_summary(self):
        return self.cache["channel_summary"]

    def get_forecast(self):
        return self.cache["forecast"]

    def get_history(self):
        return self.cache["history"]

    def get_budget(self):
        return self.cache["budget"]

    def get_health(self):
        return self.cache["health"]

    def get_risks(self):
        return self.cache["risks"]

    def get_opportunities(self):
        return self.cache["opportunities"]

    def get_recommendations(self):
        return self.cache["recommendations"]

    def get_evidence(self):
        return self.cache["evidence"]

    def get_marketing_insights(self):
        return self.cache["marketing_insights"]

    def get_forecast_insights(self):
        return self.cache["forecast_insights"]

    def get_metrics(self):
        return self.cache["metrics"]

    # ==========================
    # V2 Public Getters
    # ==========================

    def get_data_quality_v2(self):
        return self.cache["v2"]["data_quality"]

    def get_aggregates_v2(self):
        return self.cache["v2"]["aggregates"]

    def get_discoveries_v2(self):
        return self.cache["v2"]["discoveries"]

    def get_model_validation_v2(self):
        return self.cache["v2"]["validation"]

    def get_evidence_v2(self):
        return self.cache["v2"]["evidence"]

    def get_evidence_v2_by_id(self, evidence_id):
        return next((item for item in self.get_evidence_v2() if item["id"] == evidence_id), None)

    def get_recent_mix_baseline_v2(self, planning_month=None):
        month = planning_month or self._default_planning_month(self.cache["raw_data"])
        if month == self.cache["v2"]["baseline"]["planning_month"]:
            return self.cache["v2"]["baseline"]
        return recent_mix_baseline(
            self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
            self.cache["v2"]["support"], month,
        )

    def optimize_budget_v2(self, objective="expected_return", planning_month=None, constraints=None, business_inputs=None):
        month = planning_month or self._default_planning_month(self.cache["raw_data"])
        constraints = constraints or {}
        if objective == "evidence_weighted_portfolio":
            return evidence_weighted_portfolio(
                self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
                self.cache["v2"]["support"], month, constraints, business_inputs,
            )
        if objective == "balanced_portfolio":
            return balanced_portfolio(
                self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
                self.cache["v2"]["support"], month,
                float(constraints.get("continuity_fraction", DEFAULT_CONTINUITY_FRACTION)),
                constraints,
                business_inputs,
            )
        return optimize_allocation(
            self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
            self.cache["v2"]["support"], month,
            objective, constraints, business_inputs,
        )

    def get_balanced_portfolio_sensitivity_v2(self, planning_month=None, constraints=None, business_inputs=None):
        return balanced_portfolio_sensitivity(
            self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
            self.cache["v2"]["support"], planning_month or self._default_planning_month(self.cache["raw_data"]),
            constraints, business_inputs,
        )

    def get_evidence_weighted_portfolio_v2(self, planning_month=None, constraints=None, business_inputs=None):
        month = planning_month or self._default_planning_month(self.cache["raw_data"])
        if month == self.cache["v2"]["evidence_weighted_default"]["planning_month"] and not constraints and not business_inputs:
            return self.cache["v2"]["evidence_weighted_default"]
        return evidence_weighted_portfolio(
            self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
            self.cache["v2"]["support"], month, constraints, business_inputs,
        )

    def get_budget_strategies_v2(self, planning_month=None, constraints=None, business_inputs=None):
        month = planning_month or self._default_planning_month(self.cache["raw_data"])
        baseline = self.get_recent_mix_baseline_v2(month)
        frontier = self.optimize_budget_v2("expected_return", month, constraints, business_inputs)
        evidence_weighted = self.get_evidence_weighted_portfolio_v2(month, constraints, business_inputs)
        return {
            "planning_month": month,
            "RECENT_MIX_BASELINE": baseline,
            "PURE_EFFICIENCY_FRONTIER": frontier,
            "EVIDENCE_WEIGHTED_PORTFOLIO": evidence_weighted,
            "CUSTOM": {"label": "CUSTOM", "description": "User-defined allocation evaluated only through POST /api/budget/simulate."},
        }

    def simulate_budget_v2(self, total_budget, allocations, planning_month=None, objective="custom", constraints=None, business_inputs=None):
        if abs(float(total_budget) - OFFICIAL_MONTHLY_BUDGET) > 0.01:
            raise ValueError("The V2 planning total is the official ₹50,00,000 monthly budget.")
        if abs(sum(float(value) for value in allocations.values()) - float(total_budget)) > 0.01:
            raise ValueError("Channel allocations must total total_budget exactly.")
        constraints = constraints or {}
        for channel, amount in allocations.items():
            minimum = float(constraints.get("minimum", {}).get(channel, 0))
            maximum = float(constraints.get("maximum", {}).get(channel, float("inf")))
            if amount < minimum - 0.01 or amount > maximum + 0.01:
                raise ValueError(f"Allocation for {channel} violates its provided constraint.")
        for channel, amount in constraints.get("locked", {}).items():
            if abs(float(allocations.get(channel, -1)) - float(amount)) > 0.01:
                raise ValueError(f"Allocation for locked channel {channel} must equal its locked amount.")
        for channel in constraints.get("excluded", []):
            if float(allocations.get(channel, 0)) > 0.01:
                raise ValueError(f"Excluded channel {channel} must have zero allocation.")
        scenario = simulate_allocation(
            self.cache["raw_data"], self.cache["v2"]["model"], self.cache["v2"]["validation"],
            self.cache["v2"]["support"], allocations,
            planning_month or self._default_planning_month(self.cache["raw_data"]),
            f"₹50L {objective} scenario", business_inputs,
            ("F01", "F02", "F03", "F04", "F05", "F06", "F07", "M01"),
        )
        scenario["objective"] = objective
        scenario["constraints_applied"] = constraints
        return scenario

    def get_decision_summary_v2(self):
        return self.cache["v2"]["decision_summary"]

    def get_decision_audit_v2(self):
        return self.cache["v2"]["decision_audit"]

    def get_budget_scenarios(self):
        allocations = available_allocations(self.cache["raw_data"])
        return {
            "baseline": evaluate_allocation_percentages(
                self.cache["raw_data"],
                allocations["current"],
                self.cache["risks"],
                "Current / Baseline strategy",
                "OBSERVED",
            ),
            "optimized": evaluate_allocation_percentages(
                self.cache["raw_data"],
                allocations["recommended"],
                self.cache["risks"],
                "ATLAS optimized strategy",
            ),
            "allocations": allocations,
        }

    def simulate_budget_allocation(self, allocation_percentages, scenario_name="Custom allocation"):
        return evaluate_allocation_percentages(
            self.cache["raw_data"],
            allocation_percentages,
            self.cache["risks"],
            scenario_name,
        )

    def get_dashboard(self):
        return {
            "kpis": self.get_kpis(),
            "health": self.get_health(),
            "forecast": self.get_forecast(),
            "budget": self.get_budget(),
            "recommendations": self.get_recommendations(),
        }
