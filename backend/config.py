"""
=====================================================
PROJECT ATLAS
Configuration File
=====================================================

This file stores all global configuration values used
throughout Project ATLAS.

Any thresholds, weights, constants, or business rules
should be defined here instead of hardcoding them
inside individual modules.
"""

# =====================================================
# FORECAST CONFIGURATION
# =====================================================

FORECAST_MONTHS = 3


# =====================================================
# BUDGET PLANNER
# =====================================================

DEFAULT_TOTAL_BUDGET = 50_00_000


# =====================================================
# HEALTH SCORE KPI TARGETS
# =====================================================

HEALTH_TARGETS = {

    "ROAS": {
        "min": 1,
        "max": 8
    },

    "CTR": {
        "min": 1,
        "max": 6
    },

    "Conversion Rate": {
        "min": 0.5,
        "max": 5
    },

    "CPA": {
        "min": 100,
        "max": 1000
    },

    "CAC": {
        "min": 150,
        "max": 1200
    }

}


# =====================================================
# HEALTH SCORE WEIGHTS
# (Must total 1.00)
# =====================================================

HEALTH_WEIGHTS = {

    "Growth": 0.25,

    "Efficiency": 0.25,

    "Engagement": 0.15,

    "Budget": 0.15,

    "Future": 0.20

}


# =====================================================
# HEALTH SCORE BANDS
# =====================================================

HEALTH_BANDS = {

    "Excellent": 90,

    "Healthy": 80,

    "Stable": 70,

    "Needs Improvement": 60,

    "Critical": 0

}


# =====================================================
# EXECUTIVE PRIORITY LEVELS
# =====================================================

PRIORITY_LEVELS = {

    "critical": 90,

    "high": 75,

    "medium": 60,

    "low": 40

}


# =====================================================
# BUSINESS RISK LEVELS
# =====================================================

RISK_LEVELS = {

    "low": 25,

    "medium": 50,

    "high": 75,

    "critical": 90

}