/* DataRefine — UI interactions (presentation only) */

document.addEventListener("DOMContentLoaded", function () {
    /* ---------- Scroll reveal ---------- */
    var revealables = document.querySelectorAll(".reveal");

    if ("IntersectionObserver" in window) {
        var observer = new IntersectionObserver(
            function (entries) {
                entries.forEach(function (entry) {
                    if (entry.isIntersecting) {
                        entry.target.classList.add("is-visible");
                        observer.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
        );

        revealables.forEach(function (el) {
            observer.observe(el);
        });
    } else {
        revealables.forEach(function (el) {
            el.classList.add("is-visible");
        });
    }

    /* ---------- File input: name display + drag & drop ---------- */
    var dropzone = document.querySelector(".dropzone");
    var fileInput = dropzone ? dropzone.querySelector('input[type="file"]') : null;
    var fileLabel = dropzone ? dropzone.querySelector("[data-file-name]") : null;

    if (dropzone && fileInput) {

        var success = document.getElementById("uploadSuccess");
        var successText = document.getElementById("uploadSuccessText");

        var showName = function () {
            const currentLanguage = document.documentElement.lang || "en";
            const t = DATAREFINE_TRANSLATIONS[
                document.documentElement.lang || "en"
            ]; if (!fileLabel) return;

            if (fileInput.files && fileInput.files.length) {

                var file = fileInput.files[0];

                fileLabel.textContent = file.name;

                if (!success) return;

                success.classList.remove("hidden");

                // Check if the selected file is a CSV
                if (!file.name.toLowerCase().endsWith(".csv")) {

                    success.classList.add("error");
                    successText.textContent = t["upload.invalidFile"];
                } else {

                    success.classList.remove("error");
                    successText.textContent =
                        file.name + " - " + t["upload.success"];

                }

            } else {

                fileLabel.textContent = t["upload.noFile"];
                if (success) {
                    success.classList.add("hidden");
                }

            }
        };
        fileInput.addEventListener("change", showName);

        ["dragenter", "dragover"].forEach(function (evt) {
            dropzone.addEventListener(evt, function (e) {
                e.preventDefault();
                dropzone.classList.add("is-active");
            });
        });

        ["dragleave", "drop"].forEach(function (evt) {
            dropzone.addEventListener(evt, function (e) {
                e.preventDefault();
                dropzone.classList.remove("is-active");
            });
        });

        dropzone.addEventListener("drop", function (e) {
            if (e.dataTransfer && e.dataTransfer.files.length) {
                fileInput.files = e.dataTransfer.files;
                showName();
            }
        });
    }

    /* ---------- Flash messages: tone + dismiss ---------- */
    document.querySelectorAll(".flash-message").forEach(function (flash) {
        var textEl = flash.querySelector(".flash-text");
        var text = (textEl ? textEl.textContent : flash.textContent).toLowerCase();
        var iconEl = flash.querySelector(".flash-icon");
        var tone = "";
        var icon = "fa-circle-info";

        if (/error|failed|invalid|not allowed|unable/.test(text)) {
            tone = "is-error";
            icon = "fa-circle-exclamation";
        } else if (/warn|missing|careful|no file|please/.test(text)) {
            tone = "is-warning";
            icon = "fa-triangle-exclamation";
        } else if (/success|clean|complete|uploaded|ready|download/.test(text)) {
            tone = "is-success";
            icon = "fa-circle-check";
        }

        if (tone) flash.classList.add(tone);
        if (iconEl) iconEl.className = "fa-solid " + icon + " flash-icon";

        var close = flash.querySelector(".flash-close");
        if (close) {
            close.addEventListener("click", function () {
                flash.classList.add("is-dismissed");
                setTimeout(function () {
                    flash.remove();
                }, 300);
            });
        }
    });

    /* ---------- Wrap any un-wrapped Jinja-rendered tables ---------- */
    document.querySelectorAll(".report-section table").forEach(function (table) {
        if (!table.closest(".table-wrap")) {
            var wrap = document.createElement("div");
            wrap.className = "table-wrap";
            table.parentNode.insertBefore(wrap, table);
            wrap.appendChild(table);
        }
    });
});
/* ---------- File size display ---------- */

document.addEventListener("DOMContentLoaded", function () {
    var dropzone = document.querySelector(".dropzone");
    var fileInput = dropzone ? dropzone.querySelector('input[type="file"]') : null;
    var sizeLabel = dropzone ? dropzone.querySelector("[data-file-size]") : null;

    function formatSize(bytes) {
        if (bytes < 1024) return bytes + " B";
        if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
        return (bytes / (1024 * 1024)).toFixed(2) + " MB";
    }

    function showSize() {
        if (!sizeLabel) return;
        if (fileInput.files && fileInput.files.length) {
            sizeLabel.textContent = formatSize(fileInput.files[0].size);
        } else {
            sizeLabel.textContent = "";
        }
    }

    if (dropzone && fileInput) {
        fileInput.addEventListener("change", showSize);
        dropzone.addEventListener("drop", function () {
            setTimeout(showSize, 0);
        });
    }
});

/* ---------- Dataset Health Score ---------- */

document.addEventListener("DOMContentLoaded", function () {
    document.querySelectorAll(".health-ring[data-health]").forEach(function (ring) {
        var value = parseFloat(ring.getAttribute("data-health"));
        if (isNaN(value)) return;

        var tier = "poor";
        if (value >= 90) tier = "excellent";
        else if (value >= 75) tier = "good";
        else if (value >= 50) tier = "fair";

        ring.classList.add("tier-" + tier);

        var label = ring.querySelector("[data-health-label]");
        var duration = 900;
        var start = null;

        function step(timestamp) {
            if (!start) start = timestamp;
            var progress = Math.min((timestamp - start) / duration, 1);
            var current = Math.round(progress * value);

            ring.style.setProperty("--health-value", current);
            if (label) label.textContent = current + "%";

            if (progress < 1) {
                window.requestAnimationFrame(step);
            }
        }

        window.requestAnimationFrame(step);
    });
});

/* ---------- Loading overlay ---------- */

document.addEventListener("DOMContentLoaded", function () {
    var overlay = document.getElementById("loadingOverlay");
    var messageEl = document.getElementById("loadingMessage");
    var progressBar = document.getElementById("loadingProgressBar");

    if (!overlay) return;

    function startOverlay(type) {
        var lang = (typeof getDataRefineLang === "function") ? getDataRefineLang() : "en";
        var messages = (DATAREFINE_LOADING_MESSAGES[lang] || DATAREFINE_LOADING_MESSAGES.en)[type];

        overlay.classList.add("is-active");

        var step = 0;
        var progress = 0;

        messageEl.textContent = messages[0];
        progressBar.style.width = "8%";

        var interval = setInterval(function () {
            step = (step + 1) % messages.length;
            messageEl.textContent = messages[step];

            progress = Math.min(progress + 22, 92);
            progressBar.style.width = progress + "%";
        }, 900);

        window.addEventListener("pageshow", function reset() {
            clearInterval(interval);
            overlay.classList.remove("is-active");
            progressBar.style.width = "0%";
            window.removeEventListener("pageshow", reset);
        });
    }

    var analyzeForm = document.getElementById("analyzeForm");
    var cleanForm = document.getElementById("cleanForm");

    if (analyzeForm) {
        analyzeForm.addEventListener("submit", function (e) {
            var fileInput = analyzeForm.querySelector('input[type="file"]');
            if (fileInput && fileInput.files && fileInput.files.length) {
                startOverlay("analyze");
            }
        });
    }

    if (cleanForm) {
        cleanForm.addEventListener("submit", function (e) {

            // Check if "Remove Duplicates" is selected
            const removeDuplicates =
                document.querySelector('input[name="remove_duplicates"]').checked;

            // Check if a missing value option is selected
            const missingOption =
                document.querySelector('input[name="missing_option"]:checked');

            // Check if any columns are selected
            const columnSelect =
                document.querySelector('select[name="remove_columns"]');

            const selectedColumns =
                columnSelect &&
                Array.from(columnSelect.options).some(option => option.selected);

            // Stop form submission if no cleaning option is selected
            if (
                !removeDuplicates &&
                !missingOption &&
                !selectedColumns
            ) {
                e.preventDefault();

                const lang = document.documentElement.lang || "en";

                const modal = document.getElementById("cleanWarningModal");
                const title = document.getElementById("cleanWarningTitle");
                const text = document.getElementById("cleanWarningText");

                if (lang === "ar") {
                    title.textContent = "لم يتم اختيار أي عملية تنظيف";
                    text.textContent = "يرجى اختيار عملية تنظيف واحدة على الأقل قبل المتابعة.";
                } else {
                    title.textContent = "No Cleaning Option Selected";
                    text.textContent = "Please select at least one cleaning option before applying.";
                }

                if (modal) {
                    modal.showModal();
                }

                return;
            }

            // Show the loading screen only when cleaning starts
            startOverlay("clean");

        });
    }
});

/* ---------- Dark mode ---------- */

function applyChartTheme(isDark) {
    if (typeof Plotly === "undefined") return;

    var fontColor = isDark ? "#F1F5F9" : "#0F172A";
    var gridColor = isDark ? "#334155" : "#E2E8F0";

    document.querySelectorAll(".js-plotly-plot").forEach(function (chartEl) {
        try {
            Plotly.relayout(chartEl, {
                "font.color": fontColor,
                "xaxis.gridcolor": gridColor,
                "xaxis.zerolinecolor": gridColor,
                "yaxis.gridcolor": gridColor,
                "yaxis.zerolinecolor": gridColor,
                "paper_bgcolor": "rgba(0,0,0,0)",
                "plot_bgcolor": "rgba(0,0,0,0)",
                "hoverlabel.bgcolor": isDark ? "#1E293B" : "#FFFFFF",
                "hoverlabel.font.color": fontColor,
                "legend.font.color": fontColor
            });
        } catch (err) {
            /* chart not fully initialized yet — safe to ignore */
        }
    });
}

document.addEventListener("DOMContentLoaded", function () {
    var toggle = document.getElementById("themeToggle");
    var STORAGE_KEY = "datamedic-theme";

    function applyTheme(isDark) {
        document.documentElement.classList.toggle("dark-mode", isDark);
        if (toggle) {
            var icon = toggle.querySelector("i");
            if (icon) {
                icon.className = isDark ? "fa-solid fa-sun" : "fa-solid fa-moon";
            }
        }
        applyChartTheme(isDark);
    }

    var saved = localStorage.getItem(STORAGE_KEY);
    applyTheme(saved === "dark");

    if (toggle) {
        toggle.addEventListener("click", function () {
            var isDark = !document.documentElement.classList.contains("dark-mode");
            applyTheme(isDark);
            localStorage.setItem(STORAGE_KEY, isDark ? "dark" : "light");
        });
    }
});

/* ---------- Export report (frontend placeholder) ---------- */

document.addEventListener("DOMContentLoaded", function () {
    var exportBtn = document.getElementById("exportReportBtn");
    if (exportBtn) {
        exportBtn.addEventListener("click", function () {
            window.print();
        });
    }
});

/* ---------- Language toggle (i18n) ---------- */

var DATAREFINE_TRANSLATIONS = {
    en: {
        "nav.home": "Home",
        "nav.features": "Features",
        "nav.howToUse": "How to Use",
        "nav.uploadCsv": "Upload CSV",
        "footer.copyright": "\u00A9 2026 DataRefine. All rights reserved.",
        "footer.about": "About",
        "footer.privacy": "Privacy",
        "footer.terms": "Terms",
        "modal.howToUse.title": "How to Use",
        "modal.howToUse.step1": "Upload your CSV dataset.",
        "modal.howToUse.step2": "Review the quality report.",
        "modal.howToUse.step3": "Select the cleaning options.",
        "modal.howToUse.step4": "Apply cleaning.",
        "modal.howToUse.step5": "Download the cleaned CSV.",
        "modal.about.title": "About DataRefine",
        "modal.about.body": "DataRefine is a web application that helps users inspect, clean, and export CSV datasets through an intuitive dashboard. It automates common data quality tasks, making datasets more accurate and ready for analysis.",
        "modal.privacy.title": "Privacy Policy",
        "modal.privacy.body": "Uploaded CSV files are processed only for analysis and cleaning. No data is shared with third parties. Users are responsible for the content of their uploaded datasets.",
        "modal.terms.title": "Terms of Use",
        "modal.terms.body": "DataRefine is intended for educational and demonstration purposes. Users should verify cleaned datasets before using them in production or research environments.",
        "hero.eyebrow": "Automated data quality analysis",
        "hero.title": "DataRefine",
        "hero.subtitle": "Transform messy CSV files into clean, reliable datasets with automated data quality analysis.",
        "upload.title": "Upload Dataset",
        "upload.subtitle": "Select a CSV file to begin the analysis.",
        "upload.chooseFile": "Choose CSV file",
        "upload.dragHint": "or drag and drop it here \u2014 .csv up to 50 MB",
        "upload.noFile": "No file selected",
        "upload.success": "Dataset uploaded successfully!",
        "upload.invalidFile": "Only CSV files are supported.",
        "upload.analyzeBtn": "Analyze Dataset",
        "features.inspection.title": "Data Inspection",
        "features.inspection.body": "Analyze uploaded datasets, preview records, and inspect data quality.",
        "features.inspection.li1": "Analyze uploaded datasets",
        "features.inspection.li2": "Preview records",
        "features.inspection.li3": "View statistics",
        "features.cleaning.title": "Data Cleaning",
        "features.cleaning.body": "Remove duplicates, handle missing values, and filter unwanted columns.",
        "features.cleaning.li1": "Remove duplicates",
        "features.cleaning.li2": "Handle missing values",
        "features.cleaning.li3": "Filter columns",
        "features.export.title": "Export Results",
        "features.export.body": "Compare the results and download the cleaned dataset as a CSV file.",
        "features.export.li1": "Compare before & after",
        "features.export.li2": "Download cleaned CSV",
        "report.overview.title": "Dataset Overview",
        "report.overview.subtitle": "Automated quality snapshot of your uploaded file.",
        "report.rows": "Rows",
        "report.columns": "Columns",
        "report.duplicateRows": "Duplicate Rows",
        "report.memoryUsage": "Memory Usage",
        "report.healthScore": "Health Score",
        "report.healthStatus.excellent": "Excellent",
        "report.healthStatus.good": "Good",
        "report.healthStatus.fair": "Fair",
        "report.healthStatus.poor": "Poor",
        "report.healthDescription.excellent": "Your dataset is clean and ready for analysis.",
        "report.healthDescription.good": "Only minor quality issues were detected.",
        "report.healthDescription.fair": "Cleaning is recommended before analysis.",
        "report.healthDescription.poor": "Significant data quality issues were found.",
        "report.preview.title": "Dataset Preview",
        "report.preview.first": "First 5 Rows",
        "report.preview.last": "Last 5 Rows",
        "report.missing.title": "Missing Values Analysis",
        "report.missing.none": "No missing values found \uD83C\uDF89",
        "report.dataTypes.title": "Data Types Distribution",
        "report.cleaningOptions.title": "Cleaning Options",
        "report.cleaningOptions.removeDuplicates": "Remove Duplicate Rows",
        "report.cleaningOptions.missingValues": "Missing Values",
        "report.cleaningOptions.dropRows": "Drop Missing Rows",
        "report.cleaningOptions.fillValues": "Fill Missing Values",
        "report.cleaningOptions.removeColumns": "Remove Columns",
        "report.cleaningOptions.hint": "Hold Ctrl / Cmd to select multiple columns.",
        "report.cleaningOptions.apply": "Apply Cleaning",
        "report.cleaningSummary.title": "Cleaning Summary",
        "report.cleaningSummary.missingValues": "Missing Values",
        "report.cleaningSummary.duplicates": "Duplicates",
        "report.cleaningSummary.datasetSize": "Dataset Size:",
        "report.before": "Before",
        "report.after": "After",
        "report.cleaningLog.title": "Cleaning Log",
        "report.cleaningLog.success": "Cleaning completed successfully.",
        "report.cleaningLog.empty": "No cleaning actions were performed.",
        "report.cleaningLog.lastCleaned": "Last Cleaned:",
        "report.download.downloadCsv": "Download Cleaned CSV",
        "report.cleaningOptions.removeDuplicatesDesc": "Removes identical duplicate rows while keeping the first occurrence.",
        "report.cleaningOptions.dropRowsDesc": "Removes rows containing one or more missing values.",
        "report.cleaningOptions.fillValuesDesc": "Fills numeric values with the mean and text values with the most frequent value (mode).",
        "report.cleaningOptions.removeColumnsDesc": "Selected columns will be permanently removed from the cleaned dataset.",
        "cleaned.uploadAnother": "Upload Another Dataset",
        "cleaningLog.removedDuplicates": "Removed {count} duplicate rows",
        "cleaningLog.removedMissing": "Removed {count} rows with missing values",
        "cleaningLog.filledNumeric": "Filled missing numeric values using mean",
        "cleaningLog.filledText": "Filled missing text values using mode",
        "cleaningLog.removedColumns": "Removed columns: {columns}",
        "cleaningLog.finished": "Dataset cleaned successfully",
        "report.download.exportReport": "Export Report",
        "cleaned.overview.title": "Dataset Overview (After Cleaning)",
        "cleaned.preview.title": "Cleaned Dataset Preview",
        "cleaned.healthScore": "Dataset Health After Cleaning",
        "cleaned.overview.subtitle": "Automated quality snapshot of your uploaded file after cleaning."
    },
    ar: {
        "nav.home": "\u0627\u0644\u0631\u0626\u064A\u0633\u064A\u0629",
        "nav.features": "\u0627\u0644\u0645\u064A\u0632\u0627\u062A",
        "nav.howToUse": "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
        "nav.uploadCsv": "\u0631\u0641\u0639 \u0645\u0644\u0641 CSV",
        "footer.copyright": "\u00A9 2026 DataRefine. \u062C\u0645\u064A\u0639 \u0627\u0644\u062D\u0642\u0648\u0642 \u0645\u062D\u0641\u0648\u0638\u0629.",
        "footer.about": "\u0645\u0646 \u0646\u062D\u0646",
        "footer.privacy": "\u0627\u0644\u062E\u0635\u0648\u0635\u064A\u0629",
        "footer.terms": "\u0627\u0644\u0634\u0631\u0648\u0637",
        "modal.howToUse.title": "\u0637\u0631\u064A\u0642\u0629 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
        "modal.howToUse.step1": "\u0642\u0645 \u0628\u0631\u0641\u0639 \u0645\u0644\u0641 CSV \u0627\u0644\u062E\u0627\u0635 \u0628\u0643.",
        "modal.howToUse.step2": "\u0631\u0627\u062C\u0639 \u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u062C\u0648\u062F\u0629.",
        "modal.howToUse.step3": "\u062D\u062F\u062F \u062E\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u062A\u0646\u0638\u064A\u0641.",
        "modal.howToUse.step4": "\u0637\u0628\u0642 \u0627\u0644\u062A\u0646\u0638\u064A\u0641.",
        "modal.howToUse.step5": "\u062D\u0645\u0651\u0644 \u0645\u0644\u0641 CSV \u0627\u0644\u0645\u0646\u0638\u0641.",
        "modal.about.title": "\u062D\u0648\u0644 DataRefine",
        "modal.about.body": "DataRefine \u062A\u0637\u0628\u064A\u0642 \u0648\u064A\u0628 \u064A\u0633\u0627\u0639\u062F \u0627\u0644\u0645\u0633\u062A\u062E\u062F\u0645\u064A\u0646 \u0639\u0644\u0649 \u0641\u062D\u0635 \u0648\u062A\u0646\u0638\u064A\u0641 \u0648\u062A\u0635\u062F\u064A\u0631 \u0645\u0644\u0641\u0627\u062A CSV \u0645\u0646 \u062E\u0644\u0627\u0644 \u0644\u0648\u062D\u0629 \u062A\u062D\u0643\u0645 \u0633\u0647\u0644\u0629.",
        "modal.privacy.title": "\u0633\u064A\u0627\u0633\u0629 \u0627\u0644\u062E\u0635\u0648\u0635\u064A\u0629",
        "modal.privacy.body": "\u062A\u062A\u0645 \u0645\u0639\u0627\u0644\u062C\u0629 \u0645\u0644\u0641\u0627\u062A CSV \u0627\u0644\u0645\u0631\u0641\u0648\u0639\u0629 \u0644\u0623\u063A\u0631\u0627\u0636 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u0648\u0627\u0644\u062A\u0646\u0638\u064A\u0641 \u0641\u0642\u0637. \u0644\u0627 \u064A\u062A\u0645 \u0645\u0634\u0627\u0631\u0643\u0629 \u0623\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0645\u0639 \u0623\u0637\u0631\u0627\u0641 \u062B\u0627\u0644\u062B\u0629.",
        "modal.terms.title": "\u0634\u0631\u0648\u0637 \u0627\u0644\u0627\u0633\u062A\u062E\u062F\u0627\u0645",
        "modal.terms.body": "DataRefine \u0645\u062E\u0635\u0635 \u0644\u0644\u0623\u063A\u0631\u0627\u0636 \u0627\u0644\u062A\u0639\u0644\u064A\u0645\u064A\u0629 \u0648\u0627\u0644\u062A\u0648\u0636\u064A\u062D\u064A\u0629. \u064A\u0631\u062C\u0649 \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0646\u0638\u0641\u0629 \u0642\u0628\u0644 \u0627\u0633\u062A\u062E\u062F\u0627\u0645\u0647\u0627.",
        "hero.eyebrow": "\u062A\u062D\u0644\u064A\u0644 \u0622\u0644\u064A \u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "hero.title": "DataRefine",
        "hero.subtitle": "\u062D\u0648\u0651\u0644 \u0645\u0644\u0641\u0627\u062A CSV \u0627\u0644\u0641\u0648\u0636\u0648\u064A\u0629 \u0625\u0644\u0649 \u0628\u064A\u0627\u0646\u0627\u062A \u0646\u0638\u064A\u0641\u0629 \u0648\u0645\u0648\u062B\u0648\u0642\u0629 \u0645\u0639 \u062A\u062D\u0644\u064A\u0644 \u0622\u0644\u064A \u0644\u062C\u0648\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.",
        "upload.title": "\u0631\u0641\u0639 \u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "upload.subtitle": "\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 CSV \u0644\u0628\u062F\u0621 \u0627\u0644\u062A\u062D\u0644\u064A\u0644.",
        "upload.chooseFile": "\u0627\u062E\u062A\u0631 \u0645\u0644\u0641 CSV",
        "upload.dragHint": "\u0623\u0648 \u0627\u0633\u062D\u0628 \u0648\u0623\u0641\u0644\u062A \u0647\u0646\u0627 \u2014 .csv \u062D\u062A\u0649 50 \u0645\u064A\u062C\u0627\u0628\u0627\u064A\u062A",
        "upload.noFile": "\u0644\u0645 \u064A\u062A\u0645 \u0627\u062E\u062A\u064A\u0627\u0631 \u0645\u0644\u0641",
        "upload.success": "تم رفع ملف البيانات بنجاح!",
        "upload.invalidFile": "يُسمح فقط بملفات CSV.",
        "upload.analyzeBtn": "\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "features.inspection.title": "\u0641\u062D\u0635 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "features.inspection.body": "\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0641\u0648\u0639\u0629\u060C \u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0633\u062C\u0644\u0627\u062A\u060C \u0648\u0641\u062D\u0635 \u062C\u0648\u062F\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.",
        "features.inspection.li1": "\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0631\u0641\u0648\u0639\u0629",
        "features.inspection.li2": "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0633\u062C\u0644\u0627\u062A",
        "features.inspection.li3": "\u0639\u0631\u0636 \u0627\u0644\u0625\u062D\u0635\u0627\u0626\u064A\u0627\u062A",
        "features.cleaning.title": "\u062A\u0646\u0638\u064A\u0641 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "features.cleaning.body": "\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u062A\u0643\u0631\u0627\u0631\u060C \u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629\u060C \u0648\u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u0623\u0639\u0645\u062F\u0629 \u063A\u064A\u0631 \u0627\u0644\u0645\u0631\u063A\u0648\u0628 \u0628\u0647\u0627.",
        "features.cleaning.li1": "\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u062A\u0643\u0631\u0627\u0631",
        "features.cleaning.li2": "\u0645\u0639\u0627\u0644\u062C\u0629 \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629",
        "features.cleaning.li3": "\u062A\u0635\u0641\u064A\u0629 \u0627\u0644\u0623\u0639\u0645\u062F\u0629",
        "features.export.title": "\u062A\u0635\u062F\u064A\u0631 \u0627\u0644\u0646\u062A\u0627\u0626\u062C",
        "features.export.body": "\u0642\u0627\u0631\u0646 \u0627\u0644\u0646\u062A\u0627\u0626\u062C \u0648\u062D\u0645\u0651\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0645\u0646\u0638\u0641\u0629 \u0643\u0645\u0644\u0641 CSV.",
        "features.export.li1": "\u0645\u0642\u0627\u0631\u0646\u0629 \u0642\u0628\u0644 \u0648\u0628\u0639\u062F \u0627\u0644\u062A\u0646\u0638\u064A\u0641",
        "features.export.li2": "\u062A\u062D\u0645\u064A\u0644 \u0645\u0644\u0641 CSV \u0627\u0644\u0645\u0646\u0638\u0641",
        "report.overview.title": "\u0646\u0638\u0631\u0629 \u0639\u0627\u0645\u0629 \u0639\u0644\u0649 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "report.overview.subtitle": "\u0644\u0645\u062D\u0629 \u0622\u0644\u064A\u0629 \u0639\u0646 \u062C\u0648\u062F\u0629 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0630\u064A \u0631\u0641\u0639\u062A\u0647.",
        "report.rows": "\u0627\u0644\u0635\u0641\u0648\u0641",
        "report.columns": "\u0627\u0644\u0623\u0639\u0645\u062F\u0629",
        "report.duplicateRows": "\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0645\u0643\u0631\u0631\u0629",
        "report.memoryUsage": "\u0627\u0633\u062A\u062E\u062F\u0627\u0645 \u0627\u0644\u0630\u0627\u0643\u0631\u0629",
        "report.healthScore": "\u0645\u0624\u0634\u0631 \u0627\u0644\u062C\u0648\u062F\u0629",
        "report.healthStatus.excellent": "ممتاز",
        "report.healthStatus.good": "جيد",
        "report.healthStatus.fair": "متوسط",
        "report.healthStatus.poor": "ضعيف",
        "report.healthDescription.excellent": "مجموعة البيانات نظيفة وجاهزة للتحليل.",
        "report.healthDescription.good": "تم اكتشاف بعض المشكلات البسيطة فقط.",
        "report.healthDescription.fair": "يُنصح بتنظيف البيانات قبل تحليلها.",
        "report.healthDescription.poor": "تم العثور على مشكلات كبيرة في جودة البيانات.",
        "report.cleaningOptions.removeDuplicatesDesc": "يزيل الصفوف المكررة المتطابقة مع الاحتفاظ بأول صف.",
        "report.cleaningOptions.dropRowsDesc": "يزيل الصفوف التي تحتوي على قيمة مفقودة واحدة أو أكثر.",
        "report.cleaningOptions.fillValuesDesc": "يملأ القيم الرقمية بمتوسط العمود، والقيم النصية بالقيمة الأكثر تكرارًا (المنوال).",
        "report.cleaningOptions.removeColumnsDesc": "سيتم حذف الأعمدة المحددة نهائيًا من مجموعة البيانات بعد التنظيف.",
        "report.preview.title": "\u0645\u0639\u0627\u064A\u0646\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "report.preview.first": "\u0623\u0648\u0644 5 \u0635\u0641\u0648\u0641",
        "report.preview.last": "\u0622\u062E\u0631 5 \u0635\u0641\u0648\u0641",
        "report.missing.title": "\u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629",
        "report.missing.none": "\u0644\u0627 \u062A\u0648\u062C\u062F \u0642\u064A\u0645 \u0645\u0641\u0642\u0648\u062F\u0629 \uD83C\uDF89",
        "report.dataTypes.title": "\u062A\u0648\u0632\u064A\u0639 \u0623\u0646\u0648\u0627\u0639 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A",
        "report.cleaningOptions.title": "\u062E\u064A\u0627\u0631\u0627\u062A \u0627\u0644\u062A\u0646\u0638\u064A\u0641",
        "report.cleaningOptions.removeDuplicates": "\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0645\u0643\u0631\u0631\u0629",
        "report.cleaningOptions.missingValues": "\u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629",
        "report.cleaningOptions.dropRows": "\u062D\u0630\u0641 \u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0646\u0627\u0642\u0635\u0629",
        "report.cleaningOptions.fillValues": "\u062A\u0639\u0628\u0626\u0629 \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629",
        "report.cleaningOptions.removeColumns": "\u0625\u0632\u0627\u0644\u0629 \u0627\u0644\u0623\u0639\u0645\u062F\u0629",
        "report.cleaningOptions.hint": "\u0627\u0636\u063A\u0637 Ctrl / Cmd \u0644\u0627\u062E\u062A\u064A\u0627\u0631 \u0623\u0643\u062B\u0631 \u0645\u0646 \u0639\u0645\u0648\u062F.",
        "report.cleaningOptions.apply": "\u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u062A\u0646\u0638\u064A\u0641",
        "report.cleaningSummary.title": "\u0645\u0644\u062E\u0635 \u0627\u0644\u062A\u0646\u0638\u064A\u0641",
        "report.cleaningSummary.missingValues": "\u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629",
        "report.cleaningSummary.duplicates": "\u0627\u0644\u0635\u0641\u0648\u0641 \u0627\u0644\u0645\u0643\u0631\u0631\u0629",
        "report.cleaningSummary.datasetSize": "\u062D\u062C\u0645 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A:",
        "report.before": "قبل التنظيف",
        "report.after": "بعد التنظيف",
        "report.cleaningLog.title": "\u0633\u062C\u0644 \u0627\u0644\u062A\u0646\u0638\u064A\u0641",
        "report.cleaningLog.success": "\u062A\u0645 \u0627\u0644\u062A\u0646\u0638\u064A\u0641 \u0628\u0646\u062C\u0627\u062D.",
        "report.cleaningLog.empty": "\u0644\u0645 \u064A\u062A\u0645 \u0625\u062C\u0631\u0627\u0621 \u0623\u064A \u0625\u062C\u0631\u0627\u0621\u0627\u062A \u062A\u0646\u0638\u064A\u0641.",
        "report.cleaningLog.lastCleaned": "\u0622\u062E\u0631 \u062A\u0646\u0638\u064A\u0641:",
        "cleaningLog.removedDuplicates": "تم حذف {count} صفوف مكررة",
        "cleaningLog.removedMissing": "تم حذف {count} صفوف تحتوي على قيم مفقودة",
        "cleaningLog.filledNumeric": "تم تعويض القيم الرقمية المفقودة باستخدام المتوسط",
        "cleaningLog.filledText": "تم تعويض القيم النصية المفقودة باستخدام المنوال",
        "cleaningLog.removedColumns": "تم حذف الأعمدة: {columns}",
        "cleaningLog.finished": "تم تنظيف مجموعة البيانات بنجاح",
        "cleaned.uploadAnother": "رفع مجموعة بيانات أخرى",
        "report.download.downloadCsv": "\u062A\u062D\u0645\u064A\u0644 \u0645\u0644\u0641 CSV \u0627\u0644\u0645\u0646\u0638\u0641",
        "report.download.exportReport": "\u062A\u0635\u062F\u064A\u0631 \u0627\u0644\u062A\u0642\u0631\u064A\u0631",
        "cleaned.overview.title": "نظرة عامة على مجموعة البيانات بعد التنظيف",
        "cleaned.preview.title": "معاينة مجموعة البيانات بعد التنظيف",
        "cleaned.healthScore": "درجة جودة البيانات بعد التنظيف",
        "cleaned.overview.subtitle": "نظرة عامة على جودة البيانات بعد التنظيف"
    }
};

/* Exact-match translations for server-rendered flash notifications */
var DATAREFINE_NOTIFICATIONS = {
    "Please upload a CSV file.": "\u064A\u0631\u062C\u0649 \u0631\u0641\u0639 \u0645\u0644\u0641 CSV.",
    "Only CSV files are supported.": "\u0645\u0644\u0641\u0627\u062A CSV \u0641\u0642\u0637 \u0645\u062F\u0639\u0648\u0645\u0629.",
    "Unable to read the uploaded file.": "\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u0641\u0648\u0639.",
    "Unable to read the uploaded CSV file.": "\u062A\u0639\u0630\u0631 \u0642\u0631\u0627\u0621\u0629 \u0645\u0644\u0641 CSV \u0627\u0644\u0645\u0631\u0641\u0648\u0639.",
    "Dataset not found.": "\u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u062C\u0645\u0648\u0639\u0629 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A.",
    "Uploaded file no longer exists.": "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0631\u0641\u0648\u0639 \u0644\u0645 \u064A\u0639\u062F \u0645\u0648\u062C\u0648\u062F\u0627.",
    "Cleaned file not found.": "\u0627\u0644\u0645\u0644\u0641 \u0627\u0644\u0645\u0646\u0638\u0641 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F."
};

/* Exact-match translations for the <title> tag, keyed by the rendered English title */
var DATAREFINE_TITLES = {
    "DataRefine": "DataRefine",
    "Analysis Report — DataRefine": "\u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u062A\u062D\u0644\u064A\u0644 \u2014 DataRefine",
    "Cleaning Results — DataRefine": "\u0646\u062A\u0627\u0626\u062C \u0627\u0644\u062A\u0646\u0638\u064A\u0641 \u2014 DataRefine"
};

var DATAREFINE_LOADING_MESSAGES = {
    en: {
        analyze: ["Analyzing dataset...", "Inspecting missing values...", "Checking duplicates...", "Preparing dashboard..."],
        clean: ["Cleaning dataset...", "Applying selected operations...", "Generating report..."]
    },
    ar: {
        analyze: [
            "\u062C\u0627\u0631\u064D \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A...",
            "\u062C\u0627\u0631\u064D \u0641\u062D\u0635 \u0627\u0644\u0642\u064A\u0645 \u0627\u0644\u0645\u0641\u0642\u0648\u062F\u0629...",
            "\u062C\u0627\u0631\u064D \u0627\u0644\u062A\u062D\u0642\u0642 \u0645\u0646 \u0627\u0644\u062A\u0643\u0631\u0627\u0631...",
            "\u062C\u0627\u0631\u064D \u062A\u062C\u0647\u064A\u0632 \u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645..."
        ],
        clean: [
            "\u062C\u0627\u0631\u064D \u062A\u0646\u0638\u064A\u0641 \u0627\u0644\u0628\u064A\u0627\u0646\u0627\u062A...",
            "\u062C\u0627\u0631\u064D \u062A\u0637\u0628\u064A\u0642 \u0627\u0644\u0625\u062C\u0631\u0627\u0621\u0627\u062A \u0627\u0644\u0645\u062E\u062A\u0627\u0631\u0629...",
            "\u062C\u0627\u0631\u064D \u0625\u0646\u0634\u0627\u0621 \u0627\u0644\u062A\u0642\u0631\u064A\u0631..."
        ]
    }
};

function getDataRefineLang() {
    return document.documentElement.getAttribute("lang") === "ar" ? "ar" : "en";
}

/* ---------- Export report language ---------- */

document.addEventListener("DOMContentLoaded", function () {
    var exportLink = document.getElementById("exportReportLink");
    if (exportLink) {
        exportLink.addEventListener("click", function (e) {
            e.preventDefault();
            var baseUrl = exportLink.getAttribute("href");
            window.location.href = baseUrl + "?lang=" + getDataRefineLang();
        });
    }
});

function applyDataRefineLanguage(lang) {

    var dict = DATAREFINE_TRANSLATIONS[lang] || DATAREFINE_TRANSLATIONS.en;

    document.documentElement.setAttribute("lang", lang);
    document.documentElement.setAttribute("dir", lang === "ar" ? "rtl" : "ltr");

    /* ---------- Translate normal text ---------- */
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
        var key = el.getAttribute("data-i18n");
        if (dict[key]) {
            el.textContent = dict[key];
        }
    });

    /* ---------- Upload file label ---------- */
    var fileLabel = document.querySelector("[data-file-name]");
    var fileInput = document.getElementById("file-input");

    if (fileLabel && fileInput) {

        if (fileInput.files.length) {
            fileLabel.textContent = fileInput.files[0].name;
        } else {
            fileLabel.textContent = dict["upload.noFile"];
        }

    }

    /* ---------- Upload success / error message ---------- */
    var success = document.getElementById("uploadSuccess");
    var successText = document.getElementById("uploadSuccessText");

    if (success && !success.classList.contains("hidden") && fileInput && fileInput.files.length) {

        if (success.classList.contains("error")) {

            successText.textContent = dict["upload.invalidFile"];

        } else {

            successText.textContent =
                fileInput.files[0].name + " - " + dict["upload.success"];

        }

    }

    /* ---------- Health description ---------- */
    document.querySelectorAll("[data-health-description]").forEach(function (el) {

        var level = el.getAttribute("data-health-description");
        var key = "report.healthDescription." + level;

        if (dict[key]) {
            el.textContent = dict[key];
        }

    });

    /* ---------- Page title ---------- */
    var newTitle = DATAREFINE_TITLES[document.title];

    if (lang === "ar" && newTitle) {

        document.title = newTitle;

    } else if (lang === "en") {

        for (var enTitle in DATAREFINE_TITLES) {

            if (DATAREFINE_TITLES[enTitle] === document.title) {

                document.title = enTitle;
                break;

            }

        }

    }

    /* ---------- Flash notifications ---------- */
    document.querySelectorAll(".flash-text").forEach(function (el) {

        var original = el.getAttribute("data-original-text") || el.textContent.trim();

        el.setAttribute("data-original-text", original);

        if (lang === "ar" && DATAREFINE_NOTIFICATIONS[original]) {

            el.textContent = DATAREFINE_NOTIFICATIONS[original];

        } else {

            el.textContent = original;

        }

    });

    /* ---------- Language button ---------- */
    var langBtn = document.getElementById("langToggle");

    if (langBtn) {

        var label = langBtn.querySelector(".lang-toggle-label");

        if (label) {
            label.textContent = lang === "ar" ? "AR" : "EN";
        }

    }

    /* ---------- Transelating Cleaning log ---------- */
    translateCleaningLog(lang);


}

document.addEventListener("DOMContentLoaded", function () {
    var STORAGE_KEY = "datamedic-lang";
    var toggle = document.getElementById("langToggle");
    var saved = localStorage.getItem(STORAGE_KEY) || "en";

    applyDataRefineLanguage(saved);

    if (toggle) {
        toggle.addEventListener("click", function () {
            var next = getDataRefineLang() === "ar" ? "en" : "ar";
            applyDataRefineLanguage(next);
            localStorage.setItem(STORAGE_KEY, next);
        });
    }
});

function translateCleaningLog(lang) {

    const t = DATAREFINE_TRANSLATIONS[lang] || {};

    document.querySelectorAll(".log-text").forEach(function (log) {

        let text = log.dataset.original;
        if (text.match(/^Removed (\d+) duplicate rows?$/)) {
            const count = text.match(/^Removed (\d+) duplicate rows?$/)[1];
            if (t["cleaningLog.removedDuplicates"]) {
                text = t["cleaningLog.removedDuplicates"].replace("{count}", count);
            }
        }

        else if (text.match(/^Removed (\d+) rows with missing values$/)) {
            const count = text.match(/^Removed (\d+) rows with missing values$/)[1];
            if (t["cleaningLog.removedMissing"]) {
                text = t["cleaningLog.removedMissing"].replace("{count}", count);
            }
        }

        else if (text === "Filled missing numeric values using mean") {
            if (t["cleaningLog.filledNumeric"])
                text = t["cleaningLog.filledNumeric"];
        }

        else if (text === "Filled missing text values using mode") {
            if (t["cleaningLog.filledText"])
                text = t["cleaningLog.filledText"];
        }

        else if (text.startsWith("Removed columns:")) {
            const cols = text.replace("Removed columns:", "").trim();
            if (t["cleaningLog.removedColumns"]) {
                text = t["cleaningLog.removedColumns"].replace("{columns}", cols);
            }
        }

        else if (text === "Dataset cleaned successfully") {
            if (t["cleaningLog.finished"])
                text = t["cleaningLog.finished"];
        }

        if (lang === "en") {
            log.textContent = log.dataset.original;
        } else {
            log.textContent = text;
        }
    });

}