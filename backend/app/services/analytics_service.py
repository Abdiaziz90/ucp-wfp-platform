"""Aggregation logic that powers the dashboard KPIs and charts.

Two payloads are produced from the same source of truth:

* :func:`build_dashboard`     -> legacy shape used by the secondary module pages.
* :func:`build_analytics_v1`  -> canonical ``/api/v1/dashboard/analytics`` shape
  consumed by the Phase 1 dashboard page.
"""

from __future__ import annotations

from datetime import datetime
from decimal import ROUND_HALF_UP, Decimal

from sqlalchemy import case, func, select
from sqlalchemy.orm import Session

from app import models
from app.models import CampaignRecord

# Status palette — matches the reference "Status Mix" donut exactly.
STATUS_COLORS: dict[str, str] = {
    "Busy": "#8755e6",         # violet
    "Delivered": "#04ab62",    # success
    "Failed": "#ea2126",       # destructive
    "Answered": "#0065cf",     # brand
    "Congestion": "#f4428d",   # pink
    "Unavailable": "#0092d2",  # info
    "No Answer": "#eb9500",    # warning
}

STATUS_ORDER = ["Busy", "Delivered", "Failed", "Answered", "Congestion", "Unavailable", "No Answer"]

# Gauge order (Programme Usage card) and trend order (Programme Performance card).
PROGRAMME_USAGE_ORDER = ["Relief", "Baxnano", "VAM", "Food"]
PROGRAMME_TREND_ORDER = ["Baxnano", "Relief", "Food", "VAM"]
SENDER_ORDER = ["WFP-OPS", "WFP-SOM", "WFP-CASH", "WFP-NUTR"]

# WFP Somalia operational footprint (lat, lng) + marker anchor.
SOMALIA_CENTER = [5.1521, 46.1996]
SOMALIA_LOCATIONS: dict[str, tuple[float, float]] = {
    "Mogadishu": (2.0469, 45.3182),
    "Hargeysa": (9.5600, 44.0650),
    "Puntland": (8.4084, 48.4845),
    "Jubaland": (-0.3595, 42.5412),
    "Baidoa": (3.1138, 43.6498),
    "Kismayo": (-0.3582, 42.5454),
    "Beledweyne": (4.7358, 45.2036),
    "Garowe": (8.4054, 48.4845),
}


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #
def _round_half_up(value: float, places: str = "0.1") -> float:
    return float(Decimal(str(value)).quantize(Decimal(places), rounding=ROUND_HALF_UP))


def _rate(numerator: int, denominator: int, places: str = "0.1") -> float:
    if not denominator:
        return 0.0
    return _round_half_up((numerator / denominator) * 100, places)


def _threshold(percentage: float) -> str:
    if percentage < 25:
        return "Far behind"
    if percentage < 50:
        return "Getting there"
    if percentage < 75:
        return "On track"
    return "Ahead"


def _status_counts(db: Session, interface: str | None = None) -> dict[str, int]:
    stmt = select(CampaignRecord.status, func.count()).group_by(CampaignRecord.status)
    if interface and interface.upper() in {"OBD", "SMS"}:
        stmt = stmt.where(CampaignRecord.interface_type == interface.upper())
    return {status: count for status, count in db.execute(stmt).all()}


def _interface_total(db: Session, interface: str) -> int:
    return db.execute(
        select(func.count()).select_from(CampaignRecord).where(
            CampaignRecord.interface_type == interface
        )
    ).scalar_one()


# --------------------------------------------------------------------------- #
# Core aggregation
# --------------------------------------------------------------------------- #
def _aggregate(db: Session, interface: str | None = None) -> dict:
    filters = []
    if interface and interface.upper() in {"OBD", "SMS"}:
        filters.append(CampaignRecord.interface_type == interface.upper())

    total = db.execute(
        select(func.count()).select_from(CampaignRecord).where(*filters)
    ).scalar_one()

    obd_total = _interface_total(db, "OBD")
    sms_total = _interface_total(db, "SMS")

    counts = _status_counts(db, interface)
    delivered = counts.get("Delivered", 0)
    answered = counts.get("Answered", 0)
    failed = counts.get("Failed", 0)
    busy = counts.get("Busy", 0)
    no_answer = counts.get("No Answer", 0)
    congestion = counts.get("Congestion", 0)
    unavailable = counts.get("Unavailable", 0)
    others = busy + congestion + unavailable

    avg_duration_raw, duration_calls = db.execute(
        select(func.avg(CampaignRecord.duration), func.count()).where(
            CampaignRecord.duration > 0, *filters
        )
    ).one()
    avg_duration = _round_half_up(float(avg_duration_raw or 0))

    campaign_count = db.execute(select(func.count()).select_from(models.Campaign)).scalar_one()
    sender_count = db.execute(
        select(func.count(func.distinct(CampaignRecord.sender_id)))
    ).scalar_one()
    date_count = db.execute(
        select(func.count(func.distinct(CampaignRecord.record_date)))
    ).scalar_one()

    kpis = [
        {"key": "total_records", "label": "Total Records", "value": total,
         "display": f"{total}", "subtext": f"{date_count} unique dates", "accent": "#0c121a"},
        {"key": "delivery_rate", "label": "Delivery Rate",
         "value": _rate(delivered, sms_total) if sms_total else _rate(delivered, total),
         "display": f"{_rate(delivered, sms_total) if sms_total else 0}%",
         "subtext": f"{delivered} delivered", "accent": "#04ab62"},
        {"key": "answer_rate", "label": "Answer Rate", "value": _rate(answered, obd_total),
         "display": f"{_rate(answered, obd_total)}%", "subtext": f"{answered} answered", "accent": "#0065cf"},
        {"key": "avg_duration", "label": "Avg Duration", "value": avg_duration,
         "display": f"{avg_duration}s", "subtext": f"{duration_calls} calls", "accent": "#8755e6"},
        {"key": "failed_rate", "label": "Failed Rate", "value": _rate(failed, total),
         "display": f"{_rate(failed, total)}%", "subtext": f"{failed} failed", "accent": "#ea2126"},
        {"key": "campaigns", "label": "Campaigns", "value": campaign_count,
         "display": f"{campaign_count}", "subtext": f"{sender_count} senders", "accent": "#0092d2"},
        {"key": "no_answer", "label": "No Answer", "value": _rate(no_answer, obd_total),
         "display": f"{_rate(no_answer, obd_total)}%", "subtext": f"{no_answer} records", "accent": "#eb9500"},
        {"key": "others", "label": "Others", "value": _rate(others, obd_total),
         "display": f"{_rate(others, obd_total)}%", "subtext": f"{others} busy/unavail.", "accent": "#f4428d"},
    ]

    status_mix = [
        {"status": status, "count": counts.get(status, 0), "color": STATUS_COLORS[status]}
        for status in STATUS_ORDER
    ]

    daily_rows = db.execute(
        select(CampaignRecord.record_date, func.count())
        .where(*filters)
        .group_by(CampaignRecord.record_date)
        .order_by(CampaignRecord.record_date)
    ).all()
    daily_volume = [{"date": row[0].isoformat(), "total": row[1]} for row in daily_rows]

    crbt_rows = db.execute(
        select(models.CrbtCampaign).order_by(models.CrbtCampaign.id)
    ).scalars().all()
    crbt_perf = {
        "labels": [f"W{i+1}" for i in range(len(crbt_rows))],
        "active": [r.active_users for r in crbt_rows],
        "failed": [r.failed for r in crbt_rows],
        "total_active": sum(r.active_users for r in crbt_rows),
        "total_failed": sum(r.failed for r in crbt_rows),
    }

    sender_rows = db.execute(
        select(CampaignRecord.sender_id, CampaignRecord.status, func.count())
        .where(*filters)
        .group_by(CampaignRecord.sender_id, CampaignRecord.status)
    ).all()
    senders = {name: {"answered": 0, "others": 0} for name in SENDER_ORDER}
    for sender, status, count in sender_rows:
        bucket = senders.setdefault(sender, {"answered": 0, "others": 0})
        bucket["answered" if status == "Answered" else "others"] += count

    programme_rows = db.execute(
        select(CampaignRecord.programme_unit, CampaignRecord.status, func.count())
        .where(*filters)
        .group_by(CampaignRecord.programme_unit, CampaignRecord.status)
    ).all()
    prog_answered: dict[str, int] = {}
    prog_others: dict[str, int] = {}
    for programme, status, count in programme_rows:
        if status == "Answered":
            prog_answered[programme] = prog_answered.get(programme, 0) + count
        else:
            prog_others[programme] = prog_others.get(programme, 0) + count

    programme_usage = []
    for programme in PROGRAMME_USAGE_ORDER:
        count = prog_answered.get(programme, 0) + prog_others.get(programme, 0)
        percentage = _round_half_up((count / total) * 100, "1") if total else 0.0
        programme_usage.append({
            "label": programme,
            "percentage": int(_round_half_up(percentage, "1")),
            "precise": percentage,
            "count": count,
            "total": total,
            "threshold": _threshold(percentage),
        })

    programme_trend = {
        "labels": PROGRAMME_TREND_ORDER,
        "answered": [prog_answered.get(p, 0) for p in PROGRAMME_TREND_ORDER],
        "others": [prog_others.get(p, 0) for p in PROGRAMME_TREND_ORDER],
    }

    answered_by_location = {
        name: count
        for name, count in db.execute(
            select(CampaignRecord.location_name, func.count())
            .where(
                CampaignRecord.status == "Answered",
                CampaignRecord.location_name.isnot(None),
                *filters,
            )
            .group_by(CampaignRecord.location_name)
        ).all()
    }
    location_rows = db.execute(
        select(CampaignRecord.location_name, func.count())
        .where(CampaignRecord.location_name.isnot(None), *filters)
        .group_by(CampaignRecord.location_name)
    ).all()
    location_counts = {name: count for name, count in location_rows}
    locations = [
        {
            "name": name,
            "lat": coords[0],
            "lng": coords[1],
            "records": location_counts.get(name, 0),
            "answered": answered_by_location.get(name, 0),
        }
        for name, coords in SOMALIA_LOCATIONS.items()
    ]

    return {
        "total": total, "obd_total": obd_total, "sms_total": sms_total,
        "kpis": kpis, "status_mix": status_mix, "daily_volume": daily_volume,
        "crbt_perf": crbt_perf,
        "senders": senders,
        "programme_usage": programme_usage,
        "programme_trend": programme_trend,
        "locations": locations,
    }


# --------------------------------------------------------------------------- #
# Public payloads
# --------------------------------------------------------------------------- #
def build_dashboard(db: Session, interface: str | None = None) -> dict:
    """Legacy payload used by the module pages (/api/dashboard)."""
    agg = _aggregate(db, interface)
    return {
        "generated_at": datetime.utcnow(),
        "kpis": agg["kpis"],
        "interface_overview": [
            {"interface": "OBD", "total": agg["obd_total"],
             "percentage": _rate(agg["obd_total"], agg["total"])},
            {"interface": "SMS", "total": agg["sms_total"],
             "percentage": _rate(agg["sms_total"], agg["total"])},
        ],
        "status_mix": agg["status_mix"],
        "daily_volume": [{"label": p["date"], "value": p["total"]} for p in agg["daily_volume"]],
        "crbt_performance": agg["crbt_perf"],
        "sender_performance": {
            "labels": list(agg["senders"].keys()),
            "answered": [agg["senders"][s]["answered"] for s in agg["senders"]],
            "others": [agg["senders"][s]["others"] for s in agg["senders"]],
        },
        "programme_usage": agg["programme_usage"],
        "programme_trend": agg["programme_trend"],
        "locations": agg["locations"],
    }


def build_analytics_v1(db: Session, interface: str | None = None) -> dict:
    """Canonical payload for ``/api/v1/dashboard/analytics``."""
    agg = _aggregate(db, interface)

    summary_cards = {kpi["key"]: {
        "label": kpi["label"],
        "value": kpi["value"],
        "display": kpi["display"],
        "subtext": kpi["subtext"],
        "accent": kpi["accent"],
    } for kpi in agg["kpis"]}

    return {
        "generated_at": datetime.utcnow().isoformat(),
        "summary_cards": summary_cards,
        "interface_overview": {
            "obd": {"total": agg["obd_total"], "percentage": _rate(agg["obd_total"], agg["total"])},
            "sms": {"total": agg["sms_total"], "percentage": _rate(agg["sms_total"], agg["total"])},
        },
        "daily_volume_trend": agg["daily_volume"],
        "status_mix": agg["status_mix"],
        "crbt_performance": agg["crbt_perf"],
        "sender_performance": {
            "senders": [
                {"name": name, "answered": agg["senders"][name]["answered"],
                 "others": agg["senders"][name]["others"]}
                for name in agg["senders"]
            ],
        },
        "programme_usage": {
            item["label"]: {
                "percentage": item["percentage"],
                "count": item["count"],
                "total": item["total"],
                "threshold": item["threshold"],
            }
            for item in agg["programme_usage"]
        },
        "programme_trend": agg["programme_trend"],
        "location_map": {
            "center": SOMALIA_CENTER,
            "locations": agg["locations"],
        },
    }


def rebuild_daily_summary(db: Session) -> int:
    """Recompute the persisted :class:`AnalyticsSummary` cache table."""
    db.query(models.AnalyticsSummary).delete()
    rows = db.execute(
        select(
            CampaignRecord.record_date,
            func.count(),
            func.sum(case((CampaignRecord.status == "Delivered", 1), else_=0)),
            func.sum(case((CampaignRecord.status == "Answered", 1), else_=0)),
            func.sum(case((CampaignRecord.status == "Failed", 1), else_=0)),
            func.avg(CampaignRecord.duration),
        )
        .group_by(CampaignRecord.record_date)
        .order_by(CampaignRecord.record_date)
    ).all()

    for record_date, total, delivered, answered, failed, avg_duration in rows:
        db.add(models.AnalyticsSummary(
            summary_date=record_date,
            interface_type="ALL",
            total_records=total,
            delivered=int(delivered or 0),
            answered=int(answered or 0),
            failed=int(failed or 0),
            avg_duration=_round_half_up(float(avg_duration or 0)),
        ))
    db.commit()
    return len(rows)
