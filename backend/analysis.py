"""
=====================================================
PROJECT ATLAS
Dataset Summary
=====================================================
"""


def dataset_summary(df):

    print("\n" + "=" * 50)
    print("📊 DATASET SUMMARY")
    print("=" * 50)

    print(f"\nRows    : {len(df):,}")
    print(f"Columns : {len(df.columns)}")

    print("\nMarketing Channels")

    for channel in sorted(df["channel"].unique()):

        print(f"  • {channel}")

    print("\nDate Range")

    print(

        f"{df['date'].min().date()}"

        f"  →  "

        f"{df['date'].max().date()}"

    )

    missing = df.isnull().sum()

    missing = missing[missing > 0]

    print("\nMissing Values")

    if missing.empty:

        print("  No missing values found.")

    else:

        for column, value in missing.items():

            print(f"  {column:<20}: {value}")