import unittest
from contextlib import redirect_stdout
from io import StringIO

from data_loader import load_data
from engines.v2_analytics import (
    OFFICIAL_MONTHLY_BUDGET,
    build_discoveries,
    data_quality_report,
    fit_outcome_model,
    historical_support,
    _planning_calendar,
    _predict_channel_month,
    optimize_allocation,
    recent_mix_baseline,
    simulate_allocation,
    temporal_validation,
    weighted_aggregate,
)
from engines.decision_audit import build_decision_audit
from engines.portfolio_policy import (
    CONTINUITY_FRACTIONS,
    balanced_portfolio,
    balanced_portfolio_sensitivity,
    evidence_weighted_portfolio,
)


class AnalyticsV2Tests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.data = load_data()
        cls.validation = temporal_validation(cls.data)
        cls.model = fit_outcome_model(cls.data, use_candidates=cls.validation["model_validated"])
        cls.support = historical_support(cls.data)

    def test_data_quality_and_weighted_roas(self):
        report = data_quality_report(self.data)
        self.assertEqual(report["status"], "pass")
        portfolio = weighted_aggregate(self.data).iloc[0]
        self.assertAlmostEqual(portfolio["ROAS"], self.data["revenue"].sum() / self.data["spend"].sum())

    def test_discoveries_are_structured_and_meta_is_detected(self):
        findings = {item["id"]: item for item in build_discoveries(self.data)}
        self.assertEqual(set(findings), {"F01", "F02", "F03", "F04", "F05", "F06", "F07"})
        self.assertIsNotNone(findings["F04"]["evidence"]["detected_breakpoint_daily_spend"])
        self.assertIn("yearly", findings["F03"]["evidence"])

    def test_validation_carries_channel_specific_residuals(self):
        ranges = self.validation["empirical_residual_ranges"]["by_channel"]
        self.assertIn("Email", ranges)
        self.assertIn("revenue", ranges["Email"])
        self.assertGreater(ranges["Email"]["revenue"]["observations"], 0)

    def test_optimizer_is_deterministic_and_exact(self):
        first = optimize_allocation(self.data, self.model, self.validation, self.support, "2026-01", "expected_return")
        second = optimize_allocation(self.data, self.model, self.validation, self.support, "2026-01", "expected_return")
        self.assertEqual(first["total_budget"], OFFICIAL_MONTHLY_BUDGET)
        self.assertEqual(first["channels"], second["channels"])
        self.assertEqual(first["model_support"]["extrapolations"], 0)

    def test_constraints_and_customer_objective(self):
        result = optimize_allocation(
            self.data, self.model, self.validation, self.support, "2026-01", "customer_growth",
            {"locked": {"Affiliate": 200000}, "excluded": ["SMS"]},
        )
        rows = {row["channel"]: row for row in result["channels"]}
        self.assertEqual(result["total_budget"], OFFICIAL_MONTHLY_BUDGET)
        self.assertEqual(rows["Affiliate"]["spend"], 200000)
        self.assertEqual(rows["SMS"]["spend"], 0)
        self.assertIsNone(result["marketing_roi"])

    def test_temporal_folds_and_custom_scenarios(self):
        self.assertEqual([fold["validation_year"] for fold in self.validation["folds"]], [2024, 2025])
        baseline = recent_mix_baseline(self.data, self.model, self.validation, self.support, "2026-01")
        allocations = {row["channel"]: row["spend"] for row in baseline["channels"]}
        alternative = dict(allocations)
        alternative["Email"] += 100000
        alternative["Google Display"] -= 100000
        changed = simulate_allocation(self.data, self.model, self.validation, self.support, alternative, "2026-01", "test")
        self.assertNotEqual(baseline["projected_attributed_revenue"], changed["projected_attributed_revenue"])
        email = next(row for row in changed["channels"] if row["channel"] == "Email")
        self.assertEqual(email["business_capacity_status"], "not_provided")

    def test_meta_low_regime_is_not_the_aggregate_meta_efficiency(self):
        breakpoint = self.model.meta_breakpoint
        self.assertIsNotNone(breakpoint)
        self.assertIsNotNone(self.model.meta_low_regime_factor)
        self.assertIsNotNone(self.model.meta_factor)
        low = _predict_channel_month(self.model, "Meta Ads", OFFICIAL_MONTHLY_BUDGET, "2026-01")
        high = _predict_channel_month(self.model, "Meta Ads", float(breakpoint) * 31, "2026-01")
        aggregate_january = (
            self.model.channel_efficiency["revenue"]["Meta Ads"]
            * self.model.month_effect[1]["revenue"]
        )
        self.assertNotAlmostEqual(low["revenue"] / OFFICIAL_MONTHLY_BUDGET, aggregate_january)
        self.assertAlmostEqual(
            high["revenue"] / (float(breakpoint) * 31),
            (low["revenue"] / OFFICIAL_MONTHLY_BUDGET) * self.model.meta_factor["revenue"],
        )

    def test_final_model_can_use_the_validated_meta_breakpoint(self):
        finding = next(item for item in build_discoveries(self.data) if item["id"] == "F04")
        validated_breakpoint = finding["evidence"]["detected_breakpoint_daily_spend"]
        final_model = fit_outcome_model(
            self.data,
            use_candidates=True,
            meta_breakpoint_override=validated_breakpoint,
        )
        self.assertEqual(final_model.meta_breakpoint, validated_breakpoint)
        low = _predict_channel_month(final_model, "Meta Ads", OFFICIAL_MONTHLY_BUDGET, "2026-01")
        self.assertGreater(low["revenue"], 0)

    def test_search_month_projection_uses_calendar_composition(self):
        self.assertIsNotNone(self.model.search_weekday_factor)
        self.assertIsNotNone(self.model.search_weekend_factor)
        january = _planning_calendar("2026-01")
        february = _planning_calendar("2026-02")
        self.assertNotEqual(
            january["weekend_days"] / january["calendar_days"],
            february["weekend_days"] / february["calendar_days"],
        )
        january_projection = _predict_channel_month(self.model, "Google Search", 1_000_000, "2026-01")
        february_projection = _predict_channel_month(self.model, "Google Search", 1_000_000, "2026-02")
        self.assertNotEqual(january_projection["revenue"], february_projection["revenue"])

    def test_balanced_portfolio_funds_all_channels_and_reconciles(self):
        plan = balanced_portfolio(
            self.data, self.model, self.validation, self.support, "2026-01", 0.15,
        )
        self.assertEqual(plan["decision_label"], "BALANCED PORTFOLIO")
        self.assertEqual(plan["total_budget"], OFFICIAL_MONTHLY_BUDGET)
        self.assertTrue(plan["portfolio_metrics"]["all_channels_funded"])
        self.assertEqual(plan["portfolio_metrics"]["funded_channel_count"], 10)
        self.assertEqual(len(plan["channel_roles"]), 10)
        self.assertAlmostEqual(
            sum(row["spend"] for row in plan["channels"]),
            OFFICIAL_MONTHLY_BUDGET,
            places=2,
        )

    def test_continuity_sensitivity_and_custom_override(self):
        sensitivity = balanced_portfolio_sensitivity(
            self.data, self.model, self.validation, self.support, "2026-01",
        )
        self.assertEqual(
            [candidate["continuity_fraction"] for candidate in sensitivity["candidates"]],
            list(CONTINUITY_FRACTIONS),
        )
        for candidate in sensitivity["candidates"]:
            scenario = candidate["scenario"]
            self.assertEqual(scenario["total_budget"], OFFICIAL_MONTHLY_BUDGET)
            self.assertTrue(scenario["portfolio_metrics"]["all_channels_funded"])
        custom = balanced_portfolio(
            self.data, self.model, self.validation, self.support, "2026-01", 0.15,
            {"excluded": ["Google Display"]},
        )
        display = next(row for row in custom["channels"] if row["channel"] == "Google Display")
        self.assertEqual(display["spend"], 0)

    def test_capacity_input_is_an_optimizer_maximum(self):
        plan = optimize_allocation(
            self.data, self.model, self.validation, self.support, "2026-01", "expected_return",
            business_inputs={"channel_capacity": {"Email": 1_000_000}},
        )
        email = next(row for row in plan["channels"] if row["channel"] == "Email")
        self.assertLessEqual(email["spend"], 1_000_000)

    def test_evidence_weighted_portfolio_is_data_derived_and_round_trips(self):
        first = evidence_weighted_portfolio(
            self.data, self.model, self.validation, self.support, "2026-01",
        )
        second = evidence_weighted_portfolio(
            self.data, self.model, self.validation, self.support, "2026-01",
        )
        self.assertEqual(first["strategy"], "EVIDENCE_WEIGHTED_PORTFOLIO")
        self.assertEqual(first["channels"], second["channels"])
        self.assertEqual(first["total_budget"], OFFICIAL_MONTHLY_BUDGET)
        self.assertTrue(first["portfolio_metrics"]["all_channels_funded"])
        self.assertTrue(first["evidence_weighted_policy"]["converged"])
        self.assertEqual(len(first["low_spend_empirical_robustness"]["channels"]), 10)
        bounds = first["evidence_weighted_policy"]["observed_support_bounds"]
        for row in first["channels"]:
            self.assertGreater(row["spend"], 0)
            self.assertGreaterEqual(row["spend"], bounds[row["channel"]]["minimum_supported_monthly_spend"] - 0.01)
        round_trip = simulate_allocation(
            self.data, self.model, self.validation, self.support,
            {row["channel"]: row["spend"] for row in first["channels"]},
            "2026-01", "round-trip",
        )
        self.assertEqual(round_trip["projected_attributed_revenue"], first["projected_attributed_revenue"])
        with self.assertRaises(ValueError):
            evidence_weighted_portfolio(
                self.data, self.model, self.validation, self.support, "2026-01",
                {"continuity_fraction": 0.10},
            )

    def test_decision_audit_preserves_support_and_f01_semantics(self):
        findings = build_discoveries(self.data)
        audit = build_decision_audit(self.data, self.model, self.validation, self.support, findings, "2026-01")
        expected = audit["model_optimal_plan"]
        self.assertEqual(expected["decision_label"], "MODEL-OPTIMAL ALLOCATION")
        self.assertEqual(expected["model_support"]["extrapolations"], 0)
        self.assertEqual(len(audit["expected_return_audit"]["marginal_ladder"]), 10)
        f01 = audit["full_discovery_evidence"]["F01"]["evidence"]
        self.assertIn("revenue_share_minus_spend_share_pp", f01)
        self.assertNotIn("efficiency_gap_roas", f01)
        rank_frequency = audit["full_discovery_evidence"]["F06"]["evidence"]["monthly_rank_frequency"]
        self.assertEqual(rank_frequency["Email"]["bottom_1"], 0)
        self.assertGreater(rank_frequency["Google Display"]["bottom_1"], 0)


if __name__ == "__main__":
    unittest.main()
