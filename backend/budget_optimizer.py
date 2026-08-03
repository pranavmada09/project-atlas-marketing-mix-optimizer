"""
=====================================================
PROJECT ATLAS
Budget Optimizer
=====================================================

Recommends an optimized marketing budget allocation
based on channel ROAS while preserving the total
marketing budget.

Outputs:
- Console Summary
- DataFrame (for Report Generator & Dashboard)
"""

import pandas as pd
import numpy as np


# =====================================================
# BUDGET OPTIMIZER
# =====================================================

def optimize_budget(df):
    """
    Optimize marketing budget allocation using ROAS.

    Returns
    -------
    pandas.DataFrame
        Budget optimization summary.
    """

    print("\n" + "=" * 60)
    print("💰 BUDGET ALLOCATION OPTIMIZER")
    print("=" * 60)

    # -------------------------------------------------
    # Channel Summary
    # -------------------------------------------------

    summary = (

        df

        .groupby("channel")

        .agg({

            "spend": "sum",

            "revenue": "sum"

        })

    )

    # -------------------------------------------------
    # ROAS
    # -------------------------------------------------

    summary["ROAS"] = np.where(

        summary["spend"] > 0,

        summary["revenue"] / summary["spend"],

        0

    )

    total_budget = summary["spend"].sum()

    summary["Current Budget %"] = (

        summary["spend"]

        /

        total_budget

    ) * 100

    roas_sum = summary["ROAS"].sum()

    if roas_sum > 0:

        summary["Recommended Budget %"] = (

            summary["ROAS"]

            /

            roas_sum

        ) * 100

    else:

        summary["Recommended Budget %"] = (

            summary["Current Budget %"]

        )

    summary["Budget Change %"] = (

        summary["Recommended Budget %"]

        -

        summary["Current Budget %"]

    )

    summary["Recommended Spend"] = (

        summary["Recommended Budget %"]

        / 100

    ) * total_budget

    # -------------------------------------------------
    # Display
    # -------------------------------------------------

    display_df = summary[
        [
            "Current Budget %",
            "Recommended Budget %",
            "Budget Change %",
            "Recommended Spend"
        ]
    ].round(2)

    print(display_df)

    top_channels = (

        summary

        .sort_values(

            "Budget Change %",

            ascending=False

        )

        .head(3)

    )

    bottom_channels = (

        summary

        .sort_values(

            "Budget Change %"

        )

        .head(3)

    )

    print("\n📈 TOP OPPORTUNITY CHANNELS\n")
    print(top_channels[["Budget Change %"]].round(2))

    print("\n📉 REDUCE BUDGET FROM\n")
    print(bottom_channels[["Budget Change %"]].round(2))

    print("\n📌 EXECUTIVE RECOMMENDATION")

    best_channel = top_channels.index[0]
    worst_channel = bottom_channels.index[0]

    print(
        f"• Increase investment in {best_channel} "
        "to capitalize on higher marketing efficiency."
    )

    print(
        f"• Reduce investment in {worst_channel} "
        "and reallocate budget to stronger-performing channels."
    )

    print("=" * 60)

    # -------------------------------------------------
    # Return DataFrame
    # -------------------------------------------------

    return display_df.reset_index()