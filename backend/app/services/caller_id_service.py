"""Corporate Verified Caller ID service configuration, validation and Excel helpers."""

from __future__ import annotations

import io
import itertools
import re
from datetime import date, timedelta
from pathlib import Path
from typing import Any

from fastapi import HTTPException, UploadFile
from openpyxl import Workbook, load_workbook
from sqlalchemy.orm import Session

from app import models

CONFIG_KEY = "service"

DEFAULT_CONFIG: dict[str, Any] = {
    "chargingMethods": [
        {"value": "WAAFI", "label": "WAAFI"},
    ],
    "offers": [
        {
            "code": "USD_1_MONTH",
            "label": "1 USD per Month",
            "price": 1,
            "currency": "USD",
            "billingCycleDays": 30,
            "autoRenewable": True,
        },
        {
            "code": "USD_3_3MONTHS",
            "label": "3 USD per 3 Months",
            "price": 3,
            "currency": "USD",
            "billingCycleDays": 90,
            "autoRenewable": True,
        },
        {
            "code": "USD_10_YEAR",
            "label": "10 USD per Year",
            "price": 10,
            "currency": "USD",
            "billingCycleDays": 365,
            "autoRenewable": True,
        },
    ],
    "chargingOptions": [
        {
            "value": "CHARGE_ADMIN_ONCE",
            "label": "Charge Admin Number (One-Time)",
            "description": "Charge the admin number once for the selected subscription period.",
            "autoRenew": False,
            "renewable": False,
        },
        {
            "value": "CHARGE_ADMIN_AUTO_RENEW",
            "label": "Charge Admin Number & Auto-Renew",
            "description": "Charge the admin number and automatically renew according to the selected offer.",
            "autoRenew": True,
            "renewable": True,
        },
        {
            "value": "CHARGE_ADMIN_MANUAL_RENEW",
            "label": "Charge Admin Number & Manual Renewal",
            "description": "Charge the admin number now; renew manually at the end of each subscription period.",
            "autoRenew": False,
            "renewable": True,
        },
    ],
    "placeholders": ["<company>", "<name>", "<calleridname>"],
    "templateColumns": ["phone_number", "name", "calleridname"],
    "maxUploadRows": 5000,
    "maxUploadBytes": 5 * 1024 * 1024,
    "allowedExtensions": [".xlsx"],
    "companyNameMaxLength": 120,
    "statusMessageMaxLength": 500,
    "defaults": {
        "chargingMethod": "WAAFI",
        "offerCode": "USD_1_MONTH",
        "chargingOption": "CHARGE_ADMIN_AUTO_RENEW",
        "notificationStartTime": "08:00",
        "notificationEndTime": "18:00",
    },
}

_PHONE_HEADERS = {"phone", "phone_number", "phone number", "number", "msisdn", "mobile"}
_NAME_HEADERS = {"name", "recipient_name", "first_name", "beneficiary"}
_CALLERID_HEADERS = {"calleridname", "caller_id_name", "caller id name"}
_TIME_RE = re.compile(r"^([01]\d|2[0-3]):[0-5]\d$")
_PLACEHOLDER_RE = re.compile(r"<[^<>]*>")


def ensure_caller_id_config(db: Session) -> dict[str, Any]:
    """Seed the backend service configuration once and return it."""
    row = db.get(models.CallerIdServiceConfig, CONFIG_KEY)
    if row is None:
        row = models.CallerIdServiceConfig(key=CONFIG_KEY, value=DEFAULT_CONFIG)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row.value


def get_caller_id_config(db: Session) -> dict[str, Any]:
    return ensure_caller_id_config(db)


def normalize_phone(value: Any) -> str:
    """Normalise a phone number to E.164 and raise ValueError when invalid."""
    if value is None:
        raise ValueError("phone number is empty")
    text = str(value).strip()
    if text.endswith(".0") and text[:-2].isdigit():
        text = text[:-2]
    cleaned = re.sub(r"[\s\-\(\)]", "", text)
    if not cleaned:
        raise ValueError("phone number is empty")

    if cleaned.startswith("+"):
        digits = cleaned[1:]
    elif cleaned.startswith("00"):
        digits = cleaned[2:]
    elif cleaned.startswith("0"):
        digits = "252" + cleaned[1:]
    elif cleaned.startswith("252"):
        digits = cleaned
    elif cleaned.startswith("61") and len(cleaned) == 9:
        digits = "252" + cleaned
    else:
        digits = cleaned

    if not re.fullmatch(r"\d{9,15}", digits):
        raise ValueError(f"invalid phone number '{text}'")
    return "+" + digits


_DATETIME_LOCAL_RE = re.compile(r"^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$")

def validate_time(value: str, field: str) -> str:
    text = (value or "").strip().replace(" ", "T")
    if _TIME_RE.fullmatch(text):
        return text
    if _DATETIME_LOCAL_RE.fullmatch(text):
        return text
    raise HTTPException(status_code=400, detail=f"{field} must be a valid date and time")

def _time_sort_key(value: str) -> str:
    """Normalize HH:MM / datetime-local to a comparable string."""
    v = (value or "").strip().replace(" ", "T")
    # datetime-local is already lexicographically sortable; HH:MM is too
    return v


def validate_status_message(message: str, config: dict[str, Any]) -> str:
    text = (message or "").strip()
    max_len = int(config.get("statusMessageMaxLength", 500))
    if not text:
        raise HTTPException(status_code=400, detail="Status Message is required")
    if len(text) > max_len:
        raise HTTPException(
            status_code=400, detail=f"Status Message must not exceed {max_len} characters"
        )
    allowed = set(config.get("placeholders", []))
    unknown = sorted({token for token in _PLACEHOLDER_RE.findall(text) if token not in allowed})
    if unknown:
        raise HTTPException(
            status_code=400,
            detail="Unsupported placeholder(s): " + ", ".join(unknown) + ". Allowed: " + ", ".join(sorted(allowed)),
        )
    return text


def render_status_message(
    template: str, *, company: str, name: str = "", calleridname: str = ""
) -> str:
    """Substitute supported placeholders into a status message."""
    return (
        template.replace("<company>", company or "")
        .replace("<name>", name or "Beneficiary")
        .replace("<calleridname>", calleridname or company or "")
    )


def choice_by_value(items: list[dict[str, Any]], value: str, field: str, key: str = "value") -> dict[str, Any]:
    for item in items:
        if item.get(key) == value:
            return item
    raise HTTPException(status_code=400, detail=f"Unsupported {field}: '{value}'")


def calculate_charging(
    offer: dict[str, Any], option: dict[str, Any], start: date | None = None
) -> dict[str, Any]:
    """Derive the charge and renewal schedule from the selected offer and option."""
    cycle_days = int(offer.get("billingCycleDays", 30))
    renewable = bool(option.get("renewable", False)) and bool(offer.get("autoRenewable", True))
    next_renewal = (start or date.today()) + timedelta(days=cycle_days) if renewable else None
    return {
        "charge_amount": offer.get("price"),
        "charge_currency": offer.get("currency"),
        "renewal_cycle_days": cycle_days if renewable else None,
        "auto_renew": bool(option.get("autoRenew", False)) and renewable,
        "next_renewal_at": next_renewal,
    }


def _cell_text(value: Any) -> str:
    if value is None:
        return ""
    return str(value).strip()


def parse_numbers_workbook(raw: bytes, filename: str, config: dict[str, Any]) -> list[dict[str, str]]:
    """Validate and parse an .xlsx upload of corporate caller ID numbers."""
    ext = Path(filename or "").suffix.lower()
    allowed = config.get("allowedExtensions", [".xlsx"])
    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext or '(none)'}'. Upload an Excel (.xlsx) file.",
        )
    max_bytes = int(config.get("maxUploadBytes", 5 * 1024 * 1024))
    if len(raw) > max_bytes:
        raise HTTPException(
            status_code=400,
            detail=f"File is too large. Maximum allowed size is {max_bytes // (1024 * 1024)} MB.",
        )

    try:
        wb = load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Unable to read the Excel file. Ensure it is a valid .xlsx workbook.") from exc

    try:
        ws = wb.active
        if ws is None:
            raise HTTPException(status_code=400, detail="The Excel workbook has no sheets")
        rows = ws.iter_rows(values_only=True)
        try:
            header = tuple(_cell_text(c).lower() for c in next(rows))
        except StopIteration as exc:
            raise HTTPException(status_code=400, detail="The Excel file is empty") from exc

        has_header = any(c in _PHONE_HEADERS or c in _NAME_HEADERS or c in _CALLERID_HEADERS for c in header)
        phone_idx = next((i for i, c in enumerate(header) if c in _PHONE_HEADERS), 0)
        name_idx = next((i for i, c in enumerate(header) if c in _NAME_HEADERS), None)
        callerid_idx = next((i for i, c in enumerate(header) if c in _CALLERID_HEADERS), None)
        row_iter = rows if has_header else itertools.chain([header], rows)

        parsed: list[dict[str, str]] = []
        errors: list[str] = []
        max_rows = int(config.get("maxUploadRows", 5000))
        for row_number, row in enumerate(row_iter, start=2 if has_header else 1):
            values = tuple(row)
            if not any(_cell_text(v) for v in values):
                continue
            if len(parsed) + len(errors) >= max_rows:
                raise HTTPException(
                    status_code=400,
                    detail=f"Excel file exceeds the maximum of {max_rows:,} numbers",
                )
            raw_phone = values[phone_idx] if phone_idx < len(values) else None
            try:
                phone = normalize_phone(raw_phone)
            except ValueError as exc:
                errors.append(f"Row {row_number}: {exc}")
                continue
            parsed.append(
                {
                    "phone_number": phone,
                    "name": _cell_text(values[name_idx]) if name_idx is not None and name_idx < len(values) else "",
                    "calleridname": _cell_text(values[callerid_idx]) if callerid_idx is not None and callerid_idx < len(values) else "",
                }
            )
    finally:
        wb.close()

    if errors:
        preview = "; ".join(errors[:5])
        more = f" (+{len(errors) - 5} more)" if len(errors) > 5 else ""
        raise HTTPException(status_code=400, detail=f"Invalid numbers in Excel file: {preview}{more}")
    if not parsed:
        raise HTTPException(status_code=400, detail="The Excel file contains no valid phone numbers")
    return parsed


async def read_upload(upload: UploadFile | None, config: dict[str, Any]) -> tuple[str, bytes]:
    if upload is None or not upload.filename:
        raise HTTPException(status_code=400, detail="Upload Numbers (.xlsx) is required")
    ext = Path(upload.filename).suffix.lower()
    if ext not in config.get("allowedExtensions", [".xlsx"]):
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext or '(none)'}'. Upload an Excel (.xlsx) file.",
        )
    raw = await upload.read(int(config.get("maxUploadBytes", 5 * 1024 * 1024)) + 1)
    await upload.close()
    if not raw:
        raise HTTPException(status_code=400, detail="The uploaded Excel file is empty")
    return upload.filename, raw


def build_sample_excel(config: dict[str, Any]) -> bytes:
    """Generate the downloadable bulk registration template."""
    wb = Workbook()
    ws = wb.active
    ws.title = "Caller ID Numbers"
    ws.append(list(config.get("templateColumns", ["phone_number", "name", "calleridname"])))
    ws.append(["+2526112345678", "Amina", "WFP Somalia"])
    ws.append(["+2526987654321", "Yusuf", "WFP Cash Desk"])
    buffer = io.BytesIO()
    wb.save(buffer)
    return buffer.getvalue()
