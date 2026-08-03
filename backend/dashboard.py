import matplotlib.pyplot as plt
import os


def create_dashboard(df):

    summary = df.groupby("channel").agg({
        "revenue": "sum",
        "spend": "sum",
        "conversions": "sum"
    })

    summary["ROAS"] = summary["revenue"] / summary["spend"]

    fig, axes = plt.subplots(2, 2, figsize=(15, 10))

    # Revenue
    axes[0, 0].bar(summary.index, summary["revenue"])
    axes[0, 0].set_title("Revenue by Channel")
    axes[0, 0].tick_params(axis='x', rotation=45)

    # Spend
    axes[0, 1].bar(summary.index, summary["spend"])
    axes[0, 1].set_title("Spend by Channel")
    axes[0, 1].tick_params(axis='x', rotation=45)

    # ROAS
    axes[1, 0].bar(summary.index, summary["ROAS"])
    axes[1, 0].set_title("ROAS by Channel")
    axes[1, 0].tick_params(axis='x', rotation=45)

    # Conversions
    axes[1, 1].bar(summary.index, summary["conversions"])
    axes[1, 1].set_title("Conversions by Channel")
    axes[1, 1].tick_params(axis='x', rotation=45)

    plt.suptitle("PROJECT ATLAS - Executive Dashboard", fontsize=18)

    plt.tight_layout()

    output_path = os.path.join(
        "reports",
        "Executive_Dashboard.png"
    )

    plt.savefig(output_path, dpi=300)

    print("\nDashboard Saved Successfully!")

    print(output_path)

    plt.close()