from data_loader import load_data
from analysis import dataset_summary
from kpi_analysis import (
    marketing_kpis,
    display_marketing_kpis
)
from channel_analysis import (
    channel_performance,
    display_channel_performance
)
from visualization import generate_all_charts
from budget_optimizer import optimize_budget
from insight_engine import generate_insights
from report_generator import generate_excel_report

from business_metrics import (
    build_business_metrics,
    display_business_metrics
)

from forecast_engine import (
    prepare_monthly_data,
    display_monthly_summary,
    calculate_growth,
    display_growth_summary,
    calculate_average_growth,
    display_average_growth,
    forecast_next_three_months,
    display_forecast
)

from engines.scenario_simulator import simulate_budget_shift
from engines.forecast_insights import forecast_insights

from engines.health_score import (
    calculate_marketing_health,
    display_health_score
)

from engines.risk_engine import (
    generate_risk_report,
    display_risk_report
)

from engines.opportunity_engine import (
    generate_opportunity_report,
    display_opportunity_report
)

from engines.evidence_engine import (
    build_evidence,
    display_evidence
)

# Imported now, but NOT integrated yet.
from engines.executive_recommendation_engine import (
    generate_executive_recommendations,
    display_executive_recommendations
)

print("=" * 55)
print("🚀 PROJECT ATLAS")
print("=" * 55)

# =====================================================
# Load Dataset
# =====================================================

df = load_data()

print("\n✅ Dataset Loaded Successfully!")

# =====================================================
# STEP 1 - Dataset Summary
# =====================================================

print("\nSTEP 1 - DATASET SUMMARY")
dataset_summary(df)

# =====================================================
# STEP 2 - KPI Analysis
# =====================================================

print("\nSTEP 2 - KPI ANALYSIS")
kpis = marketing_kpis(df)

display_marketing_kpis(kpis)

# =====================================================
# STEP 3 - Channel Performance
# =====================================================

print("\nSTEP 3 - CHANNEL PERFORMANCE")

channel_summary, best_channel, worst_channel = channel_performance(df)

display_channel_performance(
    channel_summary,
    best_channel,
    worst_channel
)

# =====================================================
# STEP 4 - Visualizations
# =====================================================

print("\nSTEP 4 - VISUALIZATIONS")
generate_all_charts(df)

# =====================================================
# STEP 6 - Budget Optimization
# =====================================================

print("\nSTEP 6 - BUDGET OPTIMIZATION")
budget_summary = optimize_budget(df)

# =====================================================
# STEP 7 - Marketing Insights
# =====================================================

print("\nSTEP 7 - MARKETING INSIGHTS")
marketing_insights = generate_insights(df)

# =====================================================
# STEP 8 - Scenario Simulator
# =====================================================

print("\nSTEP 8 - SCENARIO SIMULATOR")

scenario_summary = simulate_budget_shift(
    df,
    increase_channel="Email",
    decrease_channel="Google Display",
    shift_percent=15
)

# =====================================================
# STEP 9 - Forecast Engine
# =====================================================

print("\nSTEP 9")
print("=" * 50)
print("📈 FORECAST DATA")
print("=" * 50)

monthly = prepare_monthly_data(df)

display_monthly_summary(monthly)

growth = calculate_growth(monthly)

display_growth_summary(growth)

avg_growth = calculate_average_growth(growth)

display_average_growth(avg_growth)

forecast_df = forecast_next_three_months(
    monthly,
    avg_growth
)

display_forecast(forecast_df)

forecast_insights_summary = forecast_insights(forecast_df)

# =====================================================
# STEP 10 - BUSINESS METRICS
# =====================================================

print("\nSTEP 10")
print("=" * 50)
print("📊 BUSINESS METRICS")
print("=" * 50)

metrics = build_business_metrics(
    monthly,
    avg_growth,
    forecast_df
)

display_business_metrics(metrics)

# =====================================================
# STEP 11 - MARKETING HEALTH SCORE
# =====================================================

print("\nSTEP 11")
print("=" * 50)
print("🏥 MARKETING HEALTH SCORE")
print("=" * 50)

health_scores = calculate_marketing_health(
    monthly,
    avg_growth,
    forecast_df
)

display_health_score(health_scores)

# =====================================================
# STEP 12 - BUSINESS RISK ASSESSMENT
# =====================================================

print("\nSTEP 12")
print("=" * 50)
print("⚠ BUSINESS RISK ASSESSMENT")
print("=" * 50)

risk_report = generate_risk_report(
    monthly,
    avg_growth,
    forecast_df
)

display_risk_report(risk_report)

# =====================================================
# STEP 13 - BUSINESS OPPORTUNITIES
# =====================================================

print("\nSTEP 13")
print("=" * 50)
print("🚀 BUSINESS OPPORTUNITIES")
print("=" * 50)

opportunities = generate_opportunity_report(
    monthly,
    forecast_df,
    channel_summary,
    best_channel
)

display_opportunity_report(opportunities)

# =====================================================
# STEP 14 - DECISION EVIDENCE
# =====================================================

print("\nSTEP 14")
print("=" * 50)
print("📑 DECISION EVIDENCE")
print("=" * 50)

evidence = build_evidence(
    health_scores,
    risk_report,
    opportunities
)

display_evidence(evidence)

# =====================================================
# STEP 15 - EXECUTIVE RECOMMENDATIONS
# =====================================================

print("\nSTEP 15")
print("=" * 50)
print("🏆 EXECUTIVE RECOMMENDATIONS")
print("=" * 50)

executive_recommendations = generate_executive_recommendations(
    health_scores,
    risk_report,
    opportunities,
    evidence,
    metrics,
    channel_summary,
    best_channel,
    forecast_df
)

display_executive_recommendations(
    executive_recommendations
)

# =====================================================
# STEP 16 - BUILD REPORT DATA
# =====================================================

report_data = {

    "raw_data": df,

    "channel_summary": channel_summary,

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

    "marketing_insights": marketing_insights

}

# =====================================================
# STEP 17 - EXPORT REPORT
# =====================================================

print("\nSTEP 17 - EXPORT REPORT")

generate_excel_report(report_data)

# =====================================================
# PROJECT COMPLETED
# =====================================================

print("\n" + "=" * 55)
print("🎉 PROJECT ATLAS COMPLETED SUCCESSFULLY!")
print("=" * 55)