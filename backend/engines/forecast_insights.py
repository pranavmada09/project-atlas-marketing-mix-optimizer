"""
=====================================================
PROJECT ATLAS
Forecast Insights Engine
=====================================================

Generates business insights from the
three-month forecast to help interpret
future marketing performance.

Outputs:
- Console Summary
- DataFrame (for Report Generator & Dashboard)
"""

import pandas as pd


# =====================================================
# FORECAST INSIGHTS
# =====================================================

def forecast_insights(forecast_df):
    """
    Generate forecast insights.

    Returns
    -------
    pandas.DataFrame
        Forecast insights summary.
    """

    print("\n" + "=" * 65)
    print("🔮 FORECAST INSIGHTS")
    print("=" * 65)

    start = forecast_df.iloc[0]
    end = forecast_df.iloc[-1]

    revenue_growth = (
        (
            (end["revenue"] - start["revenue"])
            / start["revenue"]
        ) * 100
        if start["revenue"] > 0
        else 0
    )

    customer_growth = (
        (
            (end["new_customers"] - start["new_customers"])
            / start["new_customers"]
        ) * 100
        if start["new_customers"] > 0
        else 0
    )

    spend_growth = (
        (
            (end["spend"] - start["spend"])
            / start["spend"]
        ) * 100
        if start["spend"] > 0
        else 0
    )

    roas_change = end["ROAS"] - start["ROAS"]

    print(f"Projected Revenue Growth : {revenue_growth:.2f}%")
    print(f"Projected Spend Growth   : {spend_growth:.2f}%")
    print(f"Projected Customer Growth: {customer_growth:.2f}%")
    print(f"Projected ROAS Change    : {roas_change:.2f}")

    print("\n📊 Business Interpretation")

    if revenue_growth >= 10:

        revenue_insight = "Revenue is expected to grow strongly."

    elif revenue_growth > 0:

        revenue_insight = "Revenue is expected to grow steadily."

    else:

        revenue_insight = "Revenue growth is slowing."

    print(f"• {revenue_insight}")

    if roas_change > 0:

        efficiency_insight = "Marketing efficiency is improving."

    else:

        efficiency_insight = "Marketing efficiency is declining."

    print(f"• {efficiency_insight}")

    if spend_growth > revenue_growth:

        spend_insight = "Spend is increasing faster than revenue."

    else:

        spend_insight = "Revenue is growing faster than marketing spend."

    print(f"• {spend_insight}")

    print("\n💡 Recommendation")

    if revenue_growth >= 10:

        recommendation = (
            "Increase investment in high-performing "
            "marketing channels."
        )

    elif revenue_growth > 0:

        recommendation = (
            "Maintain the current marketing strategy "
            "while optimizing campaign efficiency."
        )

    else:

        recommendation = (
            "Review marketing spend allocation and "
            "optimize underperforming channels."
        )

    print(f"• {recommendation}")

    print("=" * 65)

    # -------------------------------------------------
    # Return DataFrame
    # -------------------------------------------------

    forecast_insights_df = pd.DataFrame({

        "Projected Revenue Growth (%)": [round(revenue_growth, 2)],

        "Projected Spend Growth (%)": [round(spend_growth, 2)],

        "Projected Customer Growth (%)": [round(customer_growth, 2)],

        "Projected ROAS Change": [round(roas_change, 2)],

        "Revenue Insight": [revenue_insight],

        "Efficiency Insight": [efficiency_insight],

        "Spend Insight": [spend_insight],

        "Recommendation": [recommendation]

    })

    return forecast_insights_df