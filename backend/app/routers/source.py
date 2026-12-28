"""Source dataset endpoints.

Reproduces the exact dataset of the original UCP platform front-end
(``telecom-data.ts``) so the React SPA renders identical mock/real data.
The 320 campaign records are generated with the same deterministic PRNG
and relative-date logic used by the original client.
"""

from __future__ import annotations

import math
from collections import Counter
from datetime import date, timedelta

from fastapi import APIRouter

router = APIRouter(prefix="/api/source", tags=["source"])

CAMPAIGNS = [
    "Cash Transfer Reminder",
    "Nutrition Survey",
    "PDM Follow-up",
    "Fraud Awareness",
    "Distribution Alert",
    "Beneficiary Verification",
]
LOCATIONS = ["Mogadishu", "Hargeisa", "Baidoa", "Kismayo", "Garowe", "Bossaso"]
SENDERS = ["WFP-SOM", "WFP-CASH", "WFP-NUTR", "WFP-OPS"]
DEPARTMENTS = ["Baxnano", "VAM", "Relief", "Food"]
TELCOS = ["Hormuud", "Somnet", "Telesom", "Golis"]

STATUSES_OBD = ["Answered", "No Answer", "Busy", "Failed", "Unavailable", "Congestion"]
STATUSES_SMS = ["Delivered", "Failed"]
# Messaging channels (SMS, WhatsApp, Email) share the delivered/failed model.
STATUSES_MSG = ["Delivered", "Failed"]

# The four supported campaign interfaces and their canonical record counts.
INTERFACES = ["OBD", "SMS", "WhatsApp", "Email"]
INTERFACE_COUNTS = {"OBD": 180, "SMS": 140, "WhatsApp": 95, "Email": 110}


def _seeded(i: int) -> float:
    """Deterministic float in [0, 1) — matches the original JS ``seeded``."""
    x = math.sin(i * 9301 + 49297) * 233280
    return x - math.floor(x)


def _pick(items: list, seed_index: int):
    return items[math.floor(_seeded(seed_index) * len(items))]


def _build_records() -> list[dict]:
    today = date.today()
    out: list[dict] = []
    # Voice + SMS records — unchanged from the original 320-record dataset.
    for i in range(320):
        is_obd = _seeded(i) > 0.45
        day_offset = math.floor(_seeded(i + 1) * 14)
        d = today - timedelta(days=day_offset)
        iface = "OBD" if is_obd else "SMS"
        status = _pick(STATUSES_OBD if is_obd else STATUSES_SMS, i + 2)
        duration = math.floor(_seeded(i + 6) * 90) + 8 if (iface == "OBD" and status == "Answered") else 0
        out.append(
            {
                "id": f"UCP-{10000 + i}",
                "date": d.isoformat(),
                "interface": iface,
                "campaign": _pick(CAMPAIGNS, i + 3),
                "sender": _pick(SENDERS, i + 4),
                "location": _pick(LOCATIONS, i + 5),
                "status": status,
                "duration": duration,
                "mobile": f"+25261{math.floor(_seeded(i + 7) * 9000000) + 1000000}",
                "telco": _pick(TELCOS, i + 8),
                "department": _pick(DEPARTMENTS, i + 9),
            }
        )
    # Additional messaging channels (WhatsApp, Email) appended deterministically.
    wa_count = INTERFACE_COUNTS["WhatsApp"]
    em_count = INTERFACE_COUNTS["Email"]
    for k in range(wa_count + em_count):
        i = 320 + k
        iface = "WhatsApp" if k < wa_count else "Email"
        day_offset = math.floor(_seeded(i + 1) * 14)
        d = today - timedelta(days=day_offset)
        status = _pick(STATUSES_MSG, i + 2)
        out.append(
            {
                "id": f"UCP-{10000 + i}",
                "date": d.isoformat(),
                "interface": iface,
                "campaign": _pick(CAMPAIGNS, i + 3),
                "sender": _pick(SENDERS, i + 4),
                "location": _pick(LOCATIONS, i + 5),
                "status": status,
                "duration": 0,
                "mobile": f"+25261{math.floor(_seeded(i + 7) * 9000000) + 1000000}",
                "telco": _pick(TELCOS, i + 8),
                "department": _pick(DEPARTMENTS, i + 9),
            }
        )
    return out


def _interface_totals(rs: list[dict] | None = None) -> dict:
    """Record counts per interface, including WhatsApp and Email channels."""
    counts = Counter(r["interface"] for r in (rs if rs is not None else _build_records()))
    return {iface: counts.get(iface, 0) for iface in INTERFACES}


_SURVEY_TOPICS = [
    ("PDM Q4 — Cash Verification", "Cash"),
    ("Nutrition Awareness IVR", "Nutrition"),
    ("Drought Beneficiary Check", "Drought"),
    ("Livestock Vaccination Survey", "Livestock"),
    ("DRR Preparedness Pulse", "DRR"),
    ("Health Outreach Survey", "Health"),
]
_SURVEY_IFACES = ["IVR", "OBD", "SMS", "IVR"]


def _build_survey_reports() -> list[dict]:
    out: list[dict] = []
    for i, (campaign, theme) in enumerate(_SURVEY_TOPICS):
        def r(k: int) -> int:
            return math.floor(_seeded(i * 13 + k) * 200)

        reached = 800 + r(1)
        answered = 400 + r(2)
        yes = math.floor(answered * 0.58)
        out.append(
            {
                "campaign": campaign,
                "theme": theme,
                "interface": _SURVEY_IFACES[i % 4],
                "status": "Running" if i % 3 == 0 else "Completed",
                "totalReached": reached,
                "answered": answered,
                "yes": yes,
                "no": answered - yes,
                "busy": 40 + r(3) % 80,
                "declined": 20 + r(4) % 50,
                "noAnswer": 80 + r(5) % 150,
                "failed": 15 + r(6) % 40,
            }
        )
    return out


VERIFIED_CALLER_IDS = [
    {"id": "VID-001", "displayName": "WFP Somalia", "displayNumber": "+252600000001", "realNumber": "+25261111111", "programme": "Baxnano", "telco": "Hormuud", "status": "Active", "createdAt": "2026-04-12", "callsMade": 1842, "callsAnswered": 1521},
    {"id": "VID-002", "displayName": "WFP Cash Desk", "displayNumber": "+252600000002", "realNumber": "+25261222222", "programme": "Baxnano", "telco": "Somnet", "status": "Active", "createdAt": "2026-04-15", "callsMade": 980, "callsAnswered": 720},
    {"id": "VID-003", "displayName": "WFP Nutrition", "displayNumber": "+252600000003", "realNumber": "+25261333333", "programme": "VAM", "telco": "Telesom", "status": "Active", "createdAt": "2026-04-22", "callsMade": 612, "callsAnswered": 488},
    {"id": "VID-004", "displayName": "WFP M&E", "displayNumber": "+252600000004", "realNumber": "+25261444444", "programme": "Relief", "telco": "Hormuud", "status": "Pending", "createdAt": "2026-05-10", "callsMade": 0, "callsAnswered": 0},
]


@router.get("/bootstrap")
def bootstrap() -> dict:
    """Full dataset consumed by the SPA on startup."""
    recs = _build_records()
    return {
        "records": recs,
        "surveyReports": _build_survey_reports(),
        "verifiedCallerIds": VERIFIED_CALLER_IDS,
        "interfaceTotals": _interface_totals(recs),
    }


@router.get("/interface-totals")
def interface_totals() -> dict:
    """Per-interface record totals (OBD, SMS, WhatsApp, Email)."""
    return _interface_totals()


@router.get("/records")
def records() -> list[dict]:
    return _build_records()


@router.get("/survey-reports")
def survey_reports() -> list[dict]:
    return _build_survey_reports()


@router.get("/verified-caller-ids")
def verified_caller_ids() -> list[dict]:
    return VERIFIED_CALLER_IDS
