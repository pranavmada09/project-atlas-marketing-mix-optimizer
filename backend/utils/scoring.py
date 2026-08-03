"""
=====================================================
PROJECT ATLAS
Scoring Utilities
=====================================================

Reusable normalization functions used across
Health Score, Risk Engine, Opportunity Engine,
Business Metrics and other scoring modules.
"""

import numpy as np


# =====================================================
# POSITIVE METRIC NORMALIZATION
# =====================================================

def normalize_positive(value, minimum, maximum):
    """
    Higher value is better.

    Returns:
        Score between 0 and 100.
    """

    if maximum <= minimum:
        return 100.0

    score = (

        (value - minimum)

        /

        (maximum - minimum)

    ) * 100

    return float(np.clip(score, 0, 100))


# =====================================================
# NEGATIVE METRIC NORMALIZATION
# =====================================================

def normalize_negative(value, minimum, maximum):
    """
    Lower value is better.

    Returns:
        Score between 0 and 100.
    """

    if maximum <= minimum:
        return 100.0

    score = (

        (maximum - value)

        /

        (maximum - minimum)

    ) * 100

    return float(np.clip(score, 0, 100))