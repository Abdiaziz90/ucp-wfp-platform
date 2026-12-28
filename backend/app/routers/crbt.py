from datetime import date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import CrbtCampaignCreate, CrbtCampaignOut, CrbtStatusUpdate, CrbtSummary

router = APIRouter(prefix="/api/crbt", tags=["crbt"])


def _next_code(db: Session) -> str:
    max_id = db.execute(select(func.max(models.CrbtCampaign.id))).scalar() or 0
    return f"CRBT-{max_id + 1:03d}"


def _to_out(c: models.CrbtCampaign) -> CrbtCampaignOut:
    return CrbtCampaignOut(
        id=c.id,
        code=c.code,
        name=c.name,
        category=c.category,
        tone_file=c.tone_file,
        telco=c.telco,
        audience=c.audience,
        active_users=c.active_users,
        failed=c.failed,
        success_rate=c.success_rate,
        start_at=c.start_at,
        end_at=c.end_at,
        activated=c.activated,
        status=c.status,
        created_at=c.created_at,
    )


@router.get("/summary", response_model=CrbtSummary)
def crbt_summary(db: Session = Depends(get_db)):
    rows = db.execute(select(models.CrbtCampaign)).scalars().all()
    return CrbtSummary(
        campaigns=len(rows),
        active=sum(1 for r in rows if r.status == "Active"),
        subscribers=sum(r.active_users for r in rows),
        failed=sum(r.failed for r in rows),
    )


@router.get("", response_model=list[CrbtCampaignOut])
def list_crbt(db: Session = Depends(get_db)):
    rows = db.execute(
        select(models.CrbtCampaign).order_by(models.CrbtCampaign.id.desc())
    ).scalars().all()
    return [_to_out(r) for r in rows]


@router.post("", response_model=CrbtCampaignOut)
def create_crbt(payload: CrbtCampaignCreate, db: Session = Depends(get_db)):
    row = models.CrbtCampaign(
        code=_next_code(db),
        name=payload.name.strip(),
        category=payload.category.strip() or "General",
        tone_file=payload.tone_file,
        telco=payload.telco,
        audience=0,
        active_users=0,
        failed=0,
        start_at=payload.start_at,
        end_at=payload.end_at,
        activated=date.today(),
        status="Active",
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.patch("/{crbt_id}/status", response_model=CrbtCampaignOut)
def toggle_crbt_status(crbt_id: int, payload: CrbtStatusUpdate, db: Session = Depends(get_db)):
    row = db.get(models.CrbtCampaign, crbt_id)
    if not row:
        raise HTTPException(status_code=404, detail="CRBT campaign not found")
    if payload.status in {"Active", "Paused"}:
        row.status = payload.status
    else:
        row.status = "Paused" if row.status == "Active" else "Active"
    db.commit()
    db.refresh(row)
    return _to_out(row)


@router.delete("/{crbt_id}")
def delete_crbt(crbt_id: int, db: Session = Depends(get_db)):
    row = db.get(models.CrbtCampaign, crbt_id)
    if not row:
        raise HTTPException(status_code=404, detail="CRBT campaign not found")
    db.delete(row)
    db.commit()
    return {"status": "deleted", "id": crbt_id}
