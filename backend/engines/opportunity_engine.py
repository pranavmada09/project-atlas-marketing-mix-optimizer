"""
=====================================================
PROJECT ATLAS
Opportunity Engine
=====================================================

Identifies business opportunities using
marketing performance, customer acquisition,
forecasting and channel performance.
"""


# =====================================================
# REVENUE OPPORTUNITY
# =====================================================

def identify_revenue_opportunity(monthly):

    latest = monthly.iloc[-1]

    if latest["ROAS"] >= 5:

        return {

            "Opportunity": "Revenue Expansion",

            "Category": "Growth",

            "Priority": "High",

            "Expected Impact": "Increase Revenue",

            "Confidence": 95,

            "Reason":
                "High ROAS indicates capacity to scale.",

            "Recommendation":
                "Increase investment in high-performing marketing campaigns.",

            "Evidence": [
                f"ROAS = {latest['ROAS']:.2f}"
            ]

        }

    return None


# =====================================================
# CUSTOMER OPPORTUNITY
# =====================================================

def identify_customer_opportunity(monthly):

    latest = monthly.iloc[-1]

    if latest["CAC"] < 400:

        return {

            "Opportunity": "Customer Acquisition Scaling",

            "Category": "Customer",

            "Priority": "Medium",

            "Expected Impact": "Acquire More Customers",

            "Confidence": 85,

            "Reason":
                "Customer acquisition remains efficient.",

            "Recommendation":
                "Scale acquisition campaigns while maintaining CAC.",

            "Evidence": [
                f"CAC = ₹{latest['CAC']:.2f}"
            ]

        }

    return None


# =====================================================
# FORECAST OPPORTUNITY
# =====================================================

def identify_forecast_opportunity(forecast_df):

    first = forecast_df.iloc[0]["revenue"]

    last = forecast_df.iloc[-1]["revenue"]

    growth = (

        ((last - first) / first) * 100

        if first > 0

        else 0

    )

    if growth > 8:

        return {

            "Opportunity": "Forecast Revenue Growth",

            "Category": "Forecast",

            "Priority": "High",

            "Expected Impact": "Increase Revenue",

            "Confidence": 90,

            "Reason":
                "Forecast predicts sustained revenue growth.",

            "Recommendation":
                "Prepare additional marketing budget to capitalize on forecasted growth.",

            "Evidence": [
                f"Forecast Growth = {growth:.2f}%"
            ]

        }

    return None


# =====================================================
# CHANNEL OPPORTUNITY
# =====================================================

def identify_channel_opportunity(channel_summary, best_channel):

    best_roas = channel_summary.loc[best_channel, "ROAS"]

    best_cpa = channel_summary.loc[best_channel, "CPA"]

    return {

        "Opportunity": f"Scale {best_channel} Campaigns",

        "Category": "Channel",

        "Priority": "High",

        "Expected Impact": "Increase Revenue",

        "Confidence": 96,

        "Reason":
            f"{best_channel} is the best-performing channel.",

        "Recommendation":
            f"Increase {best_channel} budget by 10–15% while monitoring ROAS.",

        "Evidence": [

            f"Highest ROAS = {best_roas:.2f}",

            f"CPA = ₹{best_cpa:.2f}"

        ]

    }


# =====================================================
# MASTER ENGINE
# =====================================================

def generate_opportunity_report(

    monthly,

    forecast_df,

    channel_summary,

    best_channel

):

    opportunities = []

    revenue = identify_revenue_opportunity(monthly)

    if revenue:
        opportunities.append(revenue)

    customer = identify_customer_opportunity(monthly)

    if customer:
        opportunities.append(customer)

    forecast = identify_forecast_opportunity(forecast_df)

    if forecast:
        opportunities.append(forecast)

    channel = identify_channel_opportunity(
        channel_summary,
        best_channel
    )

    opportunities.append(channel)

    return opportunities


# =====================================================
# DISPLAY
# =====================================================

def display_opportunity_report(opportunities):

    print("\n" + "=" * 70)

    print("🚀 BUSINESS OPPORTUNITIES")

    print("=" * 70)

    if not opportunities:

        print("No major opportunities detected.")

        return

    for item in opportunities:

        print()

        print(f"Opportunity         : {item['Opportunity']}")
        print(f"Category            : {item['Category']}")
        print(f"Priority            : {item['Priority']}")
        print(f"Expected Impact     : {item['Expected Impact']}")
        print(f"Confidence          : {item['Confidence']}%")
        print(f"Reason              : {item['Reason']}")
        print(f"Recommendation      : {item['Recommendation']}")

        print()

        print("Supporting Evidence")

        for evidence in item["Evidence"]:

            print(f"   ✓ {evidence}")

        print("-" * 70)

    print("=" * 70)