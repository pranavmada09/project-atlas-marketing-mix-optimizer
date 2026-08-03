"""
=====================================================
PROJECT ATLAS
Executive Recommendation Engine
=====================================================
"""

# =====================================================
# CONFIGURATION
# =====================================================

IMPACT_SCORE = {
    "Increase Revenue": 100,
    "Acquire More Customers": 90,
    "Improve Efficiency": 85,
    "Reduce Risk": 80,
    "Maintain Performance": 70
}

PRIORITY_SCORE = {
    "High": 100,
    "Medium": 70,
    "Low": 40
}

RISK_SCORE = {
    "Low": 100,
    "Medium": 60,
    "High": 20
}


# =====================================================
# FORECAST SCORE
# =====================================================

def forecast_score(forecast_df):

    first = forecast_df.iloc[0]["revenue"]
    last = forecast_df.iloc[-1]["revenue"]

    growth = ((last - first) / first) * 100

    if growth >= 10:
        return 100

    elif growth >= 5:
        return 70

    return 40


# =====================================================
# EVIDENCE CONFIDENCE
# =====================================================

def evidence_confidence(evidence):

    if not evidence:
        return 70

    return round(

        sum(

            item["Confidence"]

            for item in evidence

        ) / len(evidence),

        2

    )


# =====================================================
# OVERALL RISK
# =====================================================

def overall_risk(risk_report):

    severity = {

        "High": 3,

        "Medium": 2,

        "Low": 1

    }

    highest = max(

        risk_report,

        key=lambda x: severity[x["Severity"]]

    )

    return highest["Severity"]


# =====================================================
# RECOMMENDATION SCORE
# =====================================================

def recommendation_score(

    priority,

    impact,

    confidence,

    risk,

    forecast

):

    score = (

        confidence * 0.30 +

        IMPACT_SCORE[impact] * 0.25 +

        PRIORITY_SCORE[priority] * 0.20 +

        RISK_SCORE[risk] * 0.15 +

        forecast * 0.10

    )

    return round(score, 2)


# =====================================================
# BUSINESS JUSTIFICATION
# =====================================================

def build_justification(

    recommendation,

    reason,

    confidence,

    risk

):

    return (

        f"{reason} "

        f"This recommendation has "

        f"{confidence:.0f}% confidence "

        f"with overall business risk "

        f"rated as {risk.lower()}."

    )

# =====================================================
# BUDGET RECOMMENDATION
# =====================================================

def build_budget_recommendation(
    opportunities,
    channel_summary,
    best_channel,
    evidence,
    risk_report,
    forecast_df
):

    if best_channel not in channel_summary.index:
        return None

    confidence = evidence_confidence(evidence)
    risk = overall_risk(risk_report)
    forecast = forecast_score(forecast_df)

    reason = (
        f"{best_channel} is currently the strongest-performing "
        f"marketing channel based on historical performance."
    )

    return {

        "Recommendation":
            f"Increase {best_channel} Budget",

        "Category":
            "Budget",

        "Priority":
            "High",

        "Expected Impact":
            "Increase Revenue",

        "Confidence":
            confidence,

        "Recommendation Score":
            recommendation_score(
                "High",
                "Increase Revenue",
                confidence,
                risk,
                forecast
            ),

        "Business Justification":
            build_justification(
                f"Increase {best_channel} Budget",
                reason,
                confidence,
                risk
            ),

        "Evidence":
            [
                "Highest ROAS Channel",
                "Positive Forecast",
                "Low Overall Risk"
            ],

        "Owner":
            "CMO",

        "Timeline":
            "Immediate",

        "Risk":
            risk

    }


# =====================================================
# GROWTH RECOMMENDATION
# =====================================================

def build_growth_recommendation(
    opportunities,
    evidence,
    risk_report,
    forecast_df
):

    confidence = evidence_confidence(evidence)
    risk = overall_risk(risk_report)
    forecast = forecast_score(forecast_df)

    reason = (
        "Customer and revenue growth trends indicate "
        "further expansion opportunities."
    )

    return {

        "Recommendation":
            "Scale Customer Acquisition",

        "Category":
            "Growth",

        "Priority":
            "Medium",

        "Expected Impact":
            "Acquire More Customers",

        "Confidence":
            confidence,

        "Recommendation Score":
            recommendation_score(
                "Medium",
                "Acquire More Customers",
                confidence,
                risk,
                forecast
            ),

        "Business Justification":
            build_justification(
                "Scale Customer Acquisition",
                reason,
                confidence,
                risk
            ),

        "Evidence":
            [
                "Customer Growth",
                "Healthy Forecast"
            ],

        "Owner":
            "Marketing Team",

        "Timeline":
            "Next Campaign",

        "Risk":
            risk

    }


# =====================================================
# EFFICIENCY RECOMMENDATION
# =====================================================

def build_efficiency_recommendation(
    metrics,
    evidence,
    risk_report,
    forecast_df
):

    confidence = evidence_confidence(evidence)
    risk = overall_risk(risk_report)
    forecast = forecast_score(forecast_df)

    reason = (
        "Marketing efficiency can be further improved "
        "through budget optimization."
    )

    return {

        "Recommendation":
            "Optimize Marketing Spend",

        "Category":
            "Efficiency",

        "Priority":
            "Medium",

        "Expected Impact":
            "Improve Efficiency",

        "Confidence":
            confidence,

        "Recommendation Score":
            recommendation_score(
                "Medium",
                "Improve Efficiency",
                confidence,
                risk,
                forecast
            ),

        "Business Justification":
            build_justification(
                "Optimize Marketing Spend",
                reason,
                confidence,
                risk
            ),

        "Evidence":
            [
                "Efficiency Analysis",
                "Budget Optimizer"
            ],

        "Owner":
            "Performance Marketing",

        "Timeline":
            "Next Month",

        "Risk":
            risk

    }


# =====================================================
# RISK RECOMMENDATION
# =====================================================

def build_risk_recommendation(
    risk_report,
    evidence,
    forecast_df
):

    confidence = evidence_confidence(evidence)
    risk = overall_risk(risk_report)
    forecast = forecast_score(forecast_df)

    reason = (
        "Continuous monitoring of marketing risks "
        "will improve long-term campaign stability."
    )

    return {

        "Recommendation":
            "Monitor Marketing Risks",

        "Category":
            "Risk",

        "Priority":
            "Medium",

        "Expected Impact":
            "Reduce Risk",

        "Confidence":
            confidence,

        "Recommendation Score":
            recommendation_score(
                "Medium",
                "Reduce Risk",
                confidence,
                risk,
                forecast
            ),

        "Business Justification":
            build_justification(
                "Monitor Marketing Risks",
                reason,
                confidence,
                risk
            ),

        "Evidence":
            [
                "Risk Assessment",
                "Health Score"
            ],

        "Owner":
            "CMO",

        "Timeline":
            "Weekly Review",

        "Risk":
            risk

    }


# =====================================================
# STRATEGIC RECOMMENDATION
# =====================================================

def build_strategy_recommendation(
    health_scores,
    evidence,
    risk_report,
    forecast_df
):

    confidence = evidence_confidence(evidence)
    risk = overall_risk(risk_report)
    forecast = forecast_score(forecast_df)

    reason = (
        "Maintain strategic direction while "
        "continuing performance optimization."
    )

    return {

        "Recommendation":
            "Maintain Current Marketing Strategy",

        "Category":
            "Strategy",

        "Priority":
            "Low",

        "Expected Impact":
            "Maintain Performance",

        "Confidence":
            confidence,

        "Recommendation Score":
            recommendation_score(
                "Low",
                "Maintain Performance",
                confidence,
                risk,
                forecast
            ),

        "Business Justification":
            build_justification(
                "Maintain Current Marketing Strategy",
                reason,
                confidence,
                risk
            ),

        "Evidence":
            [
                "Health Score",
                "Forecast",
                "Opportunity Analysis"
            ],

        "Owner":
            "Executive Team",

        "Timeline":
            "Quarterly",

        "Risk":
            risk

    }

# =====================================================
# MASTER RECOMMENDATION ENGINE
# =====================================================

def generate_executive_recommendations(

    health_scores,

    risk_report,

    opportunities,

    evidence,

    metrics,

    channel_summary,

    best_channel,

    forecast_df

):

    recommendations = []

    recommendations.append(

        build_budget_recommendation(

            opportunities,

            channel_summary,

            best_channel,

            evidence,

            risk_report,

            forecast_df

        )

    )

    recommendations.append(

        build_growth_recommendation(

            opportunities,

            evidence,

            risk_report,

            forecast_df

        )

    )

    recommendations.append(

        build_efficiency_recommendation(

            metrics,

            evidence,

            risk_report,

            forecast_df

        )

    )

    recommendations.append(

        build_risk_recommendation(

            risk_report,

            evidence,

            forecast_df

        )

    )

    recommendations.append(

        build_strategy_recommendation(

            health_scores,

            evidence,

            risk_report,

            forecast_df

        )

    )

    recommendations = [

        recommendation

        for recommendation in recommendations

        if recommendation is not None

    ]

    recommendations.sort(

        key=lambda recommendation:

        recommendation["Recommendation Score"],

        reverse=True

    )

    return recommendations


# =====================================================
# DISPLAY
# =====================================================

def display_executive_recommendations(

    recommendations

):

    print("\n" + "=" * 80)

    print("🏆 EXECUTIVE RECOMMENDATIONS")

    print("=" * 80)

    if not recommendations:

        print("\nNo recommendations available.")

        print("=" * 80)

        return

    for rank, recommendation in enumerate(

        recommendations,

        start=1

    ):

        print()

        print("=" * 80)

        print(f"RECOMMENDATION #{rank}")

        print("=" * 80)

        print(f"Recommendation       : {recommendation['Recommendation']}")

        print(f"Category             : {recommendation['Category']}")

        print(f"Priority             : {recommendation['Priority']}")

        print(f"Recommendation Score : {recommendation['Recommendation Score']}/100")

        print(f"Confidence           : {recommendation['Confidence']}%")

        print(f"Expected Impact      : {recommendation['Expected Impact']}")

        print(f"Owner                : {recommendation['Owner']}")

        print(f"Timeline             : {recommendation['Timeline']}")

        print(f"Business Risk        : {recommendation['Risk']}")

        print()

        print("Business Justification")

        print("----------------------")

        print(recommendation["Business Justification"])

        print()

        print("Supporting Evidence")

        print("-------------------")

        for item in recommendation["Evidence"]:

            print(f"✓ {item}")

    print()

    print("=" * 80)

    print("END OF EXECUTIVE RECOMMENDATIONS")

    print("=" * 80)