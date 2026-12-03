import csv
import io
import re
from datetime import datetime


def normalize_text(value: str, mode: str = "clean") -> str:
    """Clean whitespace and optionally apply text casing."""
    cleaned = " ".join((value or "").strip().split())
    if mode == "upper":
        return cleaned.upper()
    if mode == "title":
        return cleaned.title()
    return cleaned


def normalize_number(value: str, keep_decimals: bool = True) -> str:
    """Strip commas/spaces/currency symbols and return a plain numeric string."""
    cleaned = re.sub(r"[₹$,\s]", "", (value or "").strip())
    if not cleaned:
        return ""
    try:
        num = float(cleaned)
        if keep_decimals:
            return f"{num:.2f}"
        return str(int(num)) if num.is_integer() else f"{num:.2f}"
    except ValueError:
        return (value or "").strip()


def normalize_phone_in(value: str) -> tuple[str, bool]:
    """
    Standardize Indian phone numbers to +91XXXXXXXXXX.
    Returns (formatted_value, is_valid).
    """
    digits = re.sub(r"\D", "", value or "")
    if len(digits) == 12 and digits.startswith("91"):
        digits = digits[2:]
    elif len(digits) == 11 and digits.startswith("0"):
        digits = digits[1:]

    if len(digits) == 10 and digits[0] in "6789":
        return f"+91{digits}", True
    return (value or "").strip(), False


def normalize_date(value: str, target_format: str = "%d/%m/%Y") -> tuple[str, bool]:
    """Try common input date formats and convert to target_format."""
    raw = (value or "").strip()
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
    delimiter: str = ",",
) -> dict:
    """
    Transform raw CSV text across any number of columns using column_rules.
    Returns cleaned rows, warnings, and summary metrics.
    """
    delim = delimiter if delimiter in (",", ";", "\t") else ","
    reader = csv.DictReader(io.StringIO(csv_text), delimiter=delim)
    cleaned_rows = []
    warnings = []
    total_input_rows = 0

    for row_idx, row in enumerate(reader, start=2):
        # Skip completely empty lines
        if not row or not any((v or "").strip() for v in row.values()):
            continue

        total_input_rows += 1
        new_row = {}

        for src_col, cfg in column_rules.items():
            target_col = ((cfg or {}).get("target") or "").strip()
            if not target_col:
                continue

            raw_val = row.get(src_col, "") or ""
            rule = (cfg or {}).get("rule", "text")

            if rule == "date":
                val, ok = normalize_date(raw_val, target_date_format)
                if raw_val.strip() and not ok:
                    warnings.append(f"Row {row_idx} ({src_col}): invalid date '{raw_val}'")
            elif rule == "phone_in":
                val, ok = normalize_phone_in(raw_val)
                if raw_val.strip() and not ok:
                    warnings.append(f"Row {row_idx} ({src_col}): invalid Indian phone '{raw_val}'")
            elif rule == "currency":
                val = normalize_number(raw_val, keep_decimals=True)
            elif rule == "number":
                val = normalize_number(raw_val, keep_decimals=False)
            elif rule == "uppercase":
                val = normalize_text(raw_val, mode="upper")
            elif rule == "title_case":
                val = normalize_text(raw_val, mode="title")
            else:
                val = normalize_text(raw_val, mode="clean")

            new_row[target_col] = val

        if new_row:
            cleaned_rows.append(new_row)

    mapped_count = sum(
        1 for cfg in column_rules.values() if ((cfg or {}).get("target") or "").strip()
    )

    return {
        "rows": cleaned_rows,
        "warnings": warnings,
        "stats": {
            "input_rows": total_input_rows,
            "output_rows": len(cleaned_rows),
            "mapped_columns": mapped_count,
            "warning_count": len(warnings),
        },
    }