import csv
import io

from fastapi import APIRouter, Depends, Query
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db

router = APIRouter(prefix="/api/reports", tags=["reports"])


@router.get("/summary")
def report_summary(
    interface: str | None = None,
    programme: str | None = None,
    db: Session = Depends(get_db),
):
    """Grouped aggregation used by the Reports page tables."""
    filters = []
    if interface and interface.upper() in {"OBD", "SMS"}:
        filters.append(models.CampaignRecord.interface_type == interface.upper())
    if programme:
        filters.append(models.CampaignRecord.programme_unit == programme)

    by_programme = db.execute(
        select(
            models.CampaignRecord.programme_unit,
            func.count(),
            func.sum(
                (models.CampaignRecord.status == "Answered").cast(models.Integer)
            ),
            func.avg(models.CampaignRecord.duration),
        )
        .where(*filters)
        .group_by(models.CampaignRecord.programme_unit)
    ).all()

    by_sender = db.execute(
        select(models.CampaignRecord.sender_id, func.count())
        .where(*filters)
        .group_by(models.CampaignRecord.sender_id)
    ).all()

    by_status = db.execute(
        select(models.CampaignRecord.status, func.count())
        .where(*filters)
        .group_by(models.CampaignRecord.status)
    ).all()

    return {
        "programme": [
            {
                "programme": row[0],
                "total": row[1],
                "answered": int(row[2] or 0),
                "avg_duration": round(float(row[3] or 0), 1),
            }
            for row in by_programme
        ],
        "sender": [{"sender_id": row[0], "total": row[1]} for row in by_sender],
        "status": [{"status": row[0], "count": row[1]} for row in by_status],
    }


@router.get("/export")
def export_records(
    interface: str | None = None,
    programme: str | None = None,
    db: Session = Depends(get_db),
):
    """Export filtered campaign records as a CSV download."""
    filters = []
    if interface and interface.upper() in {"OBD", "SMS"}:
        filters.append(models.CampaignRecord.interface_type == interface.upper())
    if programme:
        filters.append(models.CampaignRecord.programme_unit == programme)

    records = (
        db.execute(
            select(models.CampaignRecord)
            .where(*filters)
            .order_by(models.CampaignRecord.record_date)
        )
        .scalars()
        .all()
    )

    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "id",
            "campaign_id",
            "phone_number",
            "status",
            "duration",
            "programme_unit",
            "location",
            "interface",
            "sender_id",
            "record_date",
        ]
    )
    for record in records:
        writer.writerow(
            [
                record.id,
                record.campaign_id,
                record.phone_number,
                record.status,
                record.duration,
                record.programme_unit,
                record.location_name,
                record.interface_type,
                record.sender_id,
                record.record_date,
            ]
        )
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=ucp_records_export.csv"},
    )
