from datetime import datetime

from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import StreamingResponse
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.config import settings
from app.database import get_db
from app.schemas import CampaignCreate, CampaignOut, CampaignUpdate, MessageResponse
from app.services import campaign_service

router = APIRouter(prefix="/api/campaigns", tags=["campaigns"])

DEPARTMENTS = [
    "Programme",
    "Cash & Voucher",
    "Nutrition",
    "VAM",
    "Logistics",
    "Communications",
]
CHARGING_UNITS = [
    "WFP Core",
    "Programme Allocation",
    "Emergency Fund",
    "Donor Restricted",
]
LANGUAGES = ["English", "Somali", "Arabic", "Maay Maay"]
CAMPAIGN_SENDERS = ["WFP-OPS", "WFP-SOM", "WFP-CASH", "WFP-NUTR"]


@router.get("/options")
def get_form_options():
    """Static option sets used by the Create Campaign form."""
    return {
        "departments": DEPARTMENTS,
        "charging_units": CHARGING_UNITS,
        "languages": LANGUAGES,
        "sender_ids": CAMPAIGN_SENDERS,
        "interfaces": ["OBD", "SMS"],
        "retry_default": 3,
    }


@router.get("/sample-audience")
def download_sample_audience():
    """Stream a small CSV template for the audience upload."""
    content = "phone_number,first_name,location\n+252612345678,Amina,Mogadishu\n+252698765432,Yusuf,Hargeysa\n"
    return StreamingResponse(
        iter([content]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=ucp_audience_sample.csv"},
    )


@router.get("", response_model=list[CampaignOut])
def list_campaigns(
    status: str | None = None,
    interface: str | None = None,
    limit: int = Query(100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    filters = []
    if status:
        filters.append(models.Campaign.status == status)
    if interface and interface.upper() in {"OBD", "SMS"}:
        filters.append(models.Campaign.interface_type == interface.upper())
    return (
        db.execute(
            select(models.Campaign)
            .where(*filters)
            .order_by(models.Campaign.created_at.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )


@router.get("/{campaign_id}", response_model=CampaignOut)
def get_campaign(campaign_id: int, db: Session = Depends(get_db)):
    campaign = db.get(models.Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    return campaign


@router.get("/{campaign_id}/stats")
def campaign_stats(campaign_id: int, db: Session = Depends(get_db)):
    campaign = db.get(models.Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    rows = db.execute(
        select(models.CampaignRecord.status, func.count())
        .where(models.CampaignRecord.campaign_id == campaign_id)
        .group_by(models.CampaignRecord.status)
    ).all()
    return {"campaign_id": campaign_id, "statuses": {s: c for s, c in rows}}


@router.post("", response_model=CampaignOut, status_code=201)
def create_campaign(payload: CampaignCreate, db: Session = Depends(get_db)):
    campaign = models.Campaign(**payload.model_dump())
    db.add(campaign)
    db.commit()
    db.refresh(campaign)
    db.add(
        models.ActivityLog(
            actor="AM",
            action="Created campaign",
            target=campaign.name,
            category="campaign",
            level="info",
        )
    )
    db.commit()
    return campaign


@router.put("/{campaign_id}", response_model=CampaignOut)
def update_campaign(campaign_id: int, payload: CampaignUpdate, db: Session = Depends(get_db)):
    campaign = db.get(models.Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(campaign, field, value)
    db.commit()
    db.refresh(campaign)
    return campaign


@router.delete("/{campaign_id}", response_model=MessageResponse)
def delete_campaign(campaign_id: int, db: Session = Depends(get_db)):
    campaign = db.get(models.Campaign, campaign_id)
    if not campaign:
        raise HTTPException(status_code=404, detail="Campaign not found")
    db.delete(campaign)
    db.commit()
    return MessageResponse(detail=f"Campaign {campaign_id} deleted")


@router.post("/launch", response_model=CampaignOut, status_code=201)
async def launch_campaign(
    name: str = Form(...),
    department: str = Form(...),
    interface_type: str = Form(...),
    sender_id: str = Form(...),
    primary_charging_unit: str | None = Form(None),
    secondary_charging_unit: str | None = Form(None),
    location: str | None = Form(None),
    message_text: str | None = Form(None),
    schedule_type: str = Form("now"),
    scheduled_time: str | None = Form(None),
    retry_count: int = Form(3),
    language: str = Form("English"),
    save_as_draft: bool = Form(False),
    audience_file: UploadFile | None = File(None),
    voice_file: UploadFile | None = File(None),
    db: Session = Depends(get_db),
):
    """Create and dispatch (or schedule) a campaign with its audience/media."""
    interface_type = interface_type.upper()
    if interface_type not in {"OBD", "SMS"}:
        raise HTTPException(status_code=400, detail="Campaign interface must be OBD or SMS")
    if interface_type == "SMS" and not message_text:
        raise HTTPException(status_code=400, detail="SMS campaigns require message text")

    audio_path: str | None = None
    if interface_type == "OBD" and voice_file and voice_file.filename:
        audio_path, _ = await campaign_service.save_upload(
            voice_file, "voice", settings.allowed_audio_extensions
        )

    audience_path: str | None = None
    audience_numbers: list[str] = []
    if audience_file and audience_file.filename:
        audience_path, _ = await campaign_service.save_upload(
            audience_file, "audience", settings.allowed_audience_extensions
        )
        audience_numbers = campaign_service.parse_audience(audience_path)

    parsed_schedule: datetime | None = None
    if schedule_type == "later":
        if not scheduled_time:
            raise HTTPException(status_code=400, detail="Scheduled campaigns require a date/time")
        try:
            parsed_schedule = datetime.fromisoformat(scheduled_time)
        except ValueError as exc:
            raise HTTPException(status_code=400, detail="Invalid scheduled_time format") from exc

    status = "Draft" if save_as_draft else ("Pending" if schedule_type == "later" else "Running")

    campaign = models.Campaign(
        name=name,
        department=department,
        interface_type=interface_type,
        sender_id=sender_id,
        primary_charging_unit=primary_charging_unit,
        secondary_charging_unit=secondary_charging_unit,
        location=location,
        message_text=message_text,
        schedule_type=schedule_type,
        scheduled_time=parsed_schedule,
        retry_count=retry_count,
        language=language,
        status=status,
        audio_file_path=audio_path,
        audience_file_path=audience_path,
        audience_size=len(audience_numbers),
    )
    db.add(campaign)
    db.commit()
    db.refresh(campaign)

    if not save_as_draft and schedule_type == "now" and audience_numbers:
        campaign_service.dispatch_campaign(db, campaign, audience_numbers)
        db.refresh(campaign)
    elif save_as_draft:
        db.add(
            models.ActivityLog(
                actor="AM",
                action="Saved campaign as draft",
                target=campaign.name,
                category="campaign",
                level="info",
            )
        )
        db.commit()

    return campaign
