import io

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from pydantic import BaseModel
from pathlib import Path
from fastapi.staticfiles import StaticFiles

from transformer import transform_csv

app = FastAPI(title="Data Bridge API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], 
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)




class TransformRequest(BaseModel):
    csv_text: str
    column_rules: dict
    date_format: str = "%d/%m/%Y"
    delimiter: str = ","


def _execute_transform(payload: TransformRequest) -> dict:
    return transform_csv(
        csv_text=payload.csv_text,
        column_rules=payload.column_rules,
        target_date_format=payload.date_format,
        delimiter=payload.delimiter,
    )


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/transform")
def run_transform(payload: TransformRequest):
    return _execute_transform(payload)


@app.post("/export-xlsx")
def export_xlsx(payload: TransformRequest):
    result = _execute_transform(payload)
    rows = result.get("rows", [])
    headers = list(rows[0].keys()) if rows else []

    wb = Workbook()
    ws = wb.active
    ws.title = "Cleaned Data"

    header_font = Font(bold=True, color="FFFFFF")
    header_fill = PatternFill("solid", fgColor="1E293B")
    cell_align = Alignment(horizontal="left", vertical="center")

    if headers:
        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            cell = ws.cell(row=1, column=col_idx)
            cell.font = header_font
            cell.fill = header_fill
            cell.alignment = cell_align
        ws.row_dimensions[1].height = 24

    for row_offset, row in enumerate(rows, start=2):
        values = [row.get(col, "") for col in headers]
        ws.append(values)

        for col_idx, val in enumerate(values, start=1):
            cell = ws.cell(row=row_offset, column=col_idx)
            text_val = str(val or "")
            cell.alignment = cell_align

            # Force text format on phone/long digit strings so Excel keeps '+' and avoids scientific notation
            if text_val.startswith("+") or (text_val.isdigit() and len(text_val) >= 10):
                cell.number_format = "@"

    for col_idx, col_name in enumerate(headers, start=1):
        max_len = len(str(col_name))
        for row_idx in range(2, len(rows) + 2):
            cell_str = str(ws.cell(row=row_idx, column=col_idx).value or "")
            if len(cell_str) > max_len:
                max_len = len(cell_str)
        ws.column_dimensions[get_column_letter(col_idx)].width = min(max_len + 5, 42)

    buffer = io.BytesIO()
    wb.save(buffer)
    buffer.seek(0)

    return StreamingResponse(
        buffer,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="cleaned_output.xlsx"'},
    )

frontend_dir = Path(__file__).resolve().parent.parent / "Frontend"
app.mount("/", StaticFiles(directory=frontend_dir, html=True), name="frontend")