import csv
import io
import re
from datetime import datetime


def normalize_text(value: str) -> str:
    """Trim outer whitespace and collapse multiple internal spaces."""
    return " ".join(value.strip().split())


def normalize_currency(value: str) -> str:
    """Strip currency symbols, commas, and spaces (e.g., '₹ 1,250.50' -> '1250.50')."""
    cleaned = re.sub(r"[₹$,\s]", "", value.strip())
    if not cleaned:
        return ""
    try:
        return f"{float(cleaned):.2f}"
    except ValueError:
        return value.strip()  # Keep original so validation can flag it


def normalize_phone_in(value: str) -> tuple[str, bool]:
    """
    Standardize Indian phone numbers to +91XXXXXXXXXX.
    Returns (formatted_value, is_valid).
    """
    digits = re.sub(r"\D", "", value)
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    if len(digits) == 10 and digits[0] in "6789":
        return f"+91{digits}", True
    return value.strip(), False


def normalize_date(value: str, target_format: str = "%d/%m/%Y") -> tuple[str, bool]:
    """Try common input date formats and convert to target_format."""
    raw = value.strip()
    known_formats = ("%Y-%m-%d", "%d/%m/%Y", "%m/%d/%Y", "%d-%m-%Y", "%d-%b-%Y")
    for fmt in known_formats:
        try:
            parsed = datetime.strptime(raw, fmt)
            return parsed.strftime(target_format), True
        except ValueError:
            continue
    return raw, False


def transform_csv(
    csv_text: str,
    column_rules: dict,
    target_date_format: str = "%d/%m/%Y",
) -> dict:
    """
    Transform raw CSV text according to column_rules and return cleaned rows + warnings.
    """
    reader = csv.DictReader(io.StringIO(csv_text))
    cleaned_rows = []
    warnings = []

    for row_idx, row in enumerate(reader, start=2):
        new_row = {}

        for src_col, cfg in column_rules.items():
            target_col = (cfg.get("target") or "").strip()
            if not target_col:
                continue

            raw_val = row.get(src_col, "") or ""
            rule = cfg.get("rule", "text")

            if rule == "date":
                val, ok = normalize_date(raw_val, target_date_format)
                if raw_val.strip() and not ok:
                    warnings.append(f"Row {row_idx} ({src_col}): invalid date '{raw_val}'")
            elif rule == "phone_in":
                val, ok = normalize_phone_in(raw_val)
                if raw_val.strip() and not ok:
                    warnings.append(f"Row {row_idx} ({src_col}): invalid Indian phone '{raw_val}'")
            elif rule == "currency":
                val = normalize_currency(raw_val)
            else:
                val = normalize_text(raw_val)

            new_row[target_col] = val

        if new_row:
            cleaned_rows.append(new_row)

    return {"rows": cleaned_rows, "warnings": warnings}