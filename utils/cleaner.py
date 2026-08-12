"""
Clean datasets by handling duplicates, missing values, and columns.
"""


# Import required libraries
import pandas as pd


def remove_duplicates(df):
    """Remove duplicate rows."""

    return df.drop_duplicates()


def drop_missing_rows(df):
    """Remove rows containing missing values."""

    return df.dropna()


def fill_missing_values(df):
    """Fill missing values using mean for numeric columns and mode for text columns."""

    cleaned_df = df.copy()

    filled_numeric = False
    filled_text = False

    for column in cleaned_df.columns:

        if cleaned_df[column].isnull().sum() > 0:

            if pd.api.types.is_numeric_dtype(cleaned_df[column]):

                # Get all existing numeric values
                values = cleaned_df[column].dropna()
                if values.empty:
                    continue
                # Calculate the mean
                mean_value = values.mean()

                # Round the mean if all existing values are whole numbers
                if (values % 1 == 0).all():
                    mean_value = round(mean_value)

                # Fill missing values
                cleaned_df[column] = cleaned_df[column].fillna(mean_value)

                filled_numeric = True

            else:
                mode_vals = cleaned_df[column].mode()

                if not mode_vals.empty:
                    cleaned_df[column] = cleaned_df[column].fillna(
                        mode_vals[0]
                    )
                    filled_text = True

    return cleaned_df, filled_numeric, filled_text


def remove_columns(df, columns):
    """Remove selected columns."""

    return df.drop(columns=columns, errors="ignore")


def _memory_kb(df):
    """Return dataframe memory usage in KB."""

    return round(df.memory_usage(deep=True).sum() / 1024, 2)


def cleaning_summary(before, after):
    """Compare dataset before and after cleaning."""

    return {
        "rows_before": len(before),
        "rows_after": len(after),
        "columns_before": len(before.columns),
        "columns_after": len(after.columns),
        "missing_before": int(before.isnull().sum().sum()),
        "missing_after": int(after.isnull().sum().sum()),
        "duplicates_before": int(before.duplicated().sum()),
        "duplicates_after": int(after.duplicated().sum()),
        "size_before": _memory_kb(before),
        "size_after": _memory_kb(after),
    }


def build_cleaning_log(
    removed_duplicates,
    duplicate_count,
    missing_option,
    filled_numeric,
    filled_text,
    dropped_rows_count,
    removed_columns
):
    """Build a plain-language log of the cleaning actions that actually ran."""

    log = []

    if removed_duplicates and duplicate_count > 0:
        noun = "duplicate row" if duplicate_count == 1 else "duplicate rows"
        log.append(f"Removed {duplicate_count} {noun}")

    if missing_option == "drop" and dropped_rows_count > 0:
        log.append(f"Removed {dropped_rows_count} rows with missing values")

    if missing_option == "fill":
        if filled_numeric:
            log.append("Filled missing numeric values using mean")
        if filled_text:
            log.append("Filled missing text values using mode")

    if removed_columns:
        log.append("Removed columns: " + ", ".join(removed_columns))

    if log:
        log.append("Dataset cleaned successfully")

    return log
