"""Campaign lifecycle helpers: file ingestion and dispatch simulation."""

from __future__ import annotations

import csv
import io
import random
import uuid
from datetime import datetime
from pathlib import Path

from fastapi import HTTPException, UploadFile
from sqlalchemy.orm import Session

from app import models
from app.config import settings

CHUNK_SIZE = 1024 * 1024

_PHONE_HEADERS = {"phone", "number", "msisdn", "phone_number", "phone number", "mobile"}


def _extension(filename: str) -> str:
    return Path(filename).suffix.lower()


async def save_upload(upload: UploadFile, subdir: str, allowed: tuple[str, ...]) -> tuple[str, int]:
    """Persist an upload to disk and return ``(relative_path, size_bytes)``."""
    if not upload or not upload.filename:
        raise HTTPException(status_code=400, detail="No file provided")

    ext = _extension(upload.filename)
    if ext not in allowed:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported file type '{ext}'. Allowed: {', '.join(allowed)}",
        )

    target_dir = Path(settings.upload_dir) / subdir
    target_dir.mkdir(parents=True, exist_ok=True)
    stored_name = f"{uuid.uuid4().hex}{ext}"
    target_path = target_dir / stored_name

    size = 0
    with target_path.open("wb") as buffer:
        while chunk := await upload.read(CHUNK_SIZE):
            size += len(chunk)
            buffer.write(chunk)

    await upload.close()
    return str(target_path), size


def parse_audience(path: str) -> list[str]:
    """Extract phone numbers from a CSV or XLSX audience file."""
    ext = _extension(path)
    numbers: list[str] = []

    if ext == ".csv":
        with open(path, newline="", encoding="utf-8-sig") as handle:
            for row in csv.reader(handle):
                if not row:
                    continue
                value = row[0].strip()
                if not value or value.lower() in _PHONE_HEADERS:
                    continue
                numbers.append(value)
    elif ext == ".xlsx":
        try:
            import pandas as pd
        except ImportError as exc:  # pragma: no cover
            raise HTTPException(status_code=500, detail="pandas is required for XLSX parsing") from exc

        frame = pd.read_excel(path, header=0)
        if frame.empty:
            return []
        column = frame.columns[0]
        # Drop a header row that looks like a label rather than a number.
        for value in frame[column].tolist():
            text = str(value).strip()
            if not text or text.lower() in {"phone", "number", "msisdn", "phone_number"}:
                continue
            numbers.append(text)
    else:  # pragma: no cover
        raise HTTPException(status_code=400, detail="Unsupported audience file")

    if len(numbers) > settings.max_audience_rows:
        raise HTTPException(
            status_code=400,
            detail=f"Audience exceeds maximum of {settings.max_audience_rows:,} rows",
        )
    return numbers


def build_phone_list(raw: bytes, filename: str) -> list[str]:
    """Parse an in-memory audience upload (used for the sample generator)."""
    if _extension(filename) == ".csv":
        text = raw.decode("utf-8-sig", errors="ignore")
        return [row[0].strip() for row in csv.reader(io.StringIO(text)) if row and row[0].strip()]

    try:
        import pandas as pd
    except ImportError as exc:  # pragma: no cover
        raise HTTPException(status_code=500, detail="pandas is required") from exc

    frame = pd.read_excel(io.BytesIO(raw), header=0)
    column = frame.columns[0]
    return [str(v).strip() for v in frame[column].tolist() if str(v).strip()]


def dispatch_campaign(db: Session, campaign: models.Campaign, numbers: list[str]) -> int:
    """Simulate outbound dispatch, persisting a record per recipient."""
    rng = random.Random(campaign.id * 7919)
    now = datetime.utcnow()
    today = now.date()

    if campaign.interface_type == "SMS":
        weight = [("Delivered", 0.52), ("Failed", 0.30), ("Unavailable", 0.18)]
    else:
        weight = [
            ("Answered", 0.17),
            ("No Answer", 0.16),
            ("Busy", 0.22),
            ("Congestion", 0.12),
            ("Unavailable", 0.16),
            ("Failed", 0.17),
        ]

    statuses, probabilities = zip(*weight)
    created = 0
    for number in numbers:
        status = rng.choices(statuses, weights=probabilities, k=1)[0]
        duration = round(rng.uniform(20, 120), 1) if status == "Answered" else 0.0
        db.add(
            models.CampaignRecord(
                campaign_id=campaign.id,
                phone_number=number,
                status=status,
                duration=duration,
                programme_unit=_programme_for_sender(campaign.sender_id),
                location_name=(campaign.location or "Mogadishu").split(",")[0].strip(),
                location_lat_long="2.0469,45.3182",
                interface_type=campaign.interface_type,
                sender_id=campaign.sender_id,
                record_date=today,
                created_at=now,
            )
        )
        created += 1

    campaign.status = "Running"
    db.add(
        models.ActivityLog(
            actor="AM",
            action="Launched campaign",
            target=campaign.name,
            category="campaign",
            level="success",
        )
    )
    db.commit()
    return created


def _programme_for_sender(sender_id: str) -> str:
    mapping = {
        "WFP-OPS": "Relief",
        "WFP-SOM": "Food",
        "WFP-CASH": "Baxnano",
        "WFP-NUTR": "VAM",
    }
    return mapping.get(sender_id, "Relief")
