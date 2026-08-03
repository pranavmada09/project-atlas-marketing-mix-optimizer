"""
=====================================================
PROJECT ATLAS
Budget Planning Engine
=====================================================

Evaluates custom marketing budget allocations entered
by the CMO and projects future marketing performance.

This engine powers the interactive ₹50L Budget Planner.

Outputs
-------
1. Channel-level projections (DataFrame)
2. Portfolio summary (dictionary)

No console output.
No visualization.
Pure business logic.
"""

import pandas as pd
import numpy as np


# =====================================================
# EVALUATE BUDGET PLAN
# =====================================================

def evaluate_budget_plan(
    df,
    allocations
):
    """
    Evaluate a custom budget allocation.

    Parameters
    ----------
    df : pandas.DataFrame

    allocations : dict

        Example

        {
            "Email": 1000000,
            "Google Search": 800000,
            ...
        }

    Returns
    -------
    channel_results : pandas.DataFrame

    portfolio_summary : dict
    """

    # =================================================
    # VALIDATION
    # =================================================

    if not isinstance(allocations, dict):

        raise TypeError(
            "allocations must be a dictionary."
        )

    if len(allocations) == 0:

        raise ValueError(
            "No channel allocations provided."
        )

    # =================================================
    # CHANNEL SUMMARY
    # =================================================

    summary = (

        df

        .groupby("channel")

        .agg({

            "spend": "sum",

            "revenue": "sum",

            "impressions": "sum",

            "clicks": "sum",

            "conversions": "sum",

            "new_customers": "sum"

        })

    )

    # =================================================
    # HISTORICAL KPI CALCULATIONS
    # =================================================

    summary["ROAS"] = np.where(

        summary["spend"] > 0,

        summary["revenue"] /
        summary["spend"],

        0

    )

    summary["CTR"] = np.where(

        summary["impressions"] > 0,

        (
            summary["clicks"] /
            summary["impressions"]
        ) * 100,

        0

    )

    summary["Conversion Rate"] = np.where(

        summary["clicks"] > 0,

        (
            summary["conversions"] /
            summary["clicks"]
        ) * 100,

        0

    )

    summary["CPA"] = np.where(

        summary["conversions"] > 0,

        summary["spend"] /
        summary["conversions"],

        0

    )

    # =================================================
    # HISTORICAL EFFICIENCY
    # =================================================

    summary["Customers per Rupee"] = np.where(

        summary["spend"] > 0,

        summary["new_customers"] /
        summary["spend"],

        0

    )

    summary["Revenue per Rupee"] = np.where(

        summary["spend"] > 0,

        summary["revenue"] /
        summary["spend"],

        0

    )

    # =================================================
    # APPLY USER ALLOCATIONS
    # =================================================

    summary["Allocated Budget"] = (

        summary.index

        .map(allocations)

        .fillna(0)

    )

    total_budget = summary[
        "Allocated Budget"
    ].sum()

    summary["Allocation %"] = np.where(

        total_budget > 0,

        (

            summary["Allocated Budget"]

            /

            total_budget

        ) * 100,

        0

    )

    # =================================================
    # PROJECTED BUSINESS RESULTS
    # =================================================

    summary["Projected Revenue"] = (

        summary["Allocated Budget"]

        *

        summary["Revenue per Rupee"]

    )

    summary["Projected Customers"] = (

        summary["Allocated Budget"]

        *

        summary["Customers per Rupee"]

    )

    summary["Projected ROAS"] = np.where(

        summary["Allocated Budget"] > 0,

        summary["Projected Revenue"]

        /

        summary["Allocated Budget"],

        0

    )

        # =================================================
    # CHANNEL PERFORMANCE RATING
    # =================================================

    conditions = [

        summary["Projected ROAS"] >= 8,

        summary["Projected ROAS"] >= 6,

        summary["Projected ROAS"] >= 4,

        summary["Projected ROAS"] >= 2

    ]

    ratings = [

        "Excellent",

        "High",

        "Moderate",

        "Monitor"

    ]

    summary["Performance Rating"] = np.select(

        conditions,

        ratings,

        default="Low"

    )

    # =================================================
    # CHANNEL RANKING
    # =================================================

    summary["Rank"] = (

        summary["Projected Revenue"]

        .rank(

            ascending=False,

            method="dense"

        )

        .astype(int)

    )

    summary = summary.sort_values(

        "Rank"

    )

    # =================================================
    # PORTFOLIO SUMMARY
    # =================================================

    projected_revenue = summary[
        "Projected Revenue"
    ].sum()

    projected_customers = summary[
        "Projected Customers"
    ].sum()

    projected_roas = (

        projected_revenue / total_budget

        if total_budget > 0

        else 0

    )

    weighted_ctr = (

        (

            summary["CTR"]

            *

            summary["Allocated Budget"]

        ).sum()

        /

        total_budget

        if total_budget > 0

        else 0

    )

    weighted_conversion = (

        (

            summary["Conversion Rate"]

            *

            summary["Allocated Budget"]

        ).sum()

        /

        total_budget

        if total_budget > 0

        else 0

    )

    weighted_cpa = (

        (

            summary["CPA"]

            *

            summary["Allocated Budget"]

        ).sum()

        /

        total_budget

        if total_budget > 0

        else 0

    )

    # =================================================
    # CLEAN OUTPUT TABLE
    # =================================================

    channel_results = summary[

        [

            "Allocated Budget",

            "Allocation %",

            "ROAS",

            "Projected Revenue",

            "Projected Customers",

            "CTR",

            "Conversion Rate",

            "CPA",

            "Projected ROAS",

            "Performance Rating",

            "Rank"

        ]

    ].round(2)

    channel_results = channel_results.reset_index()

    # =================================================
    # PORTFOLIO SUMMARY
    # =================================================

    portfolio_summary = {

        "Total Budget": round(total_budget, 2),

        "Projected Revenue": round(projected_revenue, 2),

        "Projected ROAS": round(projected_roas, 2),

        "Projected Customers": round(projected_customers, 0),

        "Average CTR": round(weighted_ctr, 2),

        "Average Conversion Rate": round(

            weighted_conversion,

            2

        ),

        "Average CPA": round(weighted_cpa, 2),

        "Number of Channels": len(channel_results)

    }

    # =================================================
    # RETURN
    # =================================================

    return (

        channel_results,

        portfolio_summary

    )