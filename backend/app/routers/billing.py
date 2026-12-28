"""Billing and Purchase Order endpoints.

Seeded mock controllers backing the Billing and Purchase Order modules.
Billing rows represent per-campaign telecom charges; purchase orders track
unit allocations, discounts and the amounts paid.
"""

from __future__ import annotations

import math
from datetime import date, timedelta

from fastapi import APIRouter, Query
from pydantic import BaseModel, Field

router = APIRouter(prefix="/api", tags=["billing"])

DEPARTMENTS = ["Relief", "Baxnaano", "VAM", "Bulsho", "Idm Co"]
SENDERS = ["WFP-SOM", "WFP-CASH", "WFP-NUTR", "WFP-OPS"]
CAMPAIGNS = [
    "December Distribution Alert",
    "Cash Transfer Reminder Q2",
    "Nutrition Survey Push",
    "Fraud Awareness Blast",
    "PDM Q2 Outreach",
    "Livestock Vaccination Drive",
    "Drought Response Alert",
    "Health Outreach Campaign",
]

# Indicative unit prices (USD).
SMS_UNIT_PRICE = 0.006
OBD_UNIT_PRICE = 0.012


def _seeded(i: int) -> float:
    x = math.sin(i * 9301 + 49297) * 233280
    return x - math.floor(x)


def _build_billing_rows() -> list[dict]:
    today = date.today()
    rows: list[dict] = []
    for i in range(24):
        is_obd = i % 2 == 0
        count = 5000 + math.floor(_seeded(i) * 45000)
        total_price = round(count * (OBD_UNIT_PRICE if is_obd else SMS_UNIT_PRICE), 2)
        rows.append(
            {
                "department": DEPARTMENTS[i % len(DEPARTMENTS)],
                "campaignName": CAMPAIGNS[i % len(CAMPAIGNS)],
                "type": "OBD" if is_obd else "SMS",
                "senderId": SENDERS[(i + 1) % len(SENDERS)],
                "campaignDate": (today - timedelta(days=i * 2)).isoformat(),
                "primaryChargingUnit": DEPARTMENTS[(i + 2) % len(DEPARTMENTS)],
                "secondaryChargingUnit": DEPARTMENTS[(i + 3) % len(DEPARTMENTS)],
                "count": count,
                "totalPrice": total_price,
            }
        )
    return rows


PURCHASE_ORDER_SEED: list[dict] = [
    {"poNumber": "PO-2024-9-2026", "poDate": "2026-09-23", "unit": "Baxnaano", "availableSms": 40000, "totalSms": 150000, "availableObd": 8000, "totalObd": 20000, "totalAmount": 12500.00, "discount": 5.0, "finalAmount": 11875.00},
    {"poNumber": "PO2026", "poDate": "2026-09-23", "unit": "VAM", "availableSms": 62000, "totalSms": 200000, "availableObd": 12000, "totalObd": 30000, "totalAmount": 18200.00, "discount": 7.5, "finalAmount": 16835.00},
    {"poNumber": "P05", "poDate": "2026-09-18", "unit": "Bulsho", "availableSms": 18500, "totalSms": 80000, "availableObd": 3200, "totalObd": 10000, "totalAmount": 6400.00, "discount": 0.0, "finalAmount": 6400.00},
    {"poNumber": "PO-2026-07", "poDate": "2026-08-30", "unit": "Relief", "availableSms": 96000, "totalSms": 250000, "availableObd": 21000, "totalObd": 45000, "totalAmount": 27400.00, "discount": 10.0, "finalAmount": 24660.00},
    {"poNumber": "PO-2026-05", "poDate": "2026-07-15", "unit": "Idm Co", "availableSms": 12400, "totalSms": 60000, "availableObd": 2600, "totalObd": 9000, "totalAmount": 5120.00, "discount": 3.0, "finalAmount": 4966.40},
    {"poNumber": "PO-2026-02", "poDate": "2026-06-02", "unit": "Baxnaano", "availableSms": 30500, "totalSms": 120000, "availableObd": 5400, "totalObd": 15000, "totalAmount": 9860.00, "discount": 4.0, "finalAmount": 9465.60},
]

# Mutable in-memory store so newly created purchase orders persist for the session.
_PURCHASE_ORDERS: list[dict] = list(PURCHASE_ORDER_SEED)

# Shared unit allocation catalogue. SMS / OBD balances are derived live from the
# purchase-order dataset; WhatsApp / Email quotas are provisioned per unit.
UNITS = ["Baxnaano", "VAM", "Bulsho", "Relief", "Idm Co"]
UNIT_QUOTAS: dict[str, dict[str, int]] = {
    "WhatsApp": {"Baxnaano": 45000, "VAM": 120000, "Bulsho": 32000, "Relief": 150000, "Idm Co": 18000},
    "Email": {"Baxnaano": 30000, "VAM": 90000, "Bulsho": 22000, "Relief": 110000, "Idm Co": 12000},
}


def _unit_balances() -> dict[str, dict[str, int]]:
    """Available balance per unit for every interface, computed from the
    current purchase-order allocation dataset (live, reflects new POs)."""
    balances: dict[str, dict[str, int]] = {
        u: {
            "SMS": 0,
            "OBD": 0,
            "WhatsApp": UNIT_QUOTAS["WhatsApp"].get(u, 0),
            "Email": UNIT_QUOTAS["Email"].get(u, 0),
        }
        for u in UNITS
    }
    for po in _PURCHASE_ORDERS:
        unit = po.get("unit")
        if unit in balances:
            balances[unit]["SMS"] += int(po.get("availableSms", 0) or 0)
            balances[unit]["OBD"] += int(po.get("availableObd", 0) or 0)
    return balances


@router.get("/unit-balances")
def unit_balances() -> dict[str, dict[str, int]]:
    """Available per-unit balances across all interfaces (SMS, OBD, WhatsApp, Email)."""
    return _unit_balances()


@router.get("/units")
def units() -> list[str]:
    return UNITS


@router.get("/billing")
def billing(
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    department: str | None = Query(default=None),
) -> list[dict]:
    """Per-campaign billing breakdown, with optional date / department filters."""
    rows = _build_billing_rows()
    if start_date:
        rows = [r for r in rows if r["campaignDate"] >= start_date]
    if end_date:
        rows = [r for r in rows if r["campaignDate"] <= end_date]
    if department and department != "All":
        rows = [r for r in rows if r["department"] == department]
    return rows


@router.get("/billing/departments")
def billing_departments() -> list[str]:
    return DEPARTMENTS


@router.get("/purchase-orders")
def purchase_orders(
    po_number: str | None = Query(default=None),
    po_date: str | None = Query(default=None),
    unit: str | None = Query(default=None),
) -> list[dict]:
    """Purchase order list, with optional PO number / date / unit filters."""
    rows = list(_PURCHASE_ORDERS)
    if po_number:
        rows = [r for r in rows if po_number.lower() in r["poNumber"].lower()]
    if po_date:
        rows = [r for r in rows if r["poDate"] == po_date]
    if unit and unit != "All":
        rows = [r for r in rows if r["unit"] == unit]
    return rows


class UnitAllocation(BaseModel):
    unit: str = ""
    smsCount: int = 0
    smsPrice: float = 0.0
    obdMinutes: int = 0
    obdPrice: float = 0.0


class PurchaseOrderCreate(BaseModel):
    poNumber: str
    poDate: str
    unit: str = ""
    smsCount: int = 0
    smsPrice: float = 0.0
    obdMinutes: int = 0
    obdPrice: float = 0.0
    totalAmount: float = 0.0
    discount: float = 0.0
    finalAmount: float = 0.0
    fileName: str | None = None
    units: list[UnitAllocation] = Field(default_factory=list)


@router.post("/purchase-orders")
def create_purchase_order(payload: PurchaseOrderCreate) -> dict:
    """Create a purchase order (mock persistence for the current session)."""
    total_sms = payload.smsCount or sum(u.smsCount for u in payload.units)
    total_obd = payload.obdMinutes or sum(u.obdMinutes for u in payload.units)
    row = {
        "poNumber": payload.poNumber,
        "poDate": payload.poDate,
        "unit": payload.unit or (payload.units[0].unit if payload.units else ""),
        "availableSms": total_sms,
        "totalSms": total_sms,
        "availableObd": total_obd,
        "totalObd": total_obd,
        "totalAmount": round(payload.totalAmount, 2),
        "discount": payload.discount,
        "finalAmount": round(payload.finalAmount, 2),
        "fileName": payload.fileName,
    }
    _PURCHASE_ORDERS.insert(0, row)
    return row
