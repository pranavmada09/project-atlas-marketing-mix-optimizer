"""
=====================================================
PROJECT ATLAS
Executive Report Generator
=====================================================

Creates the final Executive Decision
Intelligence Report for Project ATLAS.

This module DOES NOT perform analytics.

It only exports the outputs generated
by the Decision Intelligence Engines.
"""

import os
from datetime import datetime

import pandas as pd

from openpyxl.styles import (
    Font,
    PatternFill,
    Border,
    Side,
    Alignment
)

from openpyxl.utils import get_column_letter


# =====================================================
# REPORT SETTINGS
# =====================================================

REPORT_NAME = "PROJECT_ATLAS_EXECUTIVE_REPORT.xlsx"

TITLE_FILL = PatternFill(
    fill_type="solid",
    fgColor="1F4E78"
)

TITLE_FONT = Font(
    color="FFFFFF",
    bold=True,
    size=14
)

HEADER_FILL = PatternFill(
    fill_type="solid",
    fgColor="D9EAD3"
)

HEADER_FONT = Font(
    bold=True,
    size=11
)

BODY_FONT = Font(
    size=10
)

THIN_BORDER = Border(
    left=Side(style="thin"),
    right=Side(style="thin"),
    top=Side(style="thin"),
    bottom=Side(style="thin")
)

CENTER = Alignment(
    horizontal="center",
    vertical="center"
)

LEFT = Alignment(
    horizontal="left",
    vertical="center"
)


# =====================================================
# WRITE DATAFRAME
# =====================================================

def write_dataframe(
    writer,
    dataframe,
    sheet_name,
    index=False
):
    """
    Writes a pandas DataFrame to Excel.
    """

    dataframe.to_excel(
        writer,
        sheet_name=sheet_name,
        index=index
    )


# =====================================================
# WRITE DICTIONARY
# =====================================================

def write_dictionary(
    writer,
    dictionary,
    sheet_name
):
    """
    Converts a dictionary into a DataFrame
    before exporting.
    """

    df = pd.DataFrame({

        "Metric": list(dictionary.keys()),

        "Value": list(dictionary.values())

    })

    write_dataframe(
        writer,
        df,
        sheet_name
    )


# =====================================================
# WRITE LIST OF DICTIONARIES
# =====================================================

def write_list_of_dicts(
    writer,
    records,
    sheet_name
):
    """
    Writes a list of dictionaries.
    """

    df = pd.DataFrame(records)

    write_dataframe(
        writer,
        df,
        sheet_name
    )


# =====================================================
# FORMAT WORKSHEET
# =====================================================

def format_sheet(worksheet):
    """
    Apply standard Project ATLAS styling
    to a worksheet.
    """

    for cell in worksheet[1]:

        cell.fill = HEADER_FILL
        cell.font = HEADER_FONT
        cell.border = THIN_BORDER
        cell.alignment = CENTER

    for row in worksheet.iter_rows(min_row=2):

        for cell in row:

            cell.font = BODY_FONT
            cell.border = THIN_BORDER
            cell.alignment = LEFT

    worksheet.freeze_panes = "A2"

    worksheet.auto_filter.ref = worksheet.dimensions


# =====================================================
# AUTO ADJUST COLUMN WIDTHS
# =====================================================

def auto_adjust_columns(worksheet):
    """
    Automatically adjusts all column widths.
    """

    for column in worksheet.columns:

        max_length = 0

        column_letter = get_column_letter(
            column[0].column
        )

        for cell in column:

            try:

                if cell.value is not None:

                    max_length = max(
                        max_length,
                        len(str(cell.value))
                    )

            except Exception:

                pass

        worksheet.column_dimensions[
            column_letter
        ].width = min(max_length + 3, 45)


# =====================================================
# APPLY WORKBOOK FORMATTING
# =====================================================

def format_workbook(workbook):
    """
    Formats every worksheet in the workbook.
    """

    for worksheet in workbook.worksheets:

        format_sheet(worksheet)

        auto_adjust_columns(worksheet)


# =====================================================
# GENERATE REPORT
# =====================================================

def generate_excel_report(report_data, output_file=None):
    """
    Generate the complete
    Project ATLAS Executive Report.

    Parameters
    ----------
    report_data : dict

        Dictionary containing all
        engine outputs.

    output_file : str, os.PathLike or file-like object, optional

        Explicit deployment-safe output path. Local command-line usage
        continues to default to the backend reports directory.
    """

    print("\nGenerating Executive Report...")

    if output_file is None:

        output_folder = os.path.join(
            os.path.dirname(__file__),
            "reports"
        )

        output_file = os.path.join(
            output_folder,
            REPORT_NAME
        )

        destination_label = output_file

    elif hasattr(output_file, "write"):

        output_folder = None

        destination_label = "in-memory response"

    else:

        output_file = os.path.abspath(
            os.fspath(output_file)
        )

        output_folder = os.path.dirname(
            output_file
        )

        destination_label = output_file

    if output_folder is not None:

        os.makedirs(
            output_folder,
            exist_ok=True
        )

    with pd.ExcelWriter(
        output_file,
        engine="openpyxl"
    ) as writer:

        workbook = writer.book

        raw_data = report_data["raw_data"]

        # =====================================================
        # PART 2 STARTS HERE
        # =====================================================

        cover_df = pd.DataFrame({

            "Field": [

                "Project",

                "Report",

                "Generated On",

                "Forecast Horizon",

                "Dataset Records",

                "Marketing Channels"

            ],

            "Value": [

                "PROJECT ATLAS",

                "Executive Decision Intelligence Report",

                datetime.now().strftime("%d %B %Y %H:%M"),

                "3 Months",

                len(raw_data),

                raw_data["channel"].nunique()

            ]

        })

        write_dataframe(
            writer,
            cover_df,
            "Cover"
        )

        # =====================================================
        # KPI CALCULATIONS
        # =====================================================

        total_spend = raw_data["spend"].sum()

        total_revenue = raw_data["revenue"].sum()

        total_clicks = raw_data["clicks"].sum()

        total_impressions = raw_data["impressions"].sum()

        total_conversions = raw_data["conversions"].sum()

        total_customers = raw_data["new_customers"].sum()

        overall_roas = (

            total_revenue / total_spend

            if total_spend > 0

            else 0

        )

        overall_ctr = (

            (total_clicks / total_impressions) * 100

            if total_impressions > 0

            else 0

        )

        overall_conversion = (

            (total_conversions / total_clicks) * 100

            if total_clicks > 0

            else 0

        )

        overall_cpa = (

            total_spend / total_conversions

            if total_conversions > 0

            else 0

        )

        overall_cac = (

            total_spend / total_customers

            if total_customers > 0

            else 0

        )

        # =====================================================
        # KPI DASHBOARD
        # =====================================================

        kpi_dashboard = pd.DataFrame({

            "Metric": [

                "Total Spend",

                "Total Revenue",

                "Overall ROAS",

                "Overall CTR (%)",

                "Overall Conversion Rate (%)",

                "Overall CPA",

                "Overall CAC",

                "Total Clicks",

                "Total Conversions",

                "New Customers"

            ],

            "Value": [

                round(total_spend, 2),

                round(total_revenue, 2),

                round(overall_roas, 2),

                round(overall_ctr, 2),

                round(overall_conversion, 2),

                round(overall_cpa, 2),

                round(overall_cac, 2),

                int(total_clicks),

                int(total_conversions),

                int(total_customers)

            ]

        })

        write_dataframe(
            writer,
            kpi_dashboard,
            "KPI Dashboard"
        )

        # =====================================================
        # EXECUTIVE SUMMARY
        # =====================================================

        health = report_data["health"]

        risks = report_data["risks"]

        opportunities = report_data["opportunities"]

        metrics = report_data["metrics"]

        channel_summary = report_data["channel_summary"]

        highest_risk = max(
            risks,
            key=lambda x: x["Probability"]
        )

        top_opportunity = (

            opportunities[0]["Opportunity"]

            if opportunities

            else "None"

        )

        executive_summary = pd.DataFrame({

            "Executive Metric": [

                "Overall Health Score",

                "Health Status",

                "Forecast Growth (%)",

                "Best Performing Channel",

                "Highest Business Risk",

                "Top Business Opportunity",

                "Total Risks",

                "Total Opportunities"

            ],

            "Value": [

                round(
                    health["Overall"],
                    2
                ),

                health["Status"],

                round(
                    metrics["Forecast Growth"],
                    2
                ),

                channel_summary["ROAS"].idxmax(),

                highest_risk["Risk"],

                top_opportunity,

                len(risks),

                len(opportunities)

            ]

        })

        write_dataframe(
            writer,
            executive_summary,
            "Executive Summary"
        )

        allocation_scenarios = report_data.get("allocation_scenarios")

        if allocation_scenarios:

            scenario_rows = []

            for scenario_key in ("baseline", "optimized"):

                scenario = allocation_scenarios[scenario_key]

                scenario_rows.append({
                    "Strategy": scenario["scenario_name"],
                    "Information Type": scenario["information_type"],
                    "Total Budget": scenario["total_budget"],
                    "Projected Revenue": scenario["projected_revenue"],
                    "Revenue Delta": scenario["revenue_delta"],
                    "Projected ROAS": scenario["projected_roas"],
                    "ROAS Delta": scenario["roas_delta"],
                    "Projected Customers": scenario["projected_customers"],
                    "Customer Delta": scenario["customer_delta"],
                    "Model": scenario["model"]["name"]
                })

            write_list_of_dicts(
                writer,
                scenario_rows,
                "Allocation Scenarios"
            )

        # =====================================================
        # PART 3 STARTS HERE
        # =====================================================

    print("\nExecutive Report Generated Successfully!")

    print(f"\nSaved To:\n{destination_label}")

    return output_file
