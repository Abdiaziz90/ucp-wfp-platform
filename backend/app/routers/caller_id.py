"""Corporate Verified Caller ID configuration, registration and sample template APIs."""

from __future__ import annotations

from datetime import datetime
from pathlib import Path

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.config import settings
from app.database import get_db
from app.schemas import CorporateCallerIdRegistrationOut, CorporateCallerIdNumberOut
from app.services import caller_id_service as service

router = APIRouter(prefix="/api/caller-id", tags=["caller-id"])


def _to_out(row: models.CorporateCallerIdRegistration) -> CorporateCallerIdRegistrationOut:
    return CorporateCallerIdRegistrationOut(
        id=row.id,
        reference=row.reference,
        charging_method=row.charging_method,
        offer_code=row.offer_code,
        offer_label=row.offer_label,
        notification_start_time=row.notification_start_time,
        notification_end_time=row.notification_end_time,
        charging_option=row.charging_option,
        charging_option_label=row.charging_option_label,
        admin_number=row.admin_number,
        company_name=row.company_name,
        status_message=row.status_message,
        upload_file_name=row.upload_file_name,
        numbers_count=row.numbers_count,
        charge_amount=row.charge_amount,
        charge_currency=row.charge_currency,
        renewal_cycle_days=row.renewal_cycle_days,
        auto_renew=row.auto_renew,
        next_renewal_at=row.next_renewal_at,
        status=row.status,
        created_at=row.created_at,
        numbers=[
            CorporateCallerIdNumberOut(
                id=n.id,
                registration_id=n.registration_id,
                phone_number=n.phone_number,
                name=n.name,
                calleridname=n.calleridname,
            )
            for n in row.numbers
        ],
    )


@router.get("/config")
def get_config(db: Session = Depends(get_db)) -> dict:
    """Backend-owned service configuration consumed by the registration form."""
    return service.get_caller_id_config(db)


@router.get("/sample-excel")
def download_sample_excel(db: Session = Depends(get_db)):
    """Stream the bulk registration Excel template."""
    config = service.get_caller_id_config(db)
    content = service.build_sample_excel(config)
    return StreamingResponse(
        iter([content]),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=corporate_caller_id_sample.xlsx"},
    )


@router.get("/registrations", response_model=list[CorporateCallerIdRegistrationOut])
def list_registrations(db: Session = Depends(get_db)):
    rows = db.execute(
        select(models.CorporateCallerIdRegistration)
        .order_by(models.CorporateCallerIdRegistration.id.desc())
    ).scalars().all()
    return [_to_out(r) for r in rows]


@router.get("/registrations/{registration_id}", response_model=CorporateCallerIdRegistrationOut)
def get_registration(registration_id: int, db: Session = Depends(get_db)):
    row = db.get(models.CorporateCallerIdRegistration, registration_id)
    if not row:
        raise HTTPException(status_code=404, detail="Corporate Caller ID registration not found")
    return _to_out(row)


@router.post("/registrations", response_model=CorporateCallerIdRegistrationOut, status_code=201)
async def create_registration(
    charging_method: str = Form(...),
    offer_code: str = Form(...),
    notification_start_time: str = Form(...),
    notification_end_time: str = Form(...),
    charging_option: str = Form(...),
    admin_number: str = Form(...),
    company_name: str = Form(...),
    status_message: str = Form(...),
    numbers_file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
    config = service.get_caller_id_config(db)

    try:
        normalized_admin = service.normalize_phone(admin_number)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=f"Admin Number: {exc}") from exc

    method = service.choice_by_value(config["chargingMethods"], charging_method, "Charging Method")
    offer = service.choice_by_value(config["offers"], offer_code, "Offer", key="code")
    option = service.choice_by_value(config["chargingOptions"], charging_option, "Charging Option")

    start_time = service.validate_time(notification_start_time, "Notification Start Time")
    end_time = service.validate_time(notification_end_time, "Notification End Time")
    if service._time_sort_key(end_time) <= service._time_sort_key(start_time):
        raise HTTPException(
            status_code=400, detail="Notification End Time must be later than Notification Start Time"
        )

    company = (company_name or "").strip()
    max_company = int(config.get("companyNameMaxLength", 120))
    if not company:
        raise HTTPException(status_code=400, detail="Company Name is required")
    if len(company) > max_company:
        raise HTTPException(
            status_code=400, detail=f"Company Name must not exceed {max_company} characters"
        )

    message = service.validate_status_message(status_message, config)

    filename, raw = await service.read_upload(numbers_file, config)
    numbers = service.parse_numbers_workbook(raw, filename, config)
    charging = service.calculate_charging(offer, option)

    max_id = db.execute(
        select(func.max(models.CorporateCallerIdRegistration.id))
    ).scalar() or 0
    reference = f"CID-{max_id + 1:04d}"

    upload_dir = Path(settings.upload_dir) / "caller-id"
    upload_dir.mkdir(parents=True, exist_ok=True)
    stored_path = upload_dir / f"{reference}_{Path(filename).name}"
    stored_path.write_bytes(raw)

    registration = models.CorporateCallerIdRegistration(
        reference=reference,
        charging_method=method["value"],
        offer_code=offer["code"],
        offer_label=offer["label"],
        notification_start_time=start_time,
        notification_end_time=end_time,
        charging_option=option["value"],
        charging_option_label=option["label"],
        admin_number=normalized_admin,
        company_name=company,
        status_message=message,
        upload_file_name=filename,
        upload_file_path=str(stored_path),
        numbers_count=len(numbers),
        charge_amount=charging["charge_amount"],
        charge_currency=charging["charge_currency"],
        renewal_cycle_days=charging["renewal_cycle_days"],
        auto_renew=charging["auto_renew"],
        next_renewal_at=charging["next_renewal_at"],
        status="Pending",
        created_at=datetime.utcnow(),
        numbers=[models.CorporateCallerIdNumber(**n) for n in numbers],
    )
    db.add(registration)
    db.add(
        models.ActivityLog(
            actor="AM",
            action="Registered corporate Caller ID",
            target=f"{reference} ({company})",
            category="caller-id",
            level="info",
        )
    )
    db.commit()
    db.refresh(registration)
    return _to_out(registration)


@router.patch("/registrations/{registration_id}/status", response_model=CorporateCallerIdRegistrationOut)
def update_registration_status(
    registration_id: int, status: str = Form(...), db: Session = Depends(get_db)
):
    row = db.get(models.CorporateCallerIdRegistration, registration_id)
    if not row:
        raise HTTPException(status_code=404, detail="Corporate Caller ID registration not found")
    if status not in {"Active", "Pending", "Suspended"}:
        raise HTTPException(status_code=400, detail="Status must be Active, Pending or Suspended")
    row.status = status
    db.commit()
    db.refresh(row)
    return _to_out(row)
