from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# --------------------------------------------------------------------------- #
# Campaigns
# --------------------------------------------------------------------------- #
class CampaignBase(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    department: str = Field(..., min_length=1, max_length=120)
    interface_type: str = Field("OBD", pattern="^(OBD|SMS)$")
    sender_id: str = Field(..., min_length=1, max_length=60)
    primary_charging_unit: str | None = None
    secondary_charging_unit: str | None = None
    location: str | None = None
    message_text: str | None = None
    schedule_type: str = Field("now", pattern="^(now|later)$")
    scheduled_time: datetime | None = None
    retry_count: int = Field(3, ge=0, le=10)
    language: str = "English"
    status: str = "Draft"


class CampaignCreate(CampaignBase):
    pass


class CampaignUpdate(BaseModel):
    name: str | None = None
    department: str | None = None
    interface_type: str | None = None
    sender_id: str | None = None
    location: str | None = None
    message_text: str | None = None
    schedule_type: str | None = None
    scheduled_time: datetime | None = None
    retry_count: int | None = None
    language: str | None = None
    status: str | None = None


class CampaignOut(ORMModel):
    id: int
    name: str
    department: str
    interface_type: str
    sender_id: str
    primary_charging_unit: str | None = None
    secondary_charging_unit: str | None = None
    location: str | None = None
    message_text: str | None = None
    schedule_type: str
    scheduled_time: datetime | None = None
    retry_count: int
    language: str
    status: str
    audio_file_path: str | None = None
    audience_file_path: str | None = None
    audience_size: int
    created_at: datetime


# --------------------------------------------------------------------------- #
# M-Survey campaigns
# --------------------------------------------------------------------------- #
class SurveyCampaignOut(ORMModel):
    id: int
    name: str
    theme: str
    channel: str
    reached: int
    answered: int
    yes_count: int
    no_count: int
    no_answer: int
    busy: int
    declined: int
    failed: int
    out_of_number: int
    status: str
    created_at: datetime


class SurveySummary(BaseModel):
    total_surveys: int
    completed: int
    running: int
    total_reached: int


# --------------------------------------------------------------------------- #
# CRBT campaigns
# --------------------------------------------------------------------------- #
class CrbtCampaignCreate(BaseModel):
    name: str = Field(..., min_length=2, max_length=255)
    category: str = Field("General", min_length=1, max_length=60)
    tone_file: str | None = None
    telco: str = "Hormuud"
    start_at: datetime | None = None
    end_at: datetime | None = None


class CrbtCampaignOut(ORMModel):
    id: int
    code: str
    name: str
    category: str
    tone_file: str | None = None
    telco: str
    audience: int
    active_users: int
    failed: int
    success_rate: float
    start_at: datetime | None = None
    end_at: datetime | None = None
    activated: date | None = None
    status: str
    created_at: datetime


class CrbtStatusUpdate(BaseModel):
    status: str | None = None


class CrbtSummary(BaseModel):
    campaigns: int
    active: int
    subscribers: int
    failed: int


# --------------------------------------------------------------------------- #
# Records
# --------------------------------------------------------------------------- #
class RecordOut(ORMModel):
    id: int
    campaign_id: int
    phone_number: str
    status: str
    duration: float
    programme_unit: str
    location_name: str | None = None
    location_lat_long: str | None = None
    interface_type: str
    sender_id: str
    record_date: date
    created_at: datetime


class PaginatedRecords(BaseModel):
    total: int
    page: int
    page_size: int
    items: list[RecordOut]


# --------------------------------------------------------------------------- #
# Analytics
# --------------------------------------------------------------------------- #
class KpiCard(BaseModel):
    key: str
    label: str
    value: float
    display: str
    subtext: str
    accent: str


class InterfaceOverview(BaseModel):
    interface: str
    total: int
    percentage: float


class TrendPoint(BaseModel):
    label: str
    value: float


class GaugeItem(BaseModel):
    label: str
    percentage: float
    count: int
    total: int
    threshold: str


class LocationPoint(BaseModel):
    name: str
    lat: float
    lng: float
    records: int
    answered: int


class StatusSlice(BaseModel):
    status: str
    count: int
    color: str


class DashboardResponse(BaseModel):
    generated_at: datetime
    kpis: list[KpiCard]
    interface_overview: list[InterfaceOverview]
    status_mix: list[StatusSlice]
    daily_volume: list[TrendPoint]
    sender_performance: dict
    programme_usage: list[GaugeItem]
    programme_trend: dict
    locations: list[LocationPoint]


# --------------------------------------------------------------------------- #
# Misc
# --------------------------------------------------------------------------- #
class ActivityLogOut(ORMModel):
    id: int
    actor: str
    action: str
    target: str | None = None
    category: str
    level: str
    created_at: datetime


class IntegrationOut(ORMModel):
    id: int
    name: str
    category: str
    status: str
    endpoint: str | None = None
    last_sync: datetime | None = None


class NotificationOut(ORMModel):
    id: int
    title: str
    body: str | None = None
    level: str
    is_read: bool
    created_at: datetime


class SenderOut(ORMModel):
    id: int
    name: str
    interface_type: str
    program_unit: str | None = None
    is_active: bool


class HealthResponse(BaseModel):
    status: str
    version: str
    database: str
    record_count: int


class MessageResponse(BaseModel):
    status: str = "success"
    detail: str


# --------------------------------------------------------------------------- #
# Corporate Verified Caller ID
# --------------------------------------------------------------------------- #
class CorporateCallerIdNumberOut(ORMModel):
    id: int
    registration_id: int
    phone_number: str
    name: str | None = None
    calleridname: str | None = None


class CorporateCallerIdRegistrationOut(ORMModel):
    id: int
    reference: str
    charging_method: str
    offer_code: str
    offer_label: str
    notification_start_time: str
    notification_end_time: str
    charging_option: str
    charging_option_label: str
    admin_number: str
    company_name: str
    status_message: str
    upload_file_name: str
    numbers_count: int
    charge_amount: float | None = None
    charge_currency: str | None = None
    renewal_cycle_days: int | None = None
    auto_renew: bool
    next_renewal_at: date | None = None
    status: str
    created_at: datetime
    numbers: list[CorporateCallerIdNumberOut] = Field(default_factory=list)
