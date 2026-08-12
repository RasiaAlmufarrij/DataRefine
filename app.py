"""
Main Flask application for DataRefine.
"""

# Import required libraries
import os
from datetime import datetime
from io import BytesIO
from reportlab.platypus import (
    SimpleDocTemplate,
    Table,
    TableStyle,
    Paragraph,
    Spacer,
    Image
)

from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.enums import TA_RIGHT
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont

import re
import arabic_reshaper
from bidi.algorithm import get_display

import pandas as pd

from flask import (
    Flask,
    render_template,
    request,
    redirect,
    url_for,
    send_file,
    flash
)

from werkzeug.utils import secure_filename
from uuid import uuid4

from utils.analyzer import (
    get_dataset_info,
    get_preview,
    analyze_missing_values,
    count_duplicates,
    get_column_types,
    calculate_health_score
)

from utils.cleaner import (
    remove_duplicates,
    drop_missing_rows,
    fill_missing_values,
    remove_columns,
    cleaning_summary,
    build_cleaning_log
)

from utils.charts import (
    missing_values_chart,
    data_types_chart
)


# --------------------------------
# Configure application
# --------------------------------

app = Flask(__name__)
REPORT_DATA = {}
app.config["SECRET_KEY"] = "datarefine_secret_key"

UPLOAD_FOLDER = "uploads"
CLEANED_FOLDER = "cleaned"

app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER
app.config["CLEANED_FOLDER"] = CLEANED_FOLDER


# --------------------------------
# Create required folders
# --------------------------------
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(CLEANED_FOLDER, exist_ok=True)


# --------------------------------
# Arabic PDF support
# --------------------------------


ARABIC_FONT_PATH = os.path.join(app.static_folder, "fonts", "Amiri-Regular.ttf")

if os.path.exists(ARABIC_FONT_PATH):
    pdfmetrics.registerFont(TTFont("Amiri", ARABIC_FONT_PATH))


def ar(text):
    """
    Reshape and reorder a short Arabic string for correct display in ReportLab.

    Intended for labels, headings, table cells, and other single-line text.
    """

    return get_display(arabic_reshaper.reshape(text))


def ar_paragraph_html(text, font_name, font_size, max_width):
    """
    Format a long Arabic paragraph for ReportLab.
    """

    words = text.split()
    lines = []
    current = []

    for word in words:
        candidate = current + [word]
        test_width = pdfmetrics.stringWidth(
            arabic_reshaper.reshape(" ".join(candidate)), font_name, font_size
        )
        if test_width <= max_width or not current:
            current = candidate
        else:
            lines.append(" ".join(current))
            current = [word]

    if current:
        lines.append(" ".join(current))

    display_lines = [get_display(arabic_reshaper.reshape(line)) for line in lines]

    return "<br/>".join(display_lines)


# Static Arabic labels for every fixed heading/label used in the PDF
AR_LABELS = {
    "report_title": "تقرير تحليل جودة البيانات",
    "dataset_information": "معلومات الملف",
    "dataset_name": "اسم الملف",
    "generated_on": "تاريخ الإنشاء",
    "application": "التطبيق",
    "report_type": "نوع التقرير",
    "report_type_value": "تقرير آلي لجودة البيانات",
    "dataset_comparison": "مقارنة البيانات",
    "metric": "المقياس",
    "before_cleaning": "قبل التنظيف",
    "after_cleaning": "بعد التنظيف",
    "rows": "الصفوف",
    "columns": "الأعمدة",
    "missing_values": "القيم المفقودة",
    "duplicate_rows": "الصفوف المكررة",
    "memory_usage": "استخدام الذاكرة",
    "health_score": "مؤشر الجودة",
    "cleaning_summary": "ملخص التنظيف",
    "cleaning_summary_body": (
        "تم تحليل الملف وتنظيفه تلقائياً باستخدام خيارات التنظيف "
        "التي تم اختيارها. يوضح الجدول أعلاه التغييرات التي طرأت على جودة "
        "البيانات قبل تصديرها."
    ),
    "cleaning_actions": "إجراءات التنظيف المُنفَّذة",
    "no_actions": "لم يتم تنفيذ أي إجراءات تنظيف.",
    "final_assessment": "التقييم النهائي",
    "footer": "تم إنشاء هذا التقرير تلقائياً بواسطة DataRefine.",
}


def ar_assessment(before, after, improvement):
    return (
        f"تحسّن مؤشر جودة البيانات من <b>%{before}</b> إلى "
        f"<b>%{after}</b>، بتحسّن إجمالي قدره <b>%{improvement}</b>. "
        "أصبحت البيانات المُنظّفة الآن أكثر ملاءمة للتحليل والتصور "
        "وتطبيقات تعلّم الآلة."
    )


def translate_log_line_ar(line):
    """
    Translate a dynamically-built English cleaning-log line into Arabic.
    """

    m = re.match(r"^Removed (\d+) duplicate rows?$", line)
    if m:
        return f"تمت إزالة {m.group(1)} من الصفوف المكررة"

    m = re.match(r"^Removed (\d+) rows with missing values$", line)
    if m:
        return f"تمت إزالة {m.group(1)} من الصفوف ذات القيم المفقودة"

    if line == "Filled missing numeric values using mean":
        return "تمت تعبئة القيم الرقمية المفقودة باستخدام المتوسط"

    if line == "Filled missing text values using mode":
        return "تمت تعبئة القيم النصية المفقودة باستخدام القيمة الأكثر تكراراً"

    m = re.match(r"^Removed columns: (.+)$", line)
    if m:
        return f"تمت إزالة الأعمدة: {m.group(1)}"

    if line == "Dataset cleaned successfully":
        return "تم تنظيف الملف بنجاح"

    return line


# --------------------------------
# Home page
# --------------------------------
@app.route("/")
def index():
    """Display the upload page."""

    return render_template("index.html")


# --------------------------------
# Analyze uploaded dataset
# --------------------------------
@app.route("/analyze", methods=["POST"])
def analyze():
    """Analyze the uploaded dataset."""

    file = request.files.get("file")
    # Store the original filename for display
    original_filename = file.filename

    if not file or file.filename == "":
        flash("Please upload a CSV file.")
        return redirect(url_for("index"))

    if not file.filename.lower().endswith(".csv"):
        flash("Only CSV files are supported.")
        return redirect(url_for("index"))

    filename = (
        f"{uuid4().hex[:8]}_"
        f"{secure_filename(file.filename) or 'dataset.csv'}"
    )
    filepath = os.path.join(app.config["UPLOAD_FOLDER"], filename)

    file.save(filepath)

    try:
        df = pd.read_csv(filepath)

    except Exception:
        flash("Unable to read the uploaded file.")
        return redirect(url_for("index"))

    # Analyze dataset
    dataset_info = get_dataset_info(df)
    preview = get_preview(df)
    missing_report = analyze_missing_values(df)
    duplicate_count = count_duplicates(df)
    column_types = get_column_types(df)
    health = calculate_health_score(df)

    # Generate charts
    missing_chart = missing_values_chart(missing_report)
    data_types_chart_html = data_types_chart(column_types)

    return render_template(
        "report.html",

        filename=filename,

        rows=dataset_info["rows"],
        columns=dataset_info["columns"],
        memory_usage=dataset_info["memory_usage"],
        data_types=dataset_info["data_types"],
        column_names=dataset_info["column_names"],

        preview_head=preview["head"].to_html(
            classes="table table-striped",
            index=False
        ),
        preview_tail=preview["tail"].to_html(
            classes="table table-striped",
            index=False
        ),

        missing_table=(
            missing_report.to_html(
                classes="table table-striped",
                index=False
            )
            if not missing_report.empty
            else None
        ),
        duplicate_count=duplicate_count,

        missing_chart=missing_chart,
        data_types_chart=data_types_chart_html,

        health_score=health["score"],
        health_status=health["status"],
        health_description=health["description"],
    )


# --------------------------------
# Apply data cleaning
# --------------------------------
@app.route("/clean", methods=["POST"])
def clean():
    """Apply selected cleaning operations."""

    filename = request.form.get("filename")
    # Remove the random ID prefix from the filename
    display_filename = filename.split("_", 1)[1] if "_" in filename else filename

    if not filename:
        flash("Dataset not found.")
        return redirect(url_for("index"))

    filepath = os.path.join(
        app.config["UPLOAD_FOLDER"],
        filename
    )

    if not os.path.exists(filepath):
        flash("Uploaded file no longer exists.")
        return redirect(url_for("index"))
    
    # Load original dataset
    try:
        original_df = pd.read_csv(filepath)

    except Exception:
        flash("Unable to read the uploaded CSV file.")
        return redirect(url_for("index"))

    cleaned_df = original_df.copy()

    # Remove duplicate rows
    removed_duplicates = bool(request.form.get("remove_duplicates"))
    duplicate_count_before = count_duplicates(cleaned_df)

    if removed_duplicates:
        cleaned_df = remove_duplicates(cleaned_df)

    # Handle missing values
    missing_option = request.form.get("missing_option")
    filled_numeric = False
    filled_text = False
    dropped_rows_count = 0

    if missing_option == "drop":
        rows_before_drop = len(cleaned_df)
        cleaned_df = drop_missing_rows(cleaned_df)
        dropped_rows_count = rows_before_drop - len(cleaned_df)

    elif missing_option == "fill":
        cleaned_df, filled_numeric, filled_text = fill_missing_values(cleaned_df)

    # Remove selected columns
    selected_columns = request.form.getlist("remove_columns")

    if selected_columns:
        cleaned_df = remove_columns(
            cleaned_df,
            selected_columns
        )

    # Generate cleaning summary + human-readable log
    summary = cleaning_summary(
        original_df,
        cleaned_df
    )

    cleaning_log = build_cleaning_log(
        removed_duplicates=removed_duplicates,
        duplicate_count=duplicate_count_before,
        missing_option=missing_option,
        filled_numeric=filled_numeric,
        filled_text=filled_text,
        dropped_rows_count=dropped_rows_count,
        removed_columns=selected_columns
    )

    last_cleaned = datetime.now().strftime("%d %b %Y, %I:%M %p")

    # Save cleaned dataset
    cleaned_filename = f"cleaned_{filename}"

    cleaned_filepath = os.path.join(
        app.config["CLEANED_FOLDER"],
        cleaned_filename
    )

    cleaned_df.to_csv(
        cleaned_filepath,
        index=False
    )

    # Analyze cleaned dataset
    dataset_info = get_dataset_info(cleaned_df)
    preview = get_preview(cleaned_df)
    missing_report = analyze_missing_values(cleaned_df)
    duplicate_count = count_duplicates(cleaned_df)
    column_types = get_column_types(cleaned_df)
    health = calculate_health_score(cleaned_df)

    # Generate charts
    missing_chart = missing_values_chart(missing_report)
    data_types_chart_html = data_types_chart(column_types)

    # Store report data for PDF export
    global REPORT_DATA

    REPORT_DATA = {

        # General information
        "filename": display_filename,
        "generated": last_cleaned,

        # Dataset statistics before cleaning
        "before": {
            "rows": len(original_df),
            "columns": len(original_df.columns),
            "duplicates": duplicate_count_before,
            "missing": int(original_df.isna().sum().sum()),
            "memory": get_dataset_info(original_df)["memory_usage"],
            "health": calculate_health_score(original_df)["score"]
        },

        # Dataset statistics after cleaning
        "after": {
            "rows": len(cleaned_df),
            "columns": len(cleaned_df.columns),
            "duplicates": duplicate_count,
            "missing": int(cleaned_df.isna().sum().sum()),
            "memory": dataset_info["memory_usage"],
            "health": health["score"]
        },

        # Cleaning operations performed
        "log": cleaning_log
    }
    
    return render_template(
        "cleaned.html",

        filename=filename,
        cleaned_filename=cleaned_filename,

        rows=dataset_info["rows"],
        columns=dataset_info["columns"],
        memory_usage=dataset_info["memory_usage"],
        data_types=dataset_info["data_types"],
        column_names=dataset_info["column_names"],

        preview_head=preview["head"].to_html(
            classes="table table-striped",
            index=False
        ),
        preview_tail=preview["tail"].to_html(
            classes="table table-striped",
            index=False
        ),

        missing_table=(
            missing_report.to_html(
                classes="table table-striped",
                index=False
            )
            if not missing_report.empty
            else None
        ),
        duplicate_count=duplicate_count,

        missing_chart=missing_chart,
        data_types_chart=data_types_chart_html,

        summary=summary,
        cleaning_log=cleaning_log,
        last_cleaned=last_cleaned,

        health_score=health["score"],
        health_status=health["status"],
        health_description=health["description"],
    )


# --------------------------------
# Download cleaned dataset
# --------------------------------
@app.route("/download/<filename>")
def download(filename):
    """Download the cleaned dataset."""

    filename = secure_filename(filename)

    filepath = os.path.join(
        app.config["CLEANED_FOLDER"],
        filename
    )

    if not os.path.exists(filepath):
        flash("Cleaned file not found.")
        return redirect(url_for("index"))

    return send_file(
        filepath,
        as_attachment=True,
        download_name=filename
    )


# --------------------------------
# Export report as PDF
# --------------------------------

@app.route("/export-report/")
def export_report():
    """Generate and download a professional PDF report summarizing the dataset analysis and cleaning results."""

    # Check that a report has been generated
    if not REPORT_DATA:
        flash("No report available.")
        return redirect(url_for("index"))

    lang = request.args.get("lang", "en")
    is_arabic = (lang == "ar") and os.path.exists(ARABIC_FONT_PATH)

    # Create an in-memory PDF file
    buffer = BytesIO()

    # Create the PDF document
    doc = SimpleDocTemplate(
        buffer,
        rightMargin=30,
        leftMargin=30,
        topMargin=28,
        bottomMargin=28
    )

    # Load default PDF styles
    styles = getSampleStyleSheet()

    # Arabic paragraph styles (right-aligned, Amiri font) built on top of
    # the default styles, only needed when rendering in Arabic
    if is_arabic:
        heading_style = ParagraphStyle(
            "ArabicHeading2", parent=styles["Heading2"],
            fontName="Amiri", alignment=TA_RIGHT
        )
        body_style = ParagraphStyle(
            "ArabicBody", parent=styles["BodyText"],
            fontName="Amiri", alignment=TA_RIGHT, fontSize=11, leading=15
        )
        title_style = ParagraphStyle(
            "ArabicTitle", parent=styles["Title"],
            fontName="Amiri", alignment=TA_RIGHT
        )
    else:
        heading_style = styles["Heading2"]
        body_style = styles["BodyText"]
        title_style = styles["Title"]

    # Store all report elements
    elements = []
    # Load the DataRefine logo
    logo_path = os.path.join(
        app.static_folder,
        "images",
        "logo.png"       
    )

    # Create the header
    if os.path.exists(logo_path):
        logo = Image(logo_path, width=55, height=55)
    else:
        logo = ""

    if is_arabic:
        title = Paragraph(
            f"""
            <font color="#2563EB" size="20"><b>DataRefine</b></font><br/>
            <font size="13"><b>{ar(AR_LABELS['report_title'])}</b></font>
            """,
            title_style
        )
        header = Table([[title, logo]], colWidths=[220, 60])
        header.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ALIGN", (0, 0), (0, 0), "RIGHT"),   # title
            ("ALIGN", (1, 0), (1, 0), "LEFT"),    # logo
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 20),
        ]))
    else:
        title = Paragraph(
            """
            <font color="#2563EB" size="22"><b>DataRefine</b></font><br/>
            <font size="14"><b>Data Quality Analysis Report</b></font>
            """,
            title_style
        )
        header = Table([[logo, title]], colWidths=[60, 220])
        header.setStyle(TableStyle([
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("ALIGN", (0, 0), (0, 0), "RIGHT"),   # logo
            ("ALIGN", (1, 0), (1, 0), "LEFT"),    # title
            ("LEFTPADDING", (0, 0), (-1, -1), 0),
            ("RIGHTPADDING", (0, 0), (-1, -1), 0),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 20),
        ]))

    elements.append(header)

    # Dataset Information
    if is_arabic:
        elements.append(Paragraph(f"<b>{ar(AR_LABELS['dataset_information'])}</b>", heading_style))

        dataset_table = Table([
            [REPORT_DATA["filename"], ar(AR_LABELS["dataset_name"])],
            [REPORT_DATA["generated"], ar(AR_LABELS["generated_on"])],
            ["DataRefine", ar(AR_LABELS["application"])],
            [ar(AR_LABELS["report_type_value"]), ar(AR_LABELS["report_type"])]
        ], colWidths=[300, 150])

        dataset_table.setStyle(TableStyle([
            ("BACKGROUND", (1, 0), (1, -1), colors.HexColor("#2563EB")),
            ("TEXTCOLOR", (1, 0), (1, -1), colors.white),
            ("BACKGROUND", (0, 0), (0, -1), colors.whitesmoke),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("FONTNAME", (0, 0), (-1, -1), "Amiri"),
            ("ALIGN", (0, 0), (-1, -1), "RIGHT"),
        ]))
    else:
        elements.append(Paragraph("<b>Dataset Information</b>", heading_style))

        dataset_table = Table([
            ["Dataset Name", REPORT_DATA["filename"]],
            ["Generated On", REPORT_DATA["generated"]],
            ["Application", "DataRefine"],
            ["Report Type", "Automated Data Quality Report"]
        ], colWidths=[150, 300])

        dataset_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#2563EB")),
            ("TEXTCOLOR", (0, 0), (0, -1), colors.white),
            ("BACKGROUND", (1, 0), (1, -1), colors.whitesmoke),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
            ("TOPPADDING", (0, 0), (-1, -1), 8),
            ("FONTNAME", (0, 0), (-1, -1), "Helvetica")
        ]))

    elements.append(dataset_table)
    elements.append(Spacer(1, 14))

    # Dataset Comparison
    if is_arabic:
        elements.append(Paragraph(f"<b>{ar(AR_LABELS['dataset_comparison'])}</b>", heading_style))

        comparison_table = Table([
            [ar(AR_LABELS["after_cleaning"]), ar(AR_LABELS["before_cleaning"]), ar(AR_LABELS["metric"])],
            [REPORT_DATA["after"]["rows"], REPORT_DATA["before"]["rows"], ar(AR_LABELS["rows"])],
            [REPORT_DATA["after"]["columns"], REPORT_DATA["before"]["columns"], ar(AR_LABELS["columns"])],
            [REPORT_DATA["after"]["missing"], REPORT_DATA["before"]["missing"], ar(AR_LABELS["missing_values"])],
            [REPORT_DATA["after"]["duplicates"], REPORT_DATA["before"]["duplicates"], ar(AR_LABELS["duplicate_rows"])],
            [REPORT_DATA["after"]["memory"], REPORT_DATA["before"]["memory"], ar(AR_LABELS["memory_usage"])],
            [f"{REPORT_DATA['after']['health']}%", f"{REPORT_DATA['before']['health']}%", ar(AR_LABELS["health_score"])],
        ])

        comparison_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563EB")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, -1), "Amiri"),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BACKGROUND", (0, 1), (-1, -1), colors.beige),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 10)
        ]))
    else:
        elements.append(Paragraph("<b>Dataset Comparison</b>", heading_style))

        comparison_table = Table([
            ["Metric", "Before Cleaning", "After Cleaning"],
            ["Rows", REPORT_DATA["before"]["rows"], REPORT_DATA["after"]["rows"]],
            ["Columns", REPORT_DATA["before"]["columns"], REPORT_DATA["after"]["columns"]],
            ["Missing Values", REPORT_DATA["before"]["missing"], REPORT_DATA["after"]["missing"]],
            ["Duplicate Rows", REPORT_DATA["before"]["duplicates"], REPORT_DATA["after"]["duplicates"]],
            ["Memory Usage", REPORT_DATA["before"]["memory"], REPORT_DATA["after"]["memory"]],
            ["Health Score", f"{REPORT_DATA['before']['health']}%", f"{REPORT_DATA['after']['health']}%"]
        ])

        comparison_table.setStyle(TableStyle([
            ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#2563EB")),
            ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("ALIGN", (0, 0), (-1, -1), "CENTER"),
            ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
            ("BACKGROUND", (0, 1), (-1, -1), colors.beige),
            ("BOTTOMPADDING", (0, 0), (-1, 0), 10)
        ]))

    elements.append(comparison_table)
    elements.append(Spacer(1, 14))

    # Cleaning Summary
    if is_arabic:
        elements.append(Paragraph(f"<b>{ar(AR_LABELS['cleaning_summary'])}</b>", heading_style))
        elements.append(Paragraph(
            ar_paragraph_html(AR_LABELS["cleaning_summary_body"], "Amiri", 11, doc.width),
            body_style
        ))
    else:
        elements.append(Paragraph("<b>Cleaning Summary</b>", heading_style))
        summary = """
        The uploaded dataset was automatically analyzed and cleaned using the
        selected cleaning operations. The comparison table above highlights the
        changes made to improve the dataset quality before exporting it.
        """
        elements.append(Paragraph(summary, body_style))

    elements.append(Spacer(1, 10))

    # Cleaning Actions
    if is_arabic:
        elements.append(Paragraph(f"<b>{ar(AR_LABELS['cleaning_actions'])}</b>", heading_style))

        if REPORT_DATA["log"]:
            for item in REPORT_DATA["log"]:
                elements.append(Paragraph(
                    ar_paragraph_html(f"• {translate_log_line_ar(item)}", "Amiri", 11, doc.width),
                    body_style
                ))
        else:
            elements.append(Paragraph(ar(AR_LABELS["no_actions"]), body_style))
    else:
        elements.append(Paragraph("<b>Cleaning Actions Performed</b>", heading_style))

        if REPORT_DATA["log"]:
            for item in REPORT_DATA["log"]:
                elements.append(Paragraph(f"• {item}", body_style))
        else:
            elements.append(Paragraph("No cleaning actions were performed.", body_style))

    elements.append(Spacer(1, 14))

    # Final Assessment
    before = REPORT_DATA["before"]["health"]
    after = REPORT_DATA["after"]["health"]
    improvement = after - before

    if is_arabic:
        elements.append(Paragraph(f"<b>{ar(AR_LABELS['final_assessment'])}</b>", heading_style))
        elements.append(Paragraph(
            ar_paragraph_html(ar_assessment(before, after, improvement), "Amiri", 11, doc.width),
            body_style
        ))
    else:
        elements.append(Paragraph("<b>Final Assessment</b>", heading_style))
        assessment = f"""
        The dataset health score improved from <b>{before}%</b> to
        <b>{after}%</b>, resulting in an overall improvement of
        <b>{improvement}%</b>. The cleaned dataset is now more suitable for
        analysis, visualization, and machine learning tasks.
        """
        elements.append(Paragraph(assessment, body_style))

    elements.append(Spacer(1, 12))

    # Footer
    if is_arabic:
        elements.append(Paragraph(
            f"<font color='#6B7280'><i>{ar(AR_LABELS['footer'])}</i></font>",
            body_style
        ))
    else:
        elements.append(Paragraph(
            "<font color='#6B7280'><i>This report was automatically generated by DataRefine.</i></font>",
            body_style
        ))

    # Build the PDF document
    doc.build(elements)

    # Return to the beginning of the file
    buffer.seek(0)

    # Download the generated PDF
    return send_file(
        buffer,
        as_attachment=True,
        download_name="DataRefine_Report.pdf" if not is_arabic else "تقرير_DataRefine.pdf",
        mimetype="application/pdf"
    )

# --------------------------------
# Run application
# --------------------------------

if __name__ == "__main__":
    app.run(debug=True)