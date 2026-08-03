import os
import matplotlib.pyplot as plt


# -----------------------------
# Create charts folder
# -----------------------------
chart_folder = os.path.join(
    os.path.dirname(__file__),
    "charts"
)

os.makedirs(chart_folder, exist_ok=True)


def save_chart(filename):

    path = os.path.join(chart_folder, filename)

    plt.tight_layout()
    plt.savefig(path, dpi=300)

    print(f"Chart Saved -> {filename}")

    plt.close()


def generate_all_charts(df):

    print("\nGenerating Visualizations...")

    summary = df.groupby("channel").agg({
        "spend": "sum",
        "revenue": "sum",
        "clicks": "sum",
        "conversions": "sum",
        "impressions": "sum"
    })

    summary["ROAS"] = summary["revenue"] / summary["spend"]
    summary["CTR"] = (summary["clicks"] / summary["impressions"]) * 100
    summary["Conversion Rate"] = (
        summary["conversions"] /
        summary["clicks"]
    ) * 100

    summary["CPA"] = (
        summary["spend"] /
        summary["conversions"]
    )

    summary["CPC"] = (
        summary["spend"] /
        summary["clicks"]
    )

    # -----------------------------
    # Revenue
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["revenue"].sort_values().plot(kind="barh")
    plt.title("Revenue by Channel")
    plt.ylabel("")
    save_chart("revenue.png")

    # -----------------------------
    # Spend
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["spend"].sort_values().plot(kind="barh")
    plt.title("Spend by Channel")
    plt.ylabel("")
    save_chart("spend.png")

    # -----------------------------
    # ROAS
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["ROAS"].sort_values().plot(kind="barh")
    plt.title("ROAS by Channel")
    plt.ylabel("")
    save_chart("roas.png")

    # -----------------------------
    # CTR
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["CTR"].sort_values().plot(kind="barh")
    plt.title("CTR by Channel")
    plt.ylabel("")
    save_chart("ctr.png")

    # -----------------------------
    # CPA
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["CPA"].sort_values().plot(kind="barh")
    plt.title("CPA by Channel")
    plt.ylabel("")
    save_chart("cpa.png")

    # -----------------------------
    # CPC
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["CPC"].sort_values().plot(kind="barh")
    plt.title("CPC by Channel")
    plt.ylabel("")
    save_chart("cpc.png")

    # -----------------------------
    # Conversion Rate
    # -----------------------------
    plt.figure(figsize=(10,6))
    summary["Conversion Rate"].sort_values().plot(kind="barh")
    plt.title("Conversion Rate by Channel")
    plt.ylabel("")
    save_chart("conversion_rate.png")

    # -----------------------------
    # Revenue vs Spend
    # -----------------------------
    plt.figure(figsize=(8,6))
    plt.scatter(summary["spend"], summary["revenue"])

    for channel in summary.index:
        plt.annotate(
            channel,
            (
                summary.loc[channel,"spend"],
                summary.loc[channel,"revenue"]
            )
        )

    plt.xlabel("Spend")
    plt.ylabel("Revenue")
    plt.title("Spend vs Revenue")
    save_chart("spend_vs_revenue.png")

    print("\nAll Charts Generated Successfully!")