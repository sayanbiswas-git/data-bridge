# Data Bridge

A lightweight CSV cleaner and column mapper built with FastAPI and Vanilla HTML/CSS/JS.

## Structure
- `Backend/transformer.py` — Pure Python data cleaning & validation rules (text, dates, Indian phone numbers, currency)
- `Backend/main.py` — FastAPI server exposing `/health` and `/transform`
- `Frontend/` — Browser UI (`index.html`, `styles.css`, `app.js`)

## Run Locally
1. Create & activate a virtual environment, then install dependencies:
   ```bash
   pip install "fastapi[standard]"