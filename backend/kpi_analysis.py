"""
=====================================================
PROJECT ATLAS
Marketing KPI Analysis
=====================================================
"""


def marketing_kpis(df):
    total_spend = df["spend"].sum()
    total_revenue = df["revenue"].sum()
    total_clicks = df["clicks"].sum()
    total_conversions = df["conversions"].sum()

    overall_roas = (
        total_revenue / total_spend
        if total_spend > 0
        else 0
    )

    conversion_rate = (
        (total_conversions / total_clicks) * 100
        if total_clicks > 0
        else 0
    )

    return {
        "total_spend": float(total_spend),
        "total_revenue": float(total_revenue),
        "overall_roas": float(overall_roas),
        "total_clicks": int(total_clicks),
        "total_conversions": int(total_conversions),
        "conversion_rate": float(conversion_rate),
    }


def display_marketing_kpis(kpis):
    print("\n" + "=" * 50)
    print("📈 MARKETING KPI SUMMARY")
    print("=" * 50)

    print(f"\nTotal Spend         : ₹{kpis['total_spend']:,.2f}")
    print(f"Total Revenue       : ₹{kpis['total_revenue']:,.2f}")
    print(f"Overall ROAS        : {kpis['overall_roas']:.2f}")
    print(f"Total Clicks        : {kpis['total_clicks']:,.0f}")
    print(f"Total Conversions   : {kpis['total_conversions']:,.0f}")
    print(f"Conversion Rate     : {kpis['conversion_rate']:.2f}%")