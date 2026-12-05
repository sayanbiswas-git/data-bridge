# Data Bridge — CSV Cleaner, Mapper & Excel Exporter

**Data Bridge** is a lightweight web utility built with **FastAPI** and **Vanilla JavaScript** that cleans, normalizes, maps, and exports messy ERP, e-commerce, and CRM CSV/TSV exports without spreadsheet formatting headaches.

---

## Live Demo

**[Launch Data Bridge Live](https://data-bridge-ar80.onrender.com)**

> **Note:** Hosted on Render's Free tier. If the app has been idle, the initial page load may take **40–50 seconds** while the server wakes up. Once awake, all transformations and `.xlsx` exports respond immediately.

---

## Key Features

* **Dynamic Multi-Column Mapping:** Upload or paste CSV/TSV files with any number of columns, filter headers in real time, rename target columns, or leave a target blank to skip it from export.
* **Smart Auto-Detection & Cleaning Rules:**
  * **Text (Clean):** Trims whitespace and collapses extra internal spaces.
  * **Title Case & UPPERCASE:** Standardizes names, cities, state codes, and GST/PAN fields.
  * **Date Normalization:** Parses mixed formats (`YYYY-MM-DD`, `DD/MM/YYYY`, `DD-Mon-YYYY`, etc.) into a chosen output format while flagging invalid dates (e.g., `99/99/2026`) instead of silently corrupting them.
  * **Indian Phone Normalization (`+91`):** Strips spaces/hyphens/leading zeros and standardizes valid 10-digit Indian mobile numbers to `+91XXXXXXXXXX`, flagging malformed numbers.
  * **Currency & Numbers:** Strips currency symbols (`₹`, `$`) and commas, preserving `.00` decimal precision.
* **Validation Warnings & Summary Stats:** Displays input/output row counts, mapped column count, and row-level warnings before export.
* **Multi-Preset Persistence (`localStorage`):** Save, auto-apply, and delete named workflow presets (delimiter, date format, column rules, and sample input) across browser reloads.
* **Trap-Free CSV & Styled `.XLSX` Export:**
  * UTF-8 BOM CSV download so symbols like `₹` open cleanly in Excel.
  * Styled `.xlsx` workbook export via `openpyxl` with dark header styling, auto-fitted column widths, text-enforced phone cells (preventing `9.19877E+11` scientific notation), and two-decimal currency formatting.

---

## Project Structure

```text
Data-Bridge/
├── Backend/
│   ├── main.py            # FastAPI routes (/transform, /export-xlsx), static hosting & openpyxl styling
│   ├── transformer.py     # Cleaning rules, regex parsers, date/phone validation
│   └── requirements.txt   # Python dependencies (fastapi, uvicorn, pydantic, openpyxl)
├── Frontend/
│   ├── index.html         # Workspace layout, preset bar, mapper & preview panels
│   ├── styles.css         # Dark UI styling
│   └── app.js             # CSV parser, dynamic mapper, localStorage presets, API & export handlers
└── README.md