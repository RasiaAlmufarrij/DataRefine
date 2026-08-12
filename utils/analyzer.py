"""
Analyze uploaded datasets and generate quality reports.
"""

# Import required libraries
import pandas as pd

def get_dataset_info(df):
    """Return basic dataset information."""

    info = {
        "rows": len(df),
        "columns": len(df.columns),
        "column_names": list(df.columns),
        "data_types": df.dtypes.astype(str).to_dict(),
        "memory_usage": round(df.memory_usage(deep=True).sum() / 1024, 2)
    }

    return info


def get_preview(df, rows=5):
    """Return first and last rows."""

    return {
        "head": df.head(rows),
        "tail": df.tail(rows)
    }


def analyze_missing_values(df):
    """Generate missing values report."""

    missing = pd.DataFrame({
        "Column": df.columns,
        "Missing Values": df.isnull().sum().values,
        "Percentage": (
            (df.isnull().sum() / len(df) * 100)
            .round(2)
            .values
        )
    })

    missing = missing[missing["Missing Values"] > 0]

    return missing


def count_duplicates(df):
    """Count duplicate rows."""

    return int(df.duplicated().sum())


def get_column_types(df):
    """Return column type distribution."""

    return {str(k): int(v) for k, v in df.dtypes.value_counts().items()}


def calculate_health_score(df):
    """Calculate a 0-100 data quality score and a matching label.

    Score starts at 100 and loses points based on:
    - missing value percentage (60% weight)
    - duplicate row percentage (40% weight)
    """

    total_cells = df.shape[0] * df.shape[1]
    missing_pct = (df.isnull().sum().sum() / total_cells * 100) if total_cells else 0

    total_rows = len(df)
    duplicate_pct = (df.duplicated().sum() / total_rows * 100) if total_rows else 0

    penalty = (missing_pct * 0.6) + (duplicate_pct * 0.4)
    score = max(0, min(100, round(100 - penalty)))

    if score >= 90:
        status = "report.healthStatus.excellent"
        description = "report.healthDescription.excellent"

    elif score >= 75:
        status = "report.healthStatus.good"
        description = "report.healthDescription.good"

    elif score >= 50:
        status = "report.healthStatus.fair"
        description = "report.healthDescription.fair"

    else:
        status = "report.healthStatus.poor"
        description = "report.healthDescription.poor"

    return {
        "score": int(score),
        "status": status,
        "description": description
    }
