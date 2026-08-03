"""
=====================================================
PROJECT ATLAS
Risk Engine
=====================================================

Evaluates business risks using
Growth, Efficiency and Forecast
metrics to support executive
decision making.
"""


# =====================================================
# REVENUE RISK
# =====================================================

def evaluate_revenue_risk(avg_growth):

    revenue_growth = avg_growth.get("revenue", 0)

    if revenue_growth >= 8:

        return {

            "Risk": "Revenue Growth",

            "Severity": "Low",

            "Probability": 20,

            "Impact": "Medium",

            "Reason": "Revenue is growing consistently."

        }

    elif revenue_growth >= 3:

        return {

            "Risk": "Revenue Growth",

            "Severity": "Medium",

            "Probability": 55,

            "Impact": "High",

            "Reason": "Revenue growth is slowing."

        }

    return {

        "Risk": "Revenue Growth",

        "Severity": "High",

        "Probability": 85,

        "Impact": "High",

        "Reason": "Revenue growth is critically low."

    }


# =====================================================
# CPA RISK
# =====================================================

def evaluate_cpa_risk(monthly):

    latest = monthly.iloc[-1]["CPA"]

    if latest < 250:

        severity = "Low"
        probability = 20

    elif latest < 400:

        severity = "Medium"
        probability = 60

    else:

        severity = "High"
        probability = 90

    return {

        "Risk": "Cost Per Acquisition",

        "Severity": severity,

        "Probability": probability,

        "Impact": "High",

        "Reason": f"Current CPA = {latest:.2f}"

    }


# =====================================================
# ROAS RISK
# =====================================================

def evaluate_roas_risk(monthly):

    latest = monthly.iloc[-1]["ROAS"]

    if latest >= 5:

        severity = "Low"
        probability = 15

    elif latest >= 3:

        severity = "Medium"
        probability = 50

    else:

        severity = "High"
        probability = 85

    return {

        "Risk": "Marketing Efficiency",

        "Severity": severity,

        "Probability": probability,

        "Impact": "High",

        "Reason": f"Current ROAS = {latest:.2f}"

    }


# =====================================================
# FORECAST RISK
# =====================================================

def evaluate_forecast_risk(forecast_df):

    first = forecast_df.iloc[0]["revenue"]
    last = forecast_df.iloc[-1]["revenue"]

    growth = (

        ((last - first) / first) * 100

        if first > 0

        else 0

    )

    if growth >= 10:

        severity = "Low"
        probability = 20

    elif growth >= 5:

        severity = "Medium"
        probability = 55

    else:

        severity = "High"
        probability = 80

    return {

        "Risk": "Future Revenue",

        "Severity": severity,

        "Probability": probability,

        "Impact": "Medium",

        "Reason": f"Forecast Growth = {growth:.2f}%"

    }


# =====================================================
# MASTER RISK ENGINE
# =====================================================

def generate_risk_report(
    monthly,
    avg_growth,
    forecast_df
):

    risks = [

        evaluate_revenue_risk(avg_growth),

        evaluate_cpa_risk(monthly),

        evaluate_roas_risk(monthly),

        evaluate_forecast_risk(forecast_df)

    ]

    return risks


# =====================================================
# DISPLAY
# =====================================================

def display_risk_report(risks):

    print("\n" + "=" * 70)
    print("⚠ BUSINESS RISK ASSESSMENT")
    print("=" * 70)

    for risk in risks:

        print()

        print(f"Risk              : {risk['Risk']}")
        print(f"Severity          : {risk['Severity']}")
        print(f"Probability       : {risk['Probability']}%")
        print(f"Business Impact   : {risk['Impact']}")
        print(f"Reason            : {risk['Reason']}")

    print("=" * 70)