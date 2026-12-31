import enum
from datetime import date, datetime

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class InterfaceType(str, enum.Enum):
    OBD = "OBD"
    SMS = "SMS"


class RecordStatus(str, enum.Enum):
    DELIVERED = "Delivered"
    ANSWERED = "Answered"
    FAILED = "Failed"
    BUSY = "Busy"
    NO_ANSWER = "No Answer"
    CONGESTION = "Congestion"
    UNAVAILABLE = "Unavailable"


class CampaignStatus(str, enum.Enum):
    DRAFT = "Draft"
    PENDING = "Pending"
    RUNNING = "Running"
    COMPLETED = "Completed"
    CANCELLED = "Cancelled"
    FAILED = "Failed"


class ScheduleType(str, enum.Enum):
    NOW = "now"
    LATER = "later"


class Campaign(Base):
    __tablename__ = "campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    department: Mapped[str] = mapped_column(String(120), nullable=False)
    interface_type: Mapped[str] = mapped_column(String(10), nullable=False, default="OBD")
    sender_id: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    primary_charging_unit: Mapped[str | None] = mapped_column(String(120), nullable=True)
    secondary_charging_unit: Mapped[str | None] = mapped_column(String(120), nullable=True)
    location: Mapped[str | None] = mapped_column(String(255), nullable=True)
    message_text: Mapped[str | None] = mapped_column(Text, nullable=True)
    schedule_type: Mapped[str] = mapped_column(String(10), nullable=False, default="now")
    scheduled_time: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    retry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=3)
    language: Mapped[str] = mapped_column(String(40), nullable=False, default="English")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Draft", index=True)
    audio_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    audience_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    audience_size: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    records: Mapped[list["CampaignRecord"]] = relationship(
        "CampaignRecord", back_populates="campaign", cascade="all, delete-orphan"
    )

    @property
    def total_records(self) -> int:
        return len(self.records) if self.records else self.audience_size


class CampaignRecord(Base):
    __tablename__ = "campaign_records"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    campaign_id: Mapped[int] = mapped_column(
        ForeignKey("campaigns.id", ondelete="CASCADE"), nullable=False, index=True
    )
    phone_number: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    duration: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    programme_unit: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    location_name: Mapped[str | None] = mapped_column(String(120), nullable=True, index=True)
    location_lat_long: Mapped[str | None] = mapped_column(String(60), nullable=True)
    interface_type: Mapped[str] = mapped_column(String(10), nullable=False, index=True)
    sender_id: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    record_date: Mapped[datetime.date] = mapped_column(Date, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    campaign: Mapped["Campaign"] = relationship("Campaign", back_populates="records")

    __table_args__ = (
        Index("ix_records_campaign_status", "campaign_id", "status"),
        Index("ix_records_date_programme", "record_date", "programme_unit"),
    )


class AnalyticsSummary(Base):
    """Persisted daily aggregate used to accelerate KPI / chart queries."""

    __tablename__ = "analytics_summary"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    summary_date: Mapped[datetime.date] = mapped_column(Date, nullable=False, unique=True, index=True)
    interface_type: Mapped[str] = mapped_column(String(10), nullable=False, default="ALL")
    total_records: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    delivered: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    answered: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    busy: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    no_answer: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    congestion: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    unavailable: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    avg_duration: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now()
    )


class SenderID(Base):
    __tablename__ = "sender_ids"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(60), unique=True, nullable=False, index=True)
    interface_type: Mapped[str] = mapped_column(String(10), nullable=False, default="SMS")
    program_unit: Mapped[str | None] = mapped_column(String(60), nullable=True)
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class CrbtCampaign(Base):
    """A registered CRBT (Caller Ring Back Tone) campaign."""

    __tablename__ = "crbt_campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    code: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="General")
    tone_file: Mapped[str | None] = mapped_column(String(255), nullable=True)
    telco: Mapped[str] = mapped_column(String(60), nullable=False, default="Hormuud")
    audience: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    active_users: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    start_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    end_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    activated: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Active", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    @property
    def success_rate(self) -> float:
        if not self.audience:
            return 0.0
        return round((self.active_users / self.audience) * 100, 1)



class SurveyCampaign(Base):
    """A themed M-Survey campaign with YES/NO responses and out-of-number stats."""

    __tablename__ = "survey_campaigns"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False, index=True)
    theme: Mapped[str] = mapped_column(String(60), nullable=False, index=True)
    channel: Mapped[str] = mapped_column(String(10), nullable=False, default="IVR")
    reached: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    yes_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    no_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    no_answer: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    busy: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    declined: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    failed: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Running", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    @property
    def answered(self) -> int:
        return self.yes_count + self.no_count

    @property
    def out_of_number(self) -> int:
        return self.no_answer + self.busy + self.declined + self.failed


class Integration(Base):
    __tablename__ = "integrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String(80), unique=True, nullable=False)
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="Data Collection")
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="healthy")
    endpoint: Mapped[str | None] = mapped_column(String(255), nullable=True)
    last_sync: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)


class ActivityLog(Base):
    __tablename__ = "activity_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    actor: Mapped[str] = mapped_column(String(80), nullable=False, default="AM")
    action: Mapped[str] = mapped_column(String(120), nullable=False)
    target: Mapped[str | None] = mapped_column(String(255), nullable=True)
    category: Mapped[str] = mapped_column(String(60), nullable=False, default="campaign")
    level: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)


class Notification(Base):
    __tablename__ = "notifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    body: Mapped[str | None] = mapped_column(Text, nullable=True)
    level: Mapped[str] = mapped_column(String(20), nullable=False, default="info")
    is_read: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)


class CallerIdServiceConfig(Base):
    """Backend-owned configuration for the Corporate Verified Caller ID service."""

    __tablename__ = "caller_id_service_config"

    key: Mapped[str] = mapped_column(String(80), primary_key=True)
    value: Mapped[dict] = mapped_column(JSON, nullable=False)


class CorporateCallerIdRegistration(Base):
    """A corporate Verified Caller ID subscription registration."""

    __tablename__ = "corporate_caller_id_registrations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    reference: Mapped[str] = mapped_column(String(30), unique=True, nullable=False, index=True)
    charging_method: Mapped[str] = mapped_column(String(80), nullable=False)
    offer_code: Mapped[str] = mapped_column(String(80), nullable=False)
    offer_label: Mapped[str] = mapped_column(String(160), nullable=False)
    notification_start_time: Mapped[str] = mapped_column(String(5), nullable=False)
    notification_end_time: Mapped[str] = mapped_column(String(5), nullable=False)
    charging_option: Mapped[str] = mapped_column(String(80), nullable=False)
    charging_option_label: Mapped[str] = mapped_column(String(160), nullable=False)
    admin_number: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    company_name: Mapped[str] = mapped_column(String(255), nullable=False)
    status_message: Mapped[str] = mapped_column(Text, nullable=False)
    upload_file_name: Mapped[str] = mapped_column(String(255), nullable=False)
    upload_file_path: Mapped[str | None] = mapped_column(String(500), nullable=True)
    numbers_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    charge_amount: Mapped[float | None] = mapped_column(Float, nullable=True)
    charge_currency: Mapped[str | None] = mapped_column(String(10), nullable=True)
    renewal_cycle_days: Mapped[int | None] = mapped_column(Integer, nullable=True)
    auto_renew: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    next_renewal_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="Pending", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), index=True)

    numbers: Mapped[list["CorporateCallerIdNumber"]] = relationship(
        "CorporateCallerIdNumber", back_populates="registration", cascade="all, delete-orphan"
    )


class CorporateCallerIdNumber(Base):
    """An individual number included in a corporate Caller ID registration."""

    __tablename__ = "corporate_caller_id_numbers"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    registration_id: Mapped[int] = mapped_column(
        ForeignKey("corporate_caller_id_registrations.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    phone_number: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    name: Mapped[str | None] = mapped_column(String(255), nullable=True)
    calleridname: Mapped[str | None] = mapped_column(String(255), nullable=True)

    registration: Mapped["CorporateCallerIdRegistration"] = relationship(
        "CorporateCallerIdRegistration", back_populates="numbers"
    )
