"""
=====================================================
PROJECT ATLAS
Forecast Engine
=====================================================

This module prepares monthly marketing data,
calculates growth trends, forecasts future
performance, and displays forecasting insights.
"""

import pandas as pd
import numpy as np


# =====================================================
# FORECAST METRICS
# =====================================================

FORECAST_METRICS = [

    "spend",

    "revenue",

    "impressions",

    "clicks",

    "conversions",

    "new_customers",

    "ROAS",

    "CTR",

    "Conversion Rate",

    "CPA",

    "CAC"

]


# =====================================================
# PREPARE MONTHLY DATA
# =====================================================

def prepare_monthly_data(df):
    """
    Prepare monthly marketing data
    for forecasting and trend analysis.
    """

    data = df.copy()

    data["date"] = pd.to_datetime(data["date"])

    monthly = (

        data

        .groupby(

            pd.Grouper(

                key="date",

                freq="ME"

            )

        )

        .agg({

            "spend": "sum",

            "revenue": "sum",

            "impressions": "sum",

            "clicks": "sum",

            "conversions": "sum",

            "new_customers": "sum"

        })

        .reset_index()

    )

    # -------------------------------------------------

    # Marketing KPIs

    # -------------------------------------------------

    monthly["ROAS"] = np.where(

        monthly["spend"] > 0,

        monthly["revenue"] / monthly["spend"],

        0

    )

    monthly["CTR"] = np.where(

        monthly["impressions"] > 0,

        (monthly["clicks"] / monthly["impressions"]) * 100,

        0

    )

    monthly["Conversion Rate"] = np.where(

        monthly["clicks"] > 0,

        (monthly["conversions"] / monthly["clicks"]) * 100,

        0

    )

    monthly["CPA"] = np.where(

        monthly["conversions"] > 0,

        monthly["spend"] / monthly["conversions"],

        0

    )

    monthly["CAC"] = np.where(

        monthly["new_customers"] > 0,

        monthly["spend"] / monthly["new_customers"],

        0

    )

    return monthly


# =====================================================
# DISPLAY MONTHLY SUMMARY
# =====================================================

def display_monthly_summary(monthly):

    print("\n" + "=" * 65)
    print("📅 MONTHLY PERFORMANCE SUMMARY")
    print("=" * 65)

    display_df = monthly.copy()

    numeric_cols = display_df.select_dtypes(

        include=np.number

    ).columns

    display_df[numeric_cols] = (

        display_df[numeric_cols]

        .round(2)

    )

    print(display_df.to_string(index=False))


# =====================================================
# CALCULATE MONTHLY GROWTH
# =====================================================

def calculate_growth(monthly):
    """
    Calculate month-over-month growth
    for all forecast metrics.
    """

    growth = monthly.copy()

    for metric in FORECAST_METRICS:

        growth[f"{metric}_Growth"] = (

            growth[metric]

            .pct_change()

            * 100

        )

    return growth

# =====================================================
# DISPLAY GROWTH SUMMARY
# =====================================================

def display_growth_summary(growth_df):

    print("\n" + "=" * 65)
    print("📈 MONTHLY GROWTH SUMMARY")
    print("=" * 65)

    growth_columns = [

        column

        for column in growth_df.columns

        if column.endswith("_Growth")

    ]

    for column in growth_columns:

        avg_growth = growth_df[column].mean()

        print(

            f"{column:<30}"

            f"{avg_growth:>10.2f}%"

        )

    print()

    revenue_growth = growth_df["revenue_Growth"].dropna()

    if revenue_growth.empty:

        print("Not enough data to determine revenue growth trends.")

        return

    highest_month = growth_df.loc[
        revenue_growth.idxmax(),
        "date"
    ]

    lowest_month = growth_df.loc[
        revenue_growth.idxmin(),
        "date"
    ]

    print(

        f"Highest Revenue Growth Month : "

        f"{highest_month.strftime('%B %Y')}"

    )

    print(

        f"Lowest Revenue Growth Month  : "

        f"{lowest_month.strftime('%B %Y')}"

    )


# =====================================================
# FORECAST NEXT THREE MONTHS
# =====================================================

def forecast_next_three_months(
    monthly,
    avg_growth
):
    """
    Forecast the next three months using
    average monthly growth.
    """

    last_row = monthly.iloc[-1].copy()

    last_date = last_row["date"]

    forecasts = []

    for _ in range(3):

        next_date = last_date + pd.DateOffset(months=1)

        forecast = {

            "date": next_date

        }

        for metric in FORECAST_METRICS:

            growth_rate = avg_growth.get(metric, 0) / 100

            forecast[metric] = (

                last_row[metric]

                *

                (1 + growth_rate)

            )

        forecasts.append(forecast)

        last_row = pd.Series(forecast)

        last_date = next_date

    return pd.DataFrame(forecasts)


# =====================================================
# DISPLAY FORECAST
# =====================================================

def display_forecast(forecast_df):

    print("\n" + "=" * 65)
    print("🔮 NEXT 3 MONTH FORECAST")
    print("=" * 65)

    display_df = forecast_df.copy()

    display_df["date"] = (

        display_df["date"]

        .dt.strftime("%B %Y")

    )

    numeric_cols = display_df.select_dtypes(

        include=np.number

    ).columns

    display_df[numeric_cols] = (

        display_df[numeric_cols]

        .round(2)

    )

    print(display_df.to_string(index=False))


# =====================================================
# CALCULATE AVERAGE GROWTH
# =====================================================

def calculate_average_growth(growth_df):
    """
    Calculate average monthly growth
    across all forecast metrics.
    """

    average_growth = {}

    for metric in FORECAST_METRICS:

        growth_column = f"{metric}_Growth"

        average_growth[metric] = (

            growth_df[growth_column]

            .dropna()

            .mean()

        )

    return average_growth


# =====================================================
# DISPLAY AVERAGE GROWTH
# =====================================================

def display_average_growth(avg_growth):

    print("\n" + "=" * 65)
    print("📊 AVERAGE MONTHLY GROWTH")
    print("=" * 65)

    for metric, value in avg_growth.items():

        print(

            f"{metric:<20}"

            f"{value:>10.2f}%"

        )