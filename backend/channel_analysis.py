import pandas as pd


def channel_performance(df):
    """
    Analyze marketing performance by channel.

    Returns:
        channel_summary (DataFrame)
        best_channel (str)
        worst_channel (str)
    """

    channel_summary = (
        df.groupby("channel")
        .agg(
            Spend=("spend", "sum"),
            Revenue=("revenue", "sum"),
            Clicks=("clicks", "sum"),
            Conversions=("conversions", "sum"),
            ROAS=("roas", "mean"),
            CPA=("cpa", "mean"),
        )
        .round(2)
    )

    best_channel = channel_summary["ROAS"].idxmax()
    worst_channel = channel_summary["ROAS"].idxmin()

    return channel_summary, best_channel, worst_channel


def display_channel_performance(
    channel_summary,
    best_channel,
    worst_channel
):

    print("\n" + "=" * 60)
    print("🏆 CHANNEL PERFORMANCE")
    print("=" * 60)

    print(channel_summary)

    print("\n" + "=" * 60)

    print(f"🥇 Best ROAS Channel : {best_channel}")
    print(f"📉 Worst ROAS Channel: {worst_channel}")

    print("=" * 60)