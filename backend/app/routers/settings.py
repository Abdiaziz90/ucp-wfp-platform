"""Settings module CRUD endpoints.

Backs the four Settings pages — Departments, Units, Sender ID Configuration
and User Administration. State is held in-process, consistent with the mock
controllers used elsewhere in the platform (see ``routers/billing.py``), and
seeded with the reference dataset on import.
"""

from typing import Any

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.schemas import MessageResponse

router = APIRouter(prefix="/api/settings", tags=["settings"])

INTERFACES = ["OBD", "SMS", "WhatsApp", "Email"]
USER_ROLES = ["Superadmin", "Campaign Manager", "Checker", "Report User"]


class _Store:
    """Minimal in-memory CRUD store with auto-incrementing integer ids."""

    def __init__(self, seed: list[dict[str, Any]], *, secret: str | None = None) -> None:
        self._next_id = 1
        self._items: list[dict[str, Any]] = []
        self._secret = secret
        for row in seed:
            self._items.append(self._assign_id(row))

    def _assign_id(self, row: dict[str, Any]) -> dict[str, Any]:
        item = {"id": self._next_id, **row}
        self._next_id += 1
        return item

    def list(self) -> list[dict[str, Any]]:
        return [self._public(item) for item in self._items]

    def _find(self, item_id: int) -> dict[str, Any]:
        for item in self._items:
            if item["id"] == item_id:
                return item
        raise HTTPException(status_code=404, detail="Record not found")

    def create(self, data: dict[str, Any]) -> dict[str, Any]:
        item = self._assign_id(data)
        self._items.append(item)
        return self._public(item)

    def update(self, item_id: int, data: dict[str, Any]) -> dict[str, Any]:
        item = self._find(item_id)
        for key, value in data.items():
            if self._secret and key == self._secret and not value:
                continue
            item[key] = value
        return self._public(item)

    def delete(self, item_id: int) -> None:
        self._items.remove(self._find(item_id))

    def _public(self, item: dict[str, Any]) -> dict[str, Any]:
        if self._secret:
            return {key: value for key, value in item.items() if key != self._secret}
        return dict(item)


# --------------------------------------------------------------------------- #
# Seed datasets
# --------------------------------------------------------------------------- #
DEPARTMENTS_SEED = [
    {"name": "Retailer", "senderIds": ["WFP-RET"]},
    {"name": "PMLE-CFM", "senderIds": ["WFP-PMLE"]},
    {"name": "Baxnano-Som", "senderIds": ["WFP-BAX", "WFP-SOM"]},
    {"name": "Logistics", "senderIds": ["WFP-LOG"]},
    {"name": "TEC", "senderIds": ["WFP-TEC"]},
    {"name": "Communication", "senderIds": ["WFP-COM"]},
]

UNITS_SEED = [
    {"name": "Baxnaano", "status": "Active", "description": "Cash-based transfer unit", "availableSms": 40000, "availableObd": 8000, "availableWhatsapp": 45000, "availableEmail": 30000},
    {"name": "Bulsho", "status": "Active", "description": "Community outreach unit", "availableSms": 18500, "availableObd": 3200, "availableWhatsapp": 32000, "availableEmail": 22000},
    {"name": "VAM", "status": "Active", "description": "Vulnerability analysis and mapping", "availableSms": 62000, "availableObd": 12000, "availableWhatsapp": 120000, "availableEmail": 90000},
    {"name": "Relief", "status": "Active", "description": "Emergency relief operations", "availableSms": 96000, "availableObd": 21000, "availableWhatsapp": 150000, "availableEmail": 110000},
    {"name": "emergency", "status": "Active", "description": "Rapid response reserve", "availableSms": 12000, "availableObd": 3000, "availableWhatsapp": 10000, "availableEmail": 8000},
    {"name": "IDM CO", "status": "Inactive", "description": "Identity management company", "availableSms": 12400, "availableObd": 2600, "availableWhatsapp": 18000, "availableEmail": 12000},
]

SENDER_IDS_SEED = [
    {"interfaceName": "OBD", "sender": "3100"},
    {"interfaceName": "OBD", "sender": "WFP-SOM"},
    {"interfaceName": "OBD", "sender": "WFP-OPS"},
    {"interfaceName": "SMS", "sender": "WFP SOMALIA"},
    {"interfaceName": "SMS", "sender": "Baxnano-som"},
    {"interfaceName": "SMS", "sender": "WFP Retailers"},
    {"interfaceName": "SMS", "sender": "WFP-CASH"},
    {"interfaceName": "SMS", "sender": "WFP-NUTR"},
    {"interfaceName": "WhatsApp", "sender": "WFP-WA"},
    {"interfaceName": "WhatsApp", "sender": "WFP-INFO"},
    {"interfaceName": "Email", "sender": "no-reply@wfp.org"},
    {"interfaceName": "Email", "sender": "alerts@wfp.org"},
]

USERS_SEED = [
    {"username": "innoviiadmin", "role": "Superadmin", "department": "TEC", "email": "innoviiadmin@wfp.org", "phone": "+252611000001", "password": "changeme", "status": "Active"},
    {"username": "comm", "role": "Campaign Manager", "department": "Communication", "email": "comm@wfp.org", "phone": "+252611000002", "password": "changeme", "status": "Active"},
    {"username": "innovii", "role": "Campaign Manager", "department": "Baxnano-Som", "email": "innovii@wfp.org", "phone": "+252611000003", "password": "changeme", "status": "Active"},
    {"username": "test", "role": "Campaign Manager", "department": "PMLE-CFM", "email": "test@wfp.org", "phone": "+252611000004", "password": "changeme", "status": "Active"},
    {"username": "CHECKER2", "role": "Checker", "department": "Logistics", "email": "checker2@wfp.org", "phone": "+252611000005", "password": "changeme", "status": "Active"},
    {"username": "report", "role": "Report User", "department": "Communication", "email": "report@wfp.org", "phone": "+252611000007", "password": "changeme", "status": "Active"},
    {"username": "Khalif", "role": "Superadmin", "department": "TEC", "email": "khalif@wfp.org", "phone": "+252611000008", "password": "changeme", "status": "Locked"},
]

DEPARTMENTS = _Store(DEPARTMENTS_SEED)
UNITS = _Store(UNITS_SEED)
SENDER_IDS = _Store(SENDER_IDS_SEED)
USERS = _Store(USERS_SEED, secret="password")


# --------------------------------------------------------------------------- #
# Request schemas
# --------------------------------------------------------------------------- #
class DepartmentIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    senderIds: list[str] = Field(default_factory=list)


class UnitIn(BaseModel):
    name: str = Field(..., min_length=1, max_length=120)
    status: str = Field("Active", pattern="^(Active|Inactive)$")
    description: str = ""
    availableSms: int = Field(0, ge=0)
    availableObd: int = Field(0, ge=0)
    availableWhatsapp: int = Field(0, ge=0)
    availableEmail: int = Field(0, ge=0)


class SenderIdIn(BaseModel):
    interfaceName: str = Field(..., pattern="^(OBD|SMS|WhatsApp|Email)$")
    sender: str = Field(..., min_length=1, max_length=120)


class UserIn(BaseModel):
    username: str = Field(..., min_length=1, max_length=80)
    role: str = Field("Campaign Manager", pattern="^(Superadmin|Campaign Manager|Checker|Report User)$")
    department: str = ""
    email: str = ""
    phone: str = ""
    password: str = ""
    status: str = Field("Active", pattern="^(Active|Locked)$")


# --------------------------------------------------------------------------- #
# Route factories
# --------------------------------------------------------------------------- #
def _register_crud(path: str, store: _Store, model: type[BaseModel], noun: str) -> None:
    @router.get(f"/{path}", response_model=list[dict], name=f"list_{noun}")
    def _list() -> list[dict]:
        return store.list()

    @router.post(f"/{path}", response_model=dict, status_code=201, name=f"create_{noun}")
    def _create(payload: model) -> dict:  # type: ignore[valid-type]
        return store.create(payload.model_dump())

    @router.put(f"/{path}/{{item_id}}", response_model=dict, name=f"update_{noun}")
    def _update(item_id: int, payload: model) -> dict:  # type: ignore[valid-type]
        return store.update(item_id, payload.model_dump())

    @router.delete(f"/{path}/{{item_id}}", response_model=MessageResponse, name=f"delete_{noun}")
    def _delete(item_id: int) -> MessageResponse:
        store.delete(item_id)
        return MessageResponse(detail=f"{noun.replace('_', ' ')} {item_id} deleted")


_register_crud("departments", DEPARTMENTS, DepartmentIn, "department")
_register_crud("units", UNITS, UnitIn, "unit")
_register_crud("sender-ids", SENDER_IDS, SenderIdIn, "sender_id")
_register_crud("users", USERS, UserIn, "user")


@router.post("/users/{item_id}/toggle-lock", response_model=dict, name="toggle_lock_user")
def toggle_user_lock(item_id: int) -> dict:
    """Flip a user account between Active and Locked."""
    user = USERS._find(item_id)
    user["status"] = "Locked" if user["status"] == "Active" else "Active"
    return USERS._public(user)
