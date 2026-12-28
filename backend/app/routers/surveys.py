import csv
import io

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.orm import Session

from app import models
from app.database import get_db
from app.schemas import SurveyCampaignOut, SurveySummary

router = APIRouter(prefix="/api/surveys", tags=["surveys"])


@router.get("", response_model=list[SurveyCampaignOut])
def list_surveys(
    theme: str | None = None,
    status: str | None = None,
    db: Session = Depends(get_db),
):
    query = select(models.SurveyCampaign)
    if theme:
        query = query.where(models.SurveyCampaign.theme == theme)
    if status:
        query = query.where(models.SurveyCampaign.status == status)
    return db.execute(query.order_by(models.SurveyCampaign.id)).scalars().all()


@router.get("/summary", response_model=SurveySummary)
def survey_summary(db: Session = Depends(get_db)):
    rows = db.execute(select(models.SurveyCampaign)).scalars().all()
    return SurveySummary(
        total_surveys=len(rows),
        completed=sum(1 for r in rows if r.status == "Completed"),
        running=sum(1 for r in rows if r.status == "Running"),
        total_reached=sum(r.reached for r in rows),
    )


@router.get("/export")
def export_surveys(db: Session = Depends(get_db)):
    rows = db.execute(select(models.SurveyCampaign).order_by(models.SurveyCampaign.id)).scalars().all()
    buffer = io.StringIO()
    writer = csv.writer(buffer)
    writer.writerow(
        [
            "campaign",
            "theme",
            "channel",
            "reached",
            "answered",
            "yes",
            "no",
            "no_answer",
            "busy",
            "declined",
            "failed",
            "status",
        ]
    )
    for r in rows:
        writer.writerow(
            [
                r.name,
                r.theme,
                r.channel,
                r.reached,
                r.answered,
                r.yes_count,
                r.no_count,
                r.no_answer,
                r.busy,
                r.declined,
                r.failed,
                r.status,
            ]
        )
    buffer.seek(0)
    return StreamingResponse(
        iter([buffer.getvalue()]),
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=ucp_survey_reports.csv"},
    )


@router.get("/{survey_id}", response_model=SurveyCampaignOut)
def get_survey(survey_id: int, db: Session = Depends(get_db)):
    survey = db.get(models.SurveyCampaign, survey_id)
    if not survey:
        raise HTTPException(status_code=404, detail="Survey not found")
    return survey
