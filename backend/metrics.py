import pandas as pd


def calculate_channel_metrics(df):
    """
    Calculate all marketing KPIs grouped by channel.
    """

    summary = df.groupby("channel").agg({
        "spend": "sum",
        "revenue": "sum",
        "impressions": "sum",
        "clicks": "sum",
        "conversions": "sum",
        "new_customers": "sum"
    })

    # Avoid division by zero
    summary["ROAS"] = summary["revenue"] / summary["spend"].replace(0, 1)

    summary["CTR"] = (
        summary["clicks"] /
        summary["impressions"].replace(0, 1)
    ) * 100

    summary["Conversion Rate"] = (
        summary["conversions"] /
        summary["clicks"].replace(0, 1)
    ) * 100

    summary["CPC"] = (
        summary["spend"] /
        summary["clicks"].replace(0, 1)
    )

    summary["CPA"] = (
        summary["spend"] /
        summary["conversions"].replace(0, 1)
    )

    summary["CAC"] = (
        summary["spend"] /
        summary["new_customers"].replace(0, 1)
    )

    return summary