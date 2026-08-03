"""
=====================================================
PROJECT ATLAS
Scenario Simulator
=====================================================

Simulates the impact of reallocating
marketing budget between channels to
estimate revenue and customer outcomes.

Outputs:
- Console Summary
- DataFrame (for Report Generator & Dashboard)
"""

import pandas as pd
import numpy as np


# =====================================================
# SCENARIO SIMULATOR
# =====================================================

def simulate_budget_shift(
    df,
    increase_channel,
    decrease_channel,
    shift_percent=10
):
    """
    Simulate moving marketing budget
    from one channel to another.

    Returns
    -------
    pandas.DataFrame
        Scenario simulation summary.
    """

    print("\n" + "=" * 65)
    print("📊 SCENARIO SIMULATION")
    print("=" * 65)

    # -------------------------------------------------
    # Channel Summary
    # -------------------------------------------------

    summary = (

        df

        .groupby("channel")

        .agg({

            "spend": "sum",

            "revenue": "sum",

            "new_customers": "sum"

        })

    )

    summary["ROAS"] = np.where(

        summary["spend"] > 0,

        summary["revenue"] / summary["spend"],

        0

    )

    # -------------------------------------------------
    # Validate Inputs
    # -------------------------------------------------

    if increase_channel not in summary.index:

        print(f"Channel '{increase_channel}' not found.")
        return pd.DataFrame()

    if decrease_channel not in summary.index:

        print(f"Channel '{decrease_channel}' not found.")
        return pd.DataFrame()

    # -------------------------------------------------
    # Budget Shift
    # -------------------------------------------------

    spend_from = summary.loc[decrease_channel, "spend"]

    shifted_budget = spend_from * (shift_percent / 100)

    lost_revenue = (

        shifted_budget *

        summary.loc[decrease_channel, "ROAS"]

    )

    gained_revenue = (

        shifted_budget *

        summary.loc[increase_channel, "ROAS"]

    )

    net_gain = gained_revenue - lost_revenue

    # -------------------------------------------------
    # Customer Estimation
    # -------------------------------------------------

    if summary.loc[increase_channel, "spend"] > 0:

        customers_per_rupee = (

            summary.loc[increase_channel, "new_customers"]

            /

            summary.loc[increase_channel, "spend"]

        )

    else:

        customers_per_rupee = 0

    estimated_customers = (

        shifted_budget *

        customers_per_rupee

    )

    # -------------------------------------------------
    # Display
    # -------------------------------------------------

    print(f"Increase Budget      : {increase_channel}")
    print(f"Reduce Budget        : {decrease_channel}")
    print(f"Budget Shift         : {shift_percent}%")

    print()

    print(f"Budget Shift Amount      : ₹{shifted_budget:,.2f}")
    print(f"Estimated Revenue Gain   : ₹{net_gain:,.2f}")
    print(f"Estimated New Customers  : {estimated_customers:,.0f}")

    print()

    if net_gain > 0:

        recommendation = (
            "This reallocation is expected to improve "
            "marketing performance."
        )

        print("✅ Recommendation")
        print(recommendation)

    else:

        recommendation = (
            "This reallocation is not expected to improve "
            "marketing performance."
        )

        print("⚠ Recommendation")
        print(recommendation)

    print()

    print("📌 EXECUTIVE SUMMARY")

    print(
        f"• Reallocating {shift_percent}% of the budget from "
        f"{decrease_channel} to {increase_channel} is projected "
        f"to change revenue by ₹{net_gain:,.2f} and acquire "
        f"approximately {estimated_customers:,.0f} additional customers."
    )

    print("=" * 65)

    # -------------------------------------------------
    # Return DataFrame
    # -------------------------------------------------

    scenario_df = pd.DataFrame({

        "Increase Channel": [increase_channel],

        "Decrease Channel": [decrease_channel],

        "Budget Shift %": [shift_percent],

        "Budget Shift Amount": [round(shifted_budget, 2)],

        "Estimated Revenue Gain": [round(net_gain, 2)],

        "Estimated New Customers": [round(estimated_customers)],

        "Recommendation": [recommendation]

    })

    return scenario_df