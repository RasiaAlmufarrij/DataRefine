# DataRefine – Automated Data Quality & Cleaning Dashboard

DataRefine is a Flask-based web application that helps users analyze, clean, and export CSV datasets through an intuitive dashboard. The application automates common data quality tasks, making datasets more accurate and ready for analysis.

---

## Features

- Upload and analyze CSV datasets
- View dataset overview
  - Number of rows and columns
  - Memory usage
  - Duplicate rows
  - Health score
- Preview the first and last five rows
- Analyze missing values
- Visualize data type distribution
- Remove duplicate rows
- Handle missing values
  - Drop incomplete rows
  - Fill missing numeric values with the mean
  - Fill missing text values with the mode
- Remove selected columns
- Compare dataset statistics before and after cleaning
- Download the cleaned CSV file
- Export a PDF summary report
- Light/Dark mode
- English and Arabic interface support
- Responsive design

---

## Technologies Used

### Backend
- Python
- Flask
- Pandas
- ReportLab

### Frontend
- HTML5
- CSS3
- JavaScript
- Jinja2 Templates
- Font Awesome

### Visualization
- Plotly

---

## Project Structure

```
DataRefine-Task6/
│
├── app.py
├── requirements.txt
├── sample.csv
│
├── static/
│   ├── css/
│   │   └── style.css
│   │
│   ├── js/
│   │   └── script.js
│   │
│   └── images/
│       ├── logo.png
│       └── favicon.png
│
├── templates/
│   ├── base.html
│   ├── index.html
|   ├── report.html
│   └── cleaned.html
│
├── utils/
│   ├── analyzer.py
│   ├── charts.py
│   └── cleaner.py
│
├── uploads/
├── cleaned/
└── README.md
```

---

## Installation

Open the project folder in Visual Studio Code.

Install the required packages:

```bash
pip install -r requirements.txt
```

Run the application:

```bash
python app.py
```

Open your browser and visit:

```
http://127.0.0.1:5000
```

---

## How to Use

1. Upload a CSV dataset.
2. Review the dataset overview and quality analysis.
3. Select the desired cleaning options.
4. Apply data cleaning.
5. Compare the results.
6. Download the cleaned CSV file.
7. Export the PDF report if needed.

---

## Sample Dataset

A sample CSV file (`sample.csv`) is included for testing the application.


---

## Requirements

The project dependencies are listed in `requirements.txt`.

---

## Author

Developed as part of the Summer Training Program at Sweesa.

**Author:** Rasia Almufarrij

---

## License

This project is intended for educational purposes.