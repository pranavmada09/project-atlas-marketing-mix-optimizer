"""
=====================================================
PROJECT ATLAS
Recommendation Scoring Engine
=====================================================
"""


# =====================================================
# IMPACT SCORE
# =====================================================

def impact_score(impact):

    mapping = {

        "High": 100,

        "Medium": 70,

        "Low": 40,

        "Increase Revenue": 100,

        "Acquire More Customers": 85,

        "Sustain Revenue": 70

    }

    return mapping.get(impact, 60)


# =====================================================
# PRIORITY SCORE
# =====================================================

def priority_score(priority):

    mapping = {

        "High": 100,

        "Medium": 70,

        "Low": 40

    }

    return mapping.get(priority, 60)


# =====================================================
# RISK SCORE
# =====================================================

def risk_score(risk_level):

    mapping = {

        "Low": 100,

        "Medium": 60,

        "High": 20

    }

    return mapping.get(risk_level, 60)


# =====================================================
# FORECAST SCORE
# =====================================================

def forecast_score(forecast_growth):

    if forecast_growth >= 10:

        return 100

    elif forecast_growth >= 5:

        return 70

    return 40


# =====================================================
# CALCULATE SCORE
# =====================================================

def calculate_recommendation_score(

    recommendation,

    evidence_confidence,

    risk_level,

    forecast_growth

):

    impact = impact_score(

        recommendation["Expected Impact"]

    )

    priority = priority_score(

        recommendation["Priority"]

    )

    risk = risk_score(

        risk_level

    )

    forecast = forecast_score(

        forecast_growth

    )

    score = (

        evidence_confidence * 0.30 +

        impact * 0.25 +

        priority * 0.20 +

        risk * 0.15 +

        forecast * 0.10

    )

    return round(score, 2)


# =====================================================
# SCORE ALL RECOMMENDATIONS
# =====================================================

def score_recommendations(

    recommendations,

    evidence,

    risk_report,

    forecast_growth

):

    if len(evidence) == 0:

        evidence_confidence = 70

    else:

        evidence_confidence = (

            sum(

                item["Confidence"]

                for item in evidence

            )

            /

            len(evidence)

        )

    if len(risk_report) == 0:

        overall_risk = "Medium"

    else:

        severity_order = {

            "High": 3,

            "Medium": 2,

            "Low": 1

        }

        highest = max(

            risk_report,

            key=lambda x: severity_order[

                x["Severity"]

            ]

        )

        overall_risk = highest["Severity"]

    for recommendation in recommendations:

        recommendation["Recommendation Score"] = (

            calculate_recommendation_score(

                recommendation,

                evidence_confidence,

                overall_risk,

                forecast_growth

            )

        )

    recommendations.sort(

        key=lambda x: x["Recommendation Score"],

        reverse=True

    )

    return recommendations


# =====================================================
# DISPLAY
# =====================================================

def display_scored_recommendations(

    recommendations

):

    print("\n" + "=" * 70)

    print("🏆 RECOMMENDATION SCORES")

    print("=" * 70)

    for item in recommendations:

        print()

        print(

            f"{item['Recommendation']}"

        )

        print(

            f"Score : "

            f"{item['Recommendation Score']}/100"

        )

        print(

            f"Priority : "

            f"{item['Priority']}"

        )

        print("-" * 70)

    print("=" * 70)