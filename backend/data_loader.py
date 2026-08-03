"""
=====================================================
PROJECT ATLAS
Data Loader
=====================================================

Loads the marketing dataset and performs
basic validation before passing it to the
analytics pipeline.
"""

import os
import pandas as pd


# =====================================================
# REQUIRED DATASET COLUMNS
# =====================================================

REQUIRED_COLUMNS = [

    "id",
    "date",
    "day_of_week",
    "channel",
    "spend",
    "revenue",
    "roas",
    "impressions",
    "clicks",
    "conversions",
    "new_customers",
    "ctr",
    "cpc",
    "cpa",
    "aov"

]


# =====================================================
# LOAD DATA
# =====================================================

def load_data():
    """
    Load and validate the marketing dataset.

    Returns
    -------
    pandas.DataFrame
        Validated marketing dataset.
    """

    project_root = os.path.dirname(
        os.path.dirname(__file__)
    )

    file_path = os.path.join(
        project_root,
        "data",
        "marketing_data.xlsx"
    )

    if not os.path.exists(file_path):

        raise FileNotFoundError(
            f"Dataset not found:\n{file_path}"
        )

    # -----------------------------------------
    # Load Dataset
    # -----------------------------------------

    df = pd.read_excel(file_path)

    # -----------------------------------------
    # Convert Date Column
    # -----------------------------------------

    df["date"] = pd.to_datetime(
        df["date"],
        errors="coerce"
    )

    # -----------------------------------------
    # Validate Columns
    # -----------------------------------------

    missing_columns = [

        column

        for column in REQUIRED_COLUMNS

        if column not in df.columns

    ]

    if missing_columns:

        raise ValueError(

            "Dataset is missing required columns:\n"

            + ", ".join(missing_columns)

        )

    # -----------------------------------------
    # Validate Missing Dates
    # -----------------------------------------

    if df["date"].isna().any():

        raise ValueError(
            "Invalid values found in the 'date' column."
        )

    return df