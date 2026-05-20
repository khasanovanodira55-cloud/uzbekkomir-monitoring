from datetime import datetime, date, time
from typing import Optional
from uuid import UUID, uuid4
import enum

from sqlalchemy import (
    String, Integer, BigInteger, Boolean, Text, ForeignKey, Numeric,
    DateTime, Date, Time, Enum as SAEnum, Float, JSON
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import UUID as PGUUID, JSONB

from .database import Base


class UserRole(str, enum.Enum):
    admin = "admin"
    operator = "operator"
    viewer = "viewer"


class CameraStatus(str, enum.Enum):
    online = "online"
    offline = "offline"
    error = "error"
    disabled = "disabled"


class VehicleKind(str, enum.Enum):
    truck = "truck"
    wagon = "wagon"
    car = "car"
    bus = "bus"
    unknown = "unknown"


class Direction(str, enum.Enum):
    in_ = "in"
    out = "out"
    unknown = "unknown"


class ShiftType(str, enum.Enum):
    day = "day"
    night = "night"


class User(Base):
    __tablename__ = "users"

    id: Mapped[UUID] = mapped_column(PGUUID(as_uuid=True), primary_key=True, default=uuid4)
    email: Mapped[str] = mapped_column(String(255), unique=True, nullable=False, index=True)
    full_name: Mapped[str] = mapped_column(String(255), nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    role: Mapped[UserRole] = mapped_column(
        SAEnum(UserRole, name="user_role", create_type=False),
        default=UserRole.viewer, nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_login_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class MiningSection(Base):
    __tablename__ = "mining_sections"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    code: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text)
    location: Mapped[Optional[str]] = mapped_column(String(255))
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    cameras: Mapped[list["Camera"]] = relationship(back_populates="section")
    vehicles: Mapped[list["Vehicle"]] = relationship(back_populates="section")


class Camera(Base):
    __tablename__ = "cameras"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(255), nullable=False)
    source: Mapped[str] = mapped_column(Text, nullable=False)
    section_id: Mapped[Optional[int]] = mapped_column(ForeignKey("mining_sections.id", ondelete="SET NULL"))
    location: Mapped[Optional[str]] = mapped_column(String(255))
    status: Mapped[CameraStatus] = mapped_column(
        SAEnum(CameraStatus, name="camera_status", create_type=False),
        default=CameraStatus.offline, nullable=False
    )
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(DateTime(timezone=True))
    fps: Mapped[Optional[int]] = mapped_column(Integer)
    resolution: Mapped[Optional[str]] = mapped_column(String(32))
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    section: Mapped[Optional[MiningSection]] = relationship(back_populates="cameras")


class Vehicle(Base):
    __tablename__ = "vehicles"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    plate_number: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    kind: Mapped[VehicleKind] = mapped_column(
        SAEnum(VehicleKind, name="vehicle_kind", create_type=False),
        default=VehicleKind.unknown, nullable=False
    )
    owner_name: Mapped[Optional[str]] = mapped_column(String(255))
    section_id: Mapped[Optional[int]] = mapped_column(ForeignKey("mining_sections.id", ondelete="SET NULL"))
    capacity_kg: Mapped[Optional[int]] = mapped_column(Integer)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)

    section: Mapped[Optional[MiningSection]] = relationship(back_populates="vehicles")


class WagonRecord(Base):
    __tablename__ = "wagon_records"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    vehicle_id: Mapped[Optional[int]] = mapped_column(ForeignKey("vehicles.id", ondelete="SET NULL"))
    plate_number: Mapped[Optional[str]] = mapped_column(String(32))
    section_id: Mapped[Optional[int]] = mapped_column(ForeignKey("mining_sections.id", ondelete="SET NULL"))
    direction: Mapped[Direction] = mapped_column(
        SAEnum(Direction, name="direction", create_type=False),
        default=Direction.unknown, nullable=False
    )
    weight_kg: Mapped[Optional[float]] = mapped_column(Numeric(10, 2))
    cargo_type: Mapped[Optional[str]] = mapped_column(String(64))
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class WeighRecord(Base):
    """Yagona o'lchov yozuvi — vagon yoki yuk mashinasi tarozixonadan o'tganda
    yaratiladi. Smena bo'yicha takroriy chaqiruvni ham aniqlaydi."""
    __tablename__ = "weigh_records"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    detection_id: Mapped[Optional[int]] = mapped_column(ForeignKey("detections.id", ondelete="SET NULL"))
    vehicle_id: Mapped[Optional[int]] = mapped_column(ForeignKey("vehicles.id", ondelete="SET NULL"))
    plate_number: Mapped[Optional[str]] = mapped_column(String(32), index=True)
    vehicle_kind: Mapped[VehicleKind] = mapped_column(
        SAEnum(VehicleKind, name="vehicle_kind", create_type=False),
        default=VehicleKind.unknown, nullable=False,
    )
    section_id: Mapped[Optional[int]] = mapped_column(ForeignKey("mining_sections.id", ondelete="SET NULL"))
    shift_id: Mapped[Optional[int]] = mapped_column(ForeignKey("work_shifts.id", ondelete="SET NULL"))
    is_repeat: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    repeat_count: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class Detection(Base):
    __tablename__ = "detections"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    camera_id: Mapped[int] = mapped_column(ForeignKey("cameras.id", ondelete="CASCADE"), nullable=False)
    track_id: Mapped[Optional[int]] = mapped_column(Integer)
    class_name: Mapped[str] = mapped_column(String(32), nullable=False)
    confidence: Mapped[float] = mapped_column(Float, nullable=False)
    bbox_x: Mapped[int] = mapped_column(Integer, nullable=False)
    bbox_y: Mapped[int] = mapped_column(Integer, nullable=False)
    bbox_w: Mapped[int] = mapped_column(Integer, nullable=False)
    bbox_h: Mapped[int] = mapped_column(Integer, nullable=False)
    plate_text: Mapped[Optional[str]] = mapped_column(String(64), index=True)
    plate_conf: Mapped[Optional[float]] = mapped_column(Float)
    vehicle_id: Mapped[Optional[int]] = mapped_column(ForeignKey("vehicles.id", ondelete="SET NULL"))
    image_path: Mapped[Optional[str]] = mapped_column(Text)
    detected_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)


class LogEntry(Base):
    __tablename__ = "logs"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    level: Mapped[str] = mapped_column(String(16), nullable=False)
    source: Mapped[str] = mapped_column(String(64), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    meta: Mapped[Optional[dict]] = mapped_column(JSONB)
    user_id: Mapped[Optional[UUID]] = mapped_column(PGUUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)


class AnalyticsDaily(Base):
    __tablename__ = "analytics_daily"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)
    section_id: Mapped[Optional[int]] = mapped_column(ForeignKey("mining_sections.id", ondelete="SET NULL"))
    camera_id: Mapped[Optional[int]] = mapped_column(ForeignKey("cameras.id", ondelete="SET NULL"))
    day: Mapped[date] = mapped_column(Date, nullable=False)
    total_vehicles: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_trucks: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_wagons: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    total_weight_kg: Mapped[float] = mapped_column(Numeric(14, 2), default=0, nullable=False)


class WorkShift(Base):
    """Smenalar — Kunduzgi / Kechki ish vaqti.
    Misol:
      Kunduzgi: 08:00 - 20:00
      Kechki:   20:00 - 08:00 (keyingi kunga o'tadi)
    """
    __tablename__ = "work_shifts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(64), nullable=False)
    shift_type: Mapped[ShiftType] = mapped_column(
        SAEnum(ShiftType, name="shift_type", create_type=False),
        nullable=False
    )
    start_time: Mapped[time] = mapped_column(Time, nullable=False)
    end_time: Mapped[time] = mapped_column(Time, nullable=False)
    is_active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
