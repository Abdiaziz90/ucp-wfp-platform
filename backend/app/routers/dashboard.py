from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app.schemas import DashboardResponse
from app.services import analytics_service

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])
v1_router = APIRouter(prefix="/api/v1/dashboard", tags=["dashboard-v1"])


@router.get("", response_model=DashboardResponse)
def get_dashboard(
    interface: str | None = Query(None, description="Filter by OBD or SMS"),
    db: Session = Depends(get_db),
):
    """Legacy dashboard payload used by the module pages."""
    return analytics_service.build_dashboard(db, interface=interface)


@v1_router.get("/analytics")
def get_dashboard_analytics_v1(
    interface: str | None = Query(None, description="Filter by OBD or SMS"),
    db: Session = Depends(get_db),
):
    """Canonical Phase 1 analytics payload.

    Returns ``summary_cards``, ``interface_overview``, ``daily_volume_trend``,
    ``status_mix``,
    ``sender_performance``, ``programme_usage`` and ``location_map``.
    """
    return analytics_service.build_analytics_v1(db, interface=interface)


@router.post("/refresh-summary")
def refresh_summary(db: Session = Depends(get_db)):
    """Recompute the persisted daily analytics cache."""
    days = analytics_service.rebuild_daily_summary(db)
    return {"status": "success", "days": days}
