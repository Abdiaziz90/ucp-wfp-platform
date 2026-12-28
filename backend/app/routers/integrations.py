from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import (
    ActivityLogOut,
    IntegrationOut,
    MessageResponse,
    NotificationOut,
    SenderOut,
)

router = APIRouter(prefix="/api", tags=["platform"])


@router.get("/integrations", response_model=list[IntegrationOut])
def list_integrations(db: Session = Depends(get_db)):
    return db.execute(select(models.Integration).order_by(models.Integration.name)).scalars().all()


@router.get("/activity-logs", response_model=list[ActivityLogOut])
def list_activity_logs(
    limit: int = Query(50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    return (
        db.execute(
            select(models.ActivityLog)
            .order_by(models.ActivityLog.created_at.desc())
            .limit(limit)
        )
        .scalars()
        .all()
    )


@router.get("/notifications", response_model=list[NotificationOut])
def list_notifications(db: Session = Depends(get_db)):
    return (
        db.execute(
            select(models.Notification).order_by(models.Notification.created_at.desc())
        )
        .scalars()
        .all()
    )


@router.post("/notifications/{notification_id}/read", response_model=MessageResponse)
def mark_notification_read(notification_id: int, db: Session = Depends(get_db)):
    notification = db.get(models.Notification, notification_id)
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found")
    notification.is_read = True
    db.commit()
    return MessageResponse(detail="Notification marked as read")


@router.get("/senders", response_model=list[SenderOut])
def list_senders(db: Session = Depends(get_db)):
    return db.execute(select(models.SenderID).order_by(models.SenderID.name)).scalars().all()


@router.get("/system/status")
def system_status(db: Session = Depends(get_db)):
    records = db.execute(
        select(func.count()).select_from(models.CampaignRecord)
    ).scalar_one()
    integrations = db.execute(
        select(models.Integration.name, models.Integration.status)
    ).all()
    healthy = all(status == "healthy" for _, status in integrations)
    return {
        "system_operational": healthy,
        "message": "All telecom interfaces healthy" if healthy else "Degraded interface detected",
        "record_count": records,
        "integrations": [{"name": n, "status": s} for n, s in integrations],
    }
