from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from transformer import transform_csv

app = FastAPI(title="Data Bridge API")

# Allow frontend files (even on a different local port) to call this API
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


class TransformRequest(BaseModel):
    csv_text: str
    column_rules: dict
    date_format: str = "%d/%m/%Y"


@app.get("/health")
def health_check():
    return {"status": "ok"}


@app.post("/transform")
def run_transform(payload: TransformRequest):
    result = transform_csv(
        csv_text=payload.csv_text,
        column_rules=payload.column_rules,
        target_date_format=payload.date_format,
    )
    return result