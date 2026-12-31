"""Deterministic demo data seeder.

Generates 320 campaign records across 14 dates that reproduce the exact KPI
distribution shown in the UCP WFP dashboard design specification.
"""

from __future__ import annotations

import random
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app import models
from app.services.analytics_service import SOMALIA_LOCATIONS, rebuild_daily_summary

SEED = 20260114

SENDERS = ["WFP-OPS", "WFP-SOM", "WFP-CASH", "WFP-NUTR"]
PROGRAMMES = ["Relief", "Baxnano", "VAM", "Food"]

# (programme, interface, sender, name, department)
CAMPAIGN_BLUEPRINT = [
    ("Relief", "OBD", "WFP-OPS", "Relief Distribution Alert", "Programme"),
    ("Baxnano", "SMS", "WFP-CASH", "Baxnano Cash Transfer", "Cash & Voucher"),
    ("VAM", "OBD", "WFP-OPS", "VAM Food Security Survey", "VAM"),
    ("Food", "SMS", "WFP-SOM", "Food Assistance Notice", "Programme"),
    ("Relief", "OBD", "WFP-NUTR", "Nutrition Screening Reminder", "Nutrition"),
    ("Food", "SMS", "WFP-SOM", "December Distribution Alert", "Programme"),
]

# (name, theme, channel, reached, yes, no, no_answer, busy, declined, failed, status)
SURVEY_CAMPAIGNS = [
    ("PDM Q4 — Cash Verification", "Cash", "IVR", 818, 270, 197, 101, 51, 47, 32, "Running"),
    ("Nutrition Screening Follow-up", "Nutrition", "SMS", 1240, 520, 310, 180, 90, 60, 80, "Completed"),
    ("Drought Impact Assessment", "Drought", "IVR", 980, 410, 240, 150, 70, 50, 60, "Completed"),
    ("Livestock Vaccination Feedback", "Livestock", "OBD", 720, 300, 190, 110, 55, 35, 30, "Completed"),
    ("DRR Preparedness Check", "DRR", "IVR", 640, 260, 160, 100, 50, 40, 30, "Running"),
    ("Health Facility Survey", "Health", "SMS", 750, 330, 200, 100, 55, 40, 25, "Completed"),
]

# Location weighting that totals 320 records.
LOCATION_WEIGHTS = [
    ("Mogadishu", 80),
    ("Hargeysa", 60),
    ("Puntland", 55),
    ("Jubaland", 45),
    ("Baidoa", 35),
    ("Kismayo", 25),
    ("Beledweyne", 12),
    ("Garowe", 8),
]


def _build_status_sequence() -> list[tuple[str, str]]:
    """Return 320 (status, interface) tuples with the exact target mix."""
    obd = (
        ["Answered"] * 30
        + ["No Answer"] * 28
        + ["Busy"] * 40
        + ["Congestion"] * 22
        + ["Unavailable"] * 29
        + ["Failed"] * 31
    )
    sms = ["Delivered"] * 72 + ["Failed"] * 68
    combined = [("OBD", s) for s in obd] + [("SMS", s) for s in sms]
    random.Random(SEED).shuffle(combined)
    return [(status, interface) for interface, status in combined]


def _build_programme_sequence() -> list[str]:
    programmes = (
        ["Relief"] * 90 + ["Baxnano"] * 87 + ["VAM"] * 73 + ["Food"] * 70
    )
    random.Random(SEED + 1).shuffle(programmes)
    return programmes


def _build_location_sequence() -> list[str]:
    locations: list[str] = []
    for name, count in LOCATION_WEIGHTS:
        locations.extend([name] * count)
    random.Random(SEED + 2).shuffle(locations)
    return locations


# Exact per-day volume for 2026-10-01 .. 2026-10-14 (sums to 320, max 30).
DAILY_VOLUME = [16, 19, 22, 22, 24, 30, 30, 30, 27, 24, 23, 20, 17, 16]


def _build_date_sequence() -> list[date]:
    start = date(2026, 10, 1)
    dates: list[date] = []
    for index, count in enumerate(DAILY_VOLUME):
        dates.extend([start + timedelta(days=index)] * count)
    return dates


def _build_durations(statuses: list[tuple[str, str]]) -> list[float]:
    rng = random.Random(SEED + 3)
    answered_indices = [i for i, (status, _) in enumerate(statuses) if status == "Answered"]
    raw = [rng.uniform(18, 120) for _ in answered_indices]
    target_total = 58.4 * len(raw)
    scale = target_total / sum(raw) if raw else 0
    durations = [0.0] * len(statuses)
    for index, value in zip(answered_indices, raw):
        durations[index] = round(value * scale, 1)
    return durations


def _phone(rng: random.Random) -> str:
    return f"+2526{rng.randint(1000000, 9999999)}"


def seed_database(db: Session, force: bool = False) -> dict:
    """Populate the database with demo data. Idempotent unless ``force``."""
    existing = db.execute(select(func.count()).select_from(models.Campaign)).scalar_one()
    if existing and not force:
        return {"status": "skipped", "detail": "Database already seeded", "campaigns": existing}

    if force:
        for model in (
            models.CampaignRecord,
            models.Campaign,
            models.SurveyCampaign,
            models.CrbtCampaign,
            models.ActivityLog,
            models.Notification,
            models.Integration,
            models.SenderID,
            models.AnalyticsSummary,
        ):
            db.query(model).delete()
        db.commit()

    rng = random.Random(SEED + 9)

    # ------------------------------------------------------------------ #
    # Senders
    # ------------------------------------------------------------------ #
    sender_meta = {
        "WFP-OPS": ("OBD", "Relief"),
        "WFP-SOM": ("SMS", "Food"),
        "WFP-CASH": ("SMS", "Baxnano"),
        "WFP-NUTR": ("OBD", "Nutrition"),
    }
    for name, (interface, unit) in sender_meta.items():
        db.add(models.SenderID(name=name, interface_type=interface, program_unit=unit))

    # ------------------------------------------------------------------ #
    # Campaigns
    # ------------------------------------------------------------------ #
    base_date = date(2026, 10, 1)
    campaigns: list[models.Campaign] = []
    for index, (programme, interface, sender, name, department) in enumerate(CAMPAIGN_BLUEPRINT):
        status = "Running" if index < 3 else "Completed"
        campaign = models.Campaign(
            name=name,
            department=department,
            interface_type=interface,
            sender_id=sender,
            primary_charging_unit="WFP Core",
            secondary_charging_unit="Programme Allocation",
            location="Mogadishu, Banadir",
            message_text=(
                f"{name}: Please expect an assistance {interface} message from WFP Somalia."
                if interface == "SMS"
                else None
            ),
            schedule_type="now",
            retry_count=3,
            language="Somali" if index % 2 == 0 else "English",
            status=status,
            created_at=datetime.combine(base_date, datetime.min.time())
            + timedelta(days=index),
        )
        db.add(campaign)
        campaigns.append(campaign)
    db.flush()

    # ------------------------------------------------------------------ #
    # Records
    # ------------------------------------------------------------------ #
    statuses = _build_status_sequence()
    programmes = _build_programme_sequence()
    locations = _build_location_sequence()
    dates = _build_date_sequence()
    durations = _build_durations(statuses)

    for index, (status, interface) in enumerate(statuses):
        programme = programmes[index]
        location_name = locations[index]
        lat, lng = SOMALIA_LOCATIONS[location_name]
        eligible = [c for c in campaigns if c.interface_type == interface]
        campaign = eligible[index % len(eligible)]
        db.add(
            models.CampaignRecord(
                campaign_id=campaign.id,
                phone_number=_phone(rng),
                status=status,
                duration=durations[index],
                programme_unit=programme,
                location_name=location_name,
                location_lat_long=f"{lat},{lng}",
                interface_type=interface,
                sender_id=campaign.sender_id,
                record_date=dates[index],
                created_at=datetime.combine(dates[index], datetime.min.time())
                + timedelta(seconds=rng.randint(0, 86399)),
            )
        )

    # ------------------------------------------------------------------ #
    # Themed M-Survey campaigns
    # ------------------------------------------------------------------ #
    for index, row in enumerate(SURVEY_CAMPAIGNS):
        (name, theme, channel, reached, yes, no, no_answer, busy, declined, failed, status) = row
        db.add(
            models.SurveyCampaign(
                name=name,
                theme=theme,
                channel=channel,
                reached=reached,
                yes_count=yes,
                no_count=no,
                no_answer=no_answer,
                busy=busy,
                declined=declined,
                failed=failed,
                status=status,
                created_at=datetime.combine(base_date, datetime.min.time())
                + timedelta(days=index * 2),
            )
        )

    # ------------------------------------------------------------------ #
    # CRBT campaigns
    # ------------------------------------------------------------------ #
    crbt_rows = [
        ("CRBT-001", "Drought Awareness Q3", "Drought", "drought_awareness.mp3", "Hormuud", 25000, 19181, 135, 0.5, 82, "Active"),
        ("CRBT-002", "Cash Distribution Alert", "Cash", "cash_alert_v2.mp3", "Hormuud", 18000, 16420, 89, 1.2, 79, "Active"),
        ("CRBT-003", "Nutrition Tips Somali", "Nutrition", "nutrition_tips.mp3", "Somtel", 12000, 10558, 204, 1.0, 81, "Active"),
        ("CRBT-004", "Livestock Vaccination", "Livestock", "livestock_vac.mp3", "Hormuud", 8000, 6482, 312, 1.4, 72, "Paused"),
        ("CRBT-005", "Flood Emergency Warning", "DRR", "flood_warning.mp3", "Golis", 32000, 28589, 66, 0.2, 92, "Active"),
    ]
    for code, name, category, tone, telco, audience, active, failed, fail_pct, rate, status in crbt_rows:
        db.add(
            models.CrbtCampaign(
                code=code,
                name=name,
                category=category,
                tone_file=tone,
                telco=telco,
                audience=audience,
                active_users=active,
                failed=failed,
                start_at=datetime(2026, 9, 15, 8, 0),
                end_at=datetime(2026, 12, 15, 18, 0),
                activated=base_date + timedelta(days=crbt_rows.index((code, name, category, tone, telco, audience, active, failed, fail_pct, rate, status))),
                status=status,
            )
        )

    # ------------------------------------------------------------------ #
    # Integrations
    # ------------------------------------------------------------------ #
    for name, category in [
        ("KoboCollect", "Data Collection"),
        ("RapidPro", "Communication"),
        ("ODK", "Data Collection"),
        ("SMSC Gateway", "Messaging"),
        ("FreeSWITCH", "Voice (OBD)"),
    ]:
        db.add(
            models.Integration(
                name=name,
                category=category,
                status="healthy",
                endpoint=f"https://api.wfp.local/{name.lower()}",
                last_sync=datetime.utcnow() - timedelta(minutes=rng.randint(1, 90)),
            )
        )

    # ------------------------------------------------------------------ #
    # Activity logs + notifications
    # ------------------------------------------------------------------ #
    log_templates = [
        ("AM", "Launched campaign", "Relief Distribution Alert", "campaign", "success"),
        ("AM", "Uploaded audience file", "december_audience.xlsx", "campaign", "info"),
        ("System", "KoboCollect sync completed", "1,240 submissions", "integration", "success"),
        ("AM", "Updated sender ID", "WFP-SOM", "settings", "info"),
        ("AM", "Exported report", "Dashboard January", "report", "info"),
    ]
    for offset, (actor, action, target, category, level) in enumerate(log_templates):
        db.add(
            models.ActivityLog(
                actor=actor,
                action=action,
                target=target,
                category=category,
                level=level,
                created_at=datetime.utcnow() - timedelta(hours=offset * 5),
            )
        )

    notifications = [
        ("Campaign completed", "Relief Distribution Alert finished with 51.4% delivery.", "success"),
        ("High failure rate detected", "VAM Food Security Survey exceeded 30% failures.", "warning"),
        ("New integration connected", "RapidPro channel is now healthy.", "info"),
    ]
    for title, body, level in notifications:
        db.add(models.Notification(title=title, body=body, level=level))

    db.commit()

    rebuild_daily_summary(db)

    count = db.execute(select(func.count()).select_from(models.CampaignRecord)).scalar_one()
    return {"status": "seeded", "campaigns": len(campaigns), "records": count}


def ensure_seeded(db: Session) -> None:
    """Seed automatically on first boot if the database is empty."""
    from app.services.caller_id_service import ensure_caller_id_config

    count = db.execute(select(func.count()).select_from(models.CampaignRecord)).scalar_one()
    if count == 0:
        seed_database(db, force=False)
    ensure_caller_id_config(db)
