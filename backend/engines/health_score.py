"""
=====================================================
PROJECT ATLAS
Marketing Health Score Engine
=====================================================

Calculates the overall Marketing Health Score
using five dimensions:

1. Growth
2. Efficiency
3. Engagement
4. Budget
5. Future Outlook
"""

from config import (
    HEALTH_TARGETS,
    HEALTH_WEIGHTS,
    HEALTH_BANDS
)

from utils.scoring import (
    normalize_positive,
    normalize_negative
)


# =====================================================
# GROWTH SCORE
# =====================================================

def calculate_growth_score(avg_growth):
    """
    Calculates Growth Score based on
    average monthly revenue growth and
    customer acquisition growth.
    """

    revenue_growth = max(
        avg_growth.get("revenue", 0),
        0
    )

    customer_growth = max(
        avg_growth.get("new_customers", 0),
        0
    )

    revenue_score = normalize_positive(
        revenue_growth,
        0,
        10
    )

    customer_score = normalize_positive(
        customer_growth,
        0,
        10
    )

    return (

        revenue_score * 0.60 +

        customer_score * 0.40

    )


# =====================================================
# EFFICIENCY SCORE
# =====================================================

def calculate_efficiency_score(monthly):
    """
    Marketing efficiency based on:

    ROAS
    CPA
    CAC
    """

    latest = monthly.iloc[-1]

    roas_score = normalize_positive(

        latest["ROAS"],

        HEALTH_TARGETS["ROAS"]["min"],

        HEALTH_TARGETS["ROAS"]["max"]

    )

    cpa_score = normalize_negative(

        latest["CPA"],

        HEALTH_TARGETS["CPA"]["min"],

        HEALTH_TARGETS["CPA"]["max"]

    )

    cac_score = normalize_negative(

        latest["CAC"],

        HEALTH_TARGETS["CAC"]["min"],

        HEALTH_TARGETS["CAC"]["max"]

    )

    return (

        roas_score * 0.50 +

        cpa_score * 0.25 +

        cac_score * 0.25

    )


# =====================================================
# ENGAGEMENT SCORE
# =====================================================

def calculate_engagement_score(monthly):
    """
    Engagement score based on
    CTR and Conversion Rate.
    """

    latest = monthly.iloc[-1]

    ctr_score = normalize_positive(

        latest["CTR"],

        HEALTH_TARGETS["CTR"]["min"],

        HEALTH_TARGETS["CTR"]["max"]

    )

    conversion_score = normalize_positive(

        latest["Conversion Rate"],

        HEALTH_TARGETS["Conversion Rate"]["min"],

        HEALTH_TARGETS["Conversion Rate"]["max"]

    )

    return (

        ctr_score * 0.50 +

        conversion_score * 0.50

    )


# =====================================================
# BUDGET SCORE
# =====================================================

def calculate_budget_score():
    """
    Placeholder until the
    Budget Optimizer becomes dynamic.
    """

    return 75


# =====================================================
# FUTURE SCORE
# =====================================================

def calculate_future_score(forecast_df):
    """
    Forecast-based health score.
    """

    first = forecast_df.iloc[0]["revenue"]

    last = forecast_df.iloc[-1]["revenue"]

    if first <= 0:

        return 0

    growth = (

        (last - first)

        /

        first

    ) * 100

    return normalize_positive(

        growth,

        0,

        20

    )


# =====================================================
# HEALTH STATUS
# =====================================================

def get_health_status(score):

    if score >= HEALTH_BANDS["Excellent"]:
        return "🟢 Excellent"

    elif score >= HEALTH_BANDS["Healthy"]:
        return "🟢 Healthy"

    elif score >= HEALTH_BANDS["Stable"]:
        return "🟡 Stable"

    elif score >= HEALTH_BANDS["Needs Improvement"]:
        return "🟠 Needs Improvement"

    return "🔴 Critical"

# =====================================================
# IDENTIFY STRENGTHS
# =====================================================

def identify_strengths(monthly, avg_growth, forecast_df):

    strengths = []

    latest = monthly.iloc[-1]

    if latest["ROAS"] >= 5:
        strengths.append("Excellent Return on Ad Spend (ROAS)")

    if latest["CTR"] >= 3:
        strengths.append("Strong Click-Through Rate")

    if avg_growth.get("revenue", 0) >= 5:
        strengths.append("Consistent Revenue Growth")

    if avg_growth.get("new_customers", 0) >= 5:
        strengths.append("Healthy Customer Acquisition Growth")

    if forecast_df.iloc[-1]["revenue"] > forecast_df.iloc[0]["revenue"]:
        strengths.append("Positive Revenue Forecast")

    return strengths


# =====================================================
# IDENTIFY WEAKNESSES
# =====================================================

def identify_weaknesses(monthly, avg_growth, forecast_df):

    weaknesses = []

    latest = monthly.iloc[-1]

    if latest["ROAS"] < 3:
        weaknesses.append("Marketing efficiency is below target (ROAS).")

    if latest["CPA"] > 400:
        weaknesses.append("Cost per acquisition is high.")

    if latest["CAC"] > 600:
        weaknesses.append("Customer acquisition cost is above target.")

    if latest["CTR"] < 2:
        weaknesses.append("Click-through rate needs improvement.")

    if avg_growth.get("revenue", 0) < 2:
        weaknesses.append("Revenue growth is slowing.")

    if avg_growth.get("new_customers", 0) < 2:
        weaknesses.append("Customer acquisition growth is slowing.")

    if forecast_df.iloc[-1]["revenue"] <= forecast_df.iloc[0]["revenue"]:
        weaknesses.append("Revenue forecast indicates limited future growth.")

    return weaknesses


# =====================================================
# CALCULATE MARKETING HEALTH
# =====================================================

def calculate_marketing_health(
    monthly,
    avg_growth,
    forecast_df
):

    growth = calculate_growth_score(avg_growth)

    efficiency = calculate_efficiency_score(monthly)

    engagement = calculate_engagement_score(monthly)

    budget = calculate_budget_score()

    future = calculate_future_score(forecast_df)

    overall = (

        growth * HEALTH_WEIGHTS["Growth"]

        +

        efficiency * HEALTH_WEIGHTS["Efficiency"]

        +

        engagement * HEALTH_WEIGHTS["Engagement"]

        +

        budget * HEALTH_WEIGHTS["Budget"]

        +

        future * HEALTH_WEIGHTS["Future"]

    )

    status = get_health_status(overall)

    strengths = identify_strengths(
        monthly,
        avg_growth,
        forecast_df
    )

    weaknesses = identify_weaknesses(
        monthly,
        avg_growth,
        forecast_df
    )

    return {

        "Growth": round(growth, 2),

        "Efficiency": round(efficiency, 2),

        "Engagement": round(engagement, 2),

        "Budget": round(budget, 2),

        "Future": round(future, 2),

        "Overall": round(overall, 2),

        "Status": status,

        "Strengths": strengths,

        "Weaknesses": weaknesses

    }


# =====================================================
# DISPLAY HEALTH SCORE
# =====================================================

def display_health_score(scores):

    print("\n" + "=" * 70)
    print("🏥 MARKETING HEALTH SCORE")
    print("=" * 70)

    print()

    for metric in [

        "Efficiency",
        "Growth",
        "Engagement",
        "Budget",
        "Future"

    ]:

        print(

            f"{metric:<15}: "

            f"{scores[metric]:>6.2f}/100"

        )

    print("-" * 70)

    print(

        f"Overall Health : "

        f"{scores['Overall']:.2f}/100"

    )

    print(

        f"Status         : "

        f"{scores['Status']}"

    )

    print()

    print("💪 Top Strengths")

    if scores["Strengths"]:

        for item in scores["Strengths"]:

            print(f"   ✓ {item}")

    else:

        print("   None identified.")

    print()

    print("⚠ Needs Attention")

    if scores["Weaknesses"]:

        for item in scores["Weaknesses"]:

            print(f"   • {item}")

    else:

        print("   No major weaknesses detected.")

    print("=" * 70)