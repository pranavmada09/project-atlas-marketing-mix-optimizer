"""
=====================================================
PROJECT ATLAS
Evidence Engine
=====================================================

Builds standardized evidence from the
Health Score, Risk Engine and Opportunity Engine
to support executive decision-making.
"""


# =====================================================
# HEALTH EVIDENCE
# =====================================================

def build_health_evidence(health):
    """
    Build evidence from the Health Score Engine.
    """

    evidence = []

    for category in [

        "Growth",
        "Efficiency",
        "Engagement",
        "Budget",
        "Future"

    ]:

        score = health[category]

        evidence.append({

            "Source": "Health Engine",

            "Category": "Health",

            "Metric": category,

            "Value": score,

            "Display Value": f"{score:.2f}/100",

            "Business Meaning":
                f"{category} performance score is {score:.2f}/100.",

            "Impact":
                "Positive"
                if score >= 80
                else "Neutral"
                if score >= 60
                else "Negative",

            "Confidence": 90

        })

    return evidence


# =====================================================
# RISK EVIDENCE
# =====================================================

def build_risk_evidence(risks):
    """
    Build evidence from the Risk Engine.
    """

    evidence = []

    for risk in risks:

        if risk["Severity"] == "Low":
            confidence = 95

        elif risk["Severity"] == "Medium":
            confidence = 90

        else:
            confidence = 85

        evidence.append({

            "Source": "Risk Engine",

            "Category": "Risk",

            "Metric": risk["Risk"],

            "Value": risk["Severity"],

            "Display Value": f"{risk['Severity']} Severity",

            "Business Meaning":
                risk["Reason"],

            "Impact":
                "Negative"
                if risk["Severity"] == "High"
                else "Neutral"
                if risk["Severity"] == "Medium"
                else "Positive",

            "Confidence": confidence

        })

    return evidence


# =====================================================
# OPPORTUNITY EVIDENCE
# =====================================================

def build_opportunity_evidence(opportunities):
    """
    Build evidence from the Opportunity Engine.
    """

    evidence = []

    for opportunity in opportunities:

        evidence.append({

            "Source": "Opportunity Engine",

            "Category": "Opportunity",

            "Metric": opportunity["Opportunity"],

            "Value": opportunity["Expected Impact"],

            "Display Value": opportunity["Expected Impact"],

            "Business Meaning":
                opportunity["Reason"],

            "Impact": "Positive",

            "Confidence": opportunity["Confidence"]

        })

    return evidence


# =====================================================
# MASTER EVIDENCE ENGINE
# =====================================================

def build_evidence(
    health,
    risks,
    opportunities
):
    """
    Combine evidence from all intelligence engines
    into one standardized evidence table.
    """

    evidence = []

    evidence.extend(

        build_health_evidence(
            health
        )

    )

    evidence.extend(

        build_risk_evidence(
            risks
        )

    )

    evidence.extend(

        build_opportunity_evidence(
            opportunities
        )

    )

    evidence = sorted(

        evidence,

        key=lambda x: x["Confidence"],

        reverse=True

    )

    return evidence


# =====================================================
# DISPLAY
# =====================================================

def display_evidence(evidence):

    print("\n" + "=" * 70)

    print("📑 DECISION EVIDENCE")

    print("=" * 70)

    if not evidence:

        print("No supporting evidence available.")
        print("=" * 70)
        return

    for item in evidence:

        print()

        print(f"Source            : {item['Source']}")
        print(f"Category          : {item['Category']}")
        print(f"Metric            : {item['Metric']}")
        print(f"Value             : {item['Display Value']}")
        print(f"Insight           : {item['Business Meaning']}")
        print(f"Impact            : {item['Impact']}")
        print(f"Confidence        : {item['Confidence']}%")

        print("-" * 70)

    print("=" * 70)