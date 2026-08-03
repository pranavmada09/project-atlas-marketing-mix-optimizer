"""
=====================================================
PROJECT ATLAS
Executive Recommendation Engine
=====================================================
"""


# =====================================================
# DECISION SCORE
# =====================================================

def calculate_decision_score(

    health,

    risks,

    opportunities

):

    score = 0

    score += health["Overall"] * 0.50

    high_risk = sum(

        1

        for risk in risks

        if risk["Severity"] == "High"

    )

    score -= high_risk * 10

    score += len(opportunities) * 8

    return max(min(round(score),100),0)


# =====================================================
# PRIORITY
# =====================================================

def get_priority(score):

    if score >= 90:

        return "Critical"

    elif score >= 75:

        return "High"

    elif score >= 60:

        return "Medium"

    return "Low"


# =====================================================
# CONFIDENCE
# =====================================================

def get_confidence(score):

    if score >= 90:

        return "Very High"

    elif score >= 75:

        return "High"

    elif score >= 60:

        return "Medium"

    return "Low"


# =====================================================
# RECOMMENDATIONS
# =====================================================

def generate_recommendations(

    health,

    risks,

    opportunities,

    evidence

):

    decision_score = calculate_decision_score(

        health,

        risks,

        opportunities

    )

    recommendations = []

    if decision_score >= 75:

        recommendations.append({

            "Recommendation":

                "Increase investment in high-performing marketing channels.",

            "Priority":

                get_priority(decision_score),

            "Decision Score":

                decision_score,

            "Expected Impact":

                "High",

            "Confidence":

                get_confidence(decision_score),

            "Evidence":

                evidence[:5]

        })

    else:

        recommendations.append({

            "Recommendation":

                "Focus on improving marketing efficiency before increasing budget.",

            "Priority":

                get_priority(decision_score),

            "Decision Score":

                decision_score,

            "Expected Impact":

                "Medium",

            "Confidence":

                get_confidence(decision_score),

            "Evidence":

                evidence[:5]

        })

    return recommendations


# =====================================================
# DISPLAY
# =====================================================

def display_recommendations(recommendations):

    print("\n"+"="*70)

    print("🎯 EXECUTIVE RECOMMENDATIONS")

    print("="*70)

    for rec in recommendations:

        print()

        print(f"Recommendation : {rec['Recommendation']}")

        print(f"Priority       : {rec['Priority']}")

        print(f"Decision Score : {rec['Decision Score']}")

        print(f"Expected Impact: {rec['Expected Impact']}")

        print(f"Confidence     : {rec['Confidence']}")

        print()

        print("Evidence")

        for item in rec["Evidence"]:

            print(

                f"   ✓ "

                f"{item['Category']}"

                f" - "

                f"{item['Metric']}"

            )

    print("="*70)