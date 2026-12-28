from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import PaginatedRecords, RecordOut

router = APIRouter(prefix="/api/records", tags=["records"])


@router.get("", response_model=PaginatedRecords)
def list_records(
    page: int = Query(1, ge=1),
    page_size: int = Query(25, ge=1, le=200),
    interface: str | None = None,
    status: str | None = None,
    programme: str | None = None,
    sender_id: str | None = None,
    search: str | None = None,
    date_from: str | None = None,
    date_to: str | None = None,
    db: Session = Depends(get_db),
):
    filters = []
    if interface and interface.upper() in {"OBD", "SMS"}:
        filters.append(models.CampaignRecord.interface_type == interface.upper())
    if status:
        filters.append(models.CampaignRecord.status == status)
    if programme:
        filters.append(models.CampaignRecord.programme_unit == programme)
    if sender_id:
        filters.append(models.CampaignRecord.sender_id == sender_id)
    if search:
        like = f"%{search}%"
        filters.append(models.CampaignRecord.phone_number.ilike(like))
    if date_from:
        filters.append(models.CampaignRecord.record_date >= date_from)
    if date_to:
        filters.append(models.CampaignRecord.record_date <= date_to)

    total = db.execute(
        select(func.count()).select_from(models.CampaignRecord).where(*filters)
    ).scalar_one()

    items = db.execute(
        select(models.CampaignRecord)
        .where(*filters)
        .order_by(models.CampaignRecord.created_at.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    ).scalars().all()

    return PaginatedRecords(total=total, page=page, page_size=page_size, items=items)


@router.get("/{record_id}", response_model=RecordOut)
def get_record(record_id: int, db: Session = Depends(get_db)):
    record = db.get(models.CampaignRecord, record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Record not found")
    return record
