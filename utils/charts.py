"""
Generate interactive charts for data quality analysis.
"""

# Import required libraries
import plotly.express as px

# Base layout shared by every chart so appearance stays consistent
# and so the JS theme switcher has one place to look for defaults.
_LIGHT_FONT_COLOR = "#0F172A"
_LIGHT_GRID_COLOR = "#E2E8F0"


def _apply_base_layout(fig):
    """Apply a transparent, theme-ready layout to a Plotly figure."""

    fig.update_layout(
        paper_bgcolor="rgba(0,0,0,0)",
        plot_bgcolor="rgba(0,0,0,0)",
        font=dict(family="Poppins, sans-serif", color=_LIGHT_FONT_COLOR),
        margin=dict(l=40, r=20, t=50, b=40),
    )
    fig.update_xaxes(gridcolor=_LIGHT_GRID_COLOR, zerolinecolor=_LIGHT_GRID_COLOR)
    fig.update_yaxes(gridcolor=_LIGHT_GRID_COLOR, zerolinecolor=_LIGHT_GRID_COLOR)

    return fig


def missing_values_chart(missing_df):
    """Create missing values bar chart."""

    if missing_df.empty:
        return None

    fig = px.bar(
        missing_df,
        x="Column",
        y="Missing Values",
        title="Missing Values by Column"
    )

    _apply_base_layout(fig)

    return fig.to_html(
        full_html=False,
        div_id="missingValuesChart",
        config={"displaylogo": False}
    )


def data_types_chart(type_data):
    """Create data types distribution chart."""

    chart_df = {
        "Type": list(type_data.keys()),
        "Count": list(type_data.values())
    }

    fig = px.pie(
        chart_df,
        names="Type",
        values="Count",
        title="Column Data Types"
    )

    _apply_base_layout(fig)

    return fig.to_html(
        full_html=False,
        div_id="dataTypesChart",
        config={"displaylogo": False}
    )
