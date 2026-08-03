"""
=====================================================
PROJECT ATLAS
Marketing Insight Engine
=====================================================

Generates executive marketing insights by analyzing
channel performance, revenue contribution, spend
distribution and campaign efficiency.

Outputs:
- Console Summary
- DataFrame (for Report Generator & Dashboard)
"""

import pandas as pd
import numpy as np


# =====================================================
# GENERATE INSIGHTS
# =====================================================

def generate_insights(df):
    """
    Generate executive marketing insights.

    Returns
    -------
    pandas.DataFrame
        Marketing insights summary.
    """

    print("\n" + "=" * 60)
    print("📊 MARKETING INSIGHTS")
    print("=" * 60)

    # =================================================
    # CHANNEL SUMMARY
    # =================================================

    summary = (

        df

        .groupby("channel")

        .agg({

            "spend": "sum",

            "revenue": "sum",

            "clicks": "sum",

            "conversions": "sum",

            "impressions": "sum",

            "new_customers": "sum"

        })

    )

    # =================================================
    # KPI CALCULATIONS
    # =================================================

    summary["ROAS"] = np.where(

        summary["spend"] > 0,

        summary["revenue"] / summary["spend"],

        0

    )

    summary["CTR"] = np.where(

        summary["impressions"] > 0,

        (summary["clicks"] / summary["impressions"]) * 100,

        0

    )

    summary["Conversion Rate"] = np.where(

        summary["clicks"] > 0,

        (summary["conversions"] / summary["clicks"]) * 100,

        0

    )

    summary["CPA"] = np.where(

        summary["conversions"] > 0,

        summary["spend"] / summary["conversions"],

        0

    )

    summary["CPC"] = np.where(

        summary["clicks"] > 0,

        summary["spend"] / summary["clicks"],

        0

    )

    # =================================================
    # BEST PERFORMERS
    # =================================================

    highest_revenue = summary["revenue"].idxmax()
    highest_roas = summary["ROAS"].idxmax()
    highest_ctr = summary["CTR"].idxmax()
    best_conversion = summary["Conversion Rate"].idxmax()
    lowest_cpa = summary["CPA"].idxmin()

    print("\n🏆 BEST PERFORMERS")

    print(f"Highest Revenue      : {highest_revenue}")
    print(f"Highest ROAS         : {highest_roas}")
    print(f"Highest CTR          : {highest_ctr}")
    print(f"Best Conversion Rate : {best_conversion}")
    print(f"Lowest CPA           : {lowest_cpa}")

    # =================================================
    # NEEDS ATTENTION
    # =================================================

    lowest_revenue = summary["revenue"].idxmin()
    lowest_roas = summary["ROAS"].idxmin()
    highest_cpa = summary["CPA"].idxmax()
    lowest_ctr = summary["CTR"].idxmin()

    print("\n⚠ CHANNELS NEEDING ATTENTION")

    print(f"Lowest Revenue : {lowest_revenue}")
    print(f"Lowest ROAS    : {lowest_roas}")
    print(f"Highest CPA    : {highest_cpa}")
    print(f"Lowest CTR     : {lowest_ctr}")

    # =================================================
    # REVENUE CONTRIBUTION
    # =================================================

    print("\n💰 REVENUE CONTRIBUTION")

    revenue_share = (
        summary["revenue"] /
        summary["revenue"].sum()
    ) * 100

    revenue_share = revenue_share.sort_values(
        ascending=False
    )

    for channel, value in revenue_share.items():

        print(f"{channel:<20}{value:.2f}%")

    # =================================================
    # SPEND CONTRIBUTION
    # =================================================

    print("\n💸 SPEND CONTRIBUTION")

    spend_share = (
        summary["spend"] /
        summary["spend"].sum()
    ) * 100

    spend_share = spend_share.sort_values(
        ascending=False
    )

    for channel, value in spend_share.items():

        print(f"{channel:<20}{value:.2f}%")

    # =================================================
    # CHANNEL EFFICIENCY
    # =================================================

    print("\n⭐ CHANNEL EFFICIENCY")

    efficiency = summary[
        [
            "ROAS",
            "CTR",
            "Conversion Rate"
        ]
    ].mean(axis=1)

    efficiency = efficiency.sort_values(
        ascending=False
    )

    for channel, score in efficiency.items():

        print(f"{channel:<20}{score:.2f}")

    # =================================================
    # EXECUTIVE INSIGHT
    # =================================================

    print("\n📌 EXECUTIVE INSIGHT")

    insight_1 = (
        f"{highest_roas} is the strongest-performing "
        "marketing channel based on ROAS."
    )

    insight_2 = (
        f"{lowest_roas} should be reviewed for "
        "campaign optimization."
    )

    if revenue_share.iloc[0] > 40:

        insight_3 = (
            "Revenue is highly concentrated in a "
            "single marketing channel."
        )

    else:

        insight_3 = (
            "Revenue is well distributed across "
            "multiple marketing channels."
        )

    print(f"• {insight_1}")
    print(f"• {insight_2}")
    print(f"• {insight_3}")

    print("=" * 60)

    # =================================================
    # RETURN DATAFRAME
    # =================================================

    insights_df = pd.DataFrame({

        "Insight": [

            insight_1,

            insight_2,

            insight_3

        ]

    })

    return insights_df