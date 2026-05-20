from datetime import datetime, date, time
from typing import Optional, List
from uuid import UUID
from pydantic import BaseModel, EmailStr, Field, ConfigDict


# ---------- Auth ----------
class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenPair(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"


class TokenPayload(BaseModel):
    sub: str
    role: str
    exp: int


# ---------- Users ----------
class UserCreate(BaseModel):
    email: EmailStr
    full_name: str
    password: str = Field(min_length=6)
    role: str = "viewer"


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    email: EmailStr
    full_name: str
    role: str
    is_active: bool
    last_login_at: Optional[datetime] = None
    created_at: datetime


# ---------- Sections ----------
class SectionCreate(BaseModel):
    code: str
    name: str
    description: Optional[str] = None
    location: Optional[str] = None


class SectionUpdate(BaseModel):
    code: Optional[str] = None
    name: Optional[str] = None
    description: Optional[str] = None
    location: Optional[str] = None
    is_active: Optional[bool] = None


class SectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    code: str
    name: str
    description: Optional[str] = None
    location: Optional[str] = None
    is_active: bool


# ---------- Cameras ----------
class CameraCreate(BaseModel):
    name: str
    source: str
    section_id: Optional[int] = None
    location: Optional[str] = None
    notes: Optional[str] = None


class CameraUpdate(BaseModel):
    name: Optional[str] = None
    source: Optional[str] = None
    section_id: Optional[int] = None
    location: Optional[str] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class CameraOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    source: str
    section_id: Optional[int] = None
    location: Optional[str] = None
    status: str
    is_active: bool
    last_seen_at: Optional[datetime] = None
    fps: Optional[int] = None
    resolution: Optional[str] = None


class CameraHeartbeat(BaseModel):
    status: str
    fps: Optional[int] = None
    resolution: Optional[str] = None


# ---------- Work Shifts ----------
class WorkShiftCreate(BaseModel):
    name: str
    shift_type: str = Field(pattern="^(day|night)$")
    start_time: time
    end_time: time
    notes: Optional[str] = None


class WorkShiftUpdate(BaseModel):
    name: Optional[str] = None
    shift_type: Optional[str] = Field(default=None, pattern="^(day|night)$")
    start_time: Optional[time] = None
    end_time: Optional[time] = None
    is_active: Optional[bool] = None
    notes: Optional[str] = None


class WorkShiftOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str
    shift_type: str
    start_time: time
    end_time: time
    is_active: bool
    notes: Optional[str] = None
    created_at: datetime
    updated_at: datetime


# ---------- Vehicles ----------
class VehicleCreate(BaseModel):
    plate_number: str
    kind: str = "unknown"
    owner_name: Optional[str] = None
    section_id: Optional[int] = None
    capacity_kg: Optional[int] = None
    notes: Optional[str] = None


class VehicleUpdate(BaseModel):
    plate_number: Optional[str] = None
    kind: Optional[str] = None
    owner_name: Optional[str] = None
    section_id: Optional[int] = None
    capacity_kg: Optional[int] = None
    notes: Optional[str] = None
    is_active: Optional[bool] = None


class VehicleOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    plate_number: str
    kind: str
    owner_name: Optional[str] = None
    section_id: Optional[int] = None
    capacity_kg: Optional[int] = None
    is_active: bool


# ---------- Detections (from AI service) ----------
class DetectionIn(BaseModel):
    camera_id: int
    track_id: Optional[int] = None
    class_name: str
    confidence: float
    bbox_x: int
    bbox_y: int
    bbox_w: int
    bbox_h: int
    plate_text: Optional[str] = None
    plate_conf: Optional[float] = None
    image_path: Optional[str] = None
    detected_at: Optional[datetime] = None


class DetectionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    camera_id: int
    track_id: Optional[int] = None
    class_name: str
    confidence: float
    bbox_x: int
    bbox_y: int
    bbox_w: int
    bbox_h: int
    plate_text: Optional[str] = None
    plate_conf: Optional[float] = None
    vehicle_id: Optional[int] = None
    detected_at: datetime


# ---------- Weigh Records (one row per pass-through) ----------
class WeighRecordOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    detection_id: Optional[int] = None
    vehicle_id: Optional[int] = None
    plate_number: Optional[str] = None
    vehicle_kind: str
    section_id: Optional[int] = None
    shift_id: Optional[int] = None
    is_repeat: bool
    repeat_count: int
    detected_at: datetime


# ---------- Live detection feed (frontend uses this for the dashboard) ----------
class LiveDetectionEvent(BaseModel):
    """Augmented detection sent over WS — includes is_repeat / repeat_count
    which the simple Detection row does not carry."""
    id: int
    camera_id: int
    track_id: Optional[int] = None
    class_name: str
    confidence: float
    plate_text: Optional[str] = None
    plate_conf: Optional[float] = None
    vehicle_id: Optional[int] = None
    vehicle_kind: Optional[str] = None
    section_id: Optional[int] = None
    section_name: Optional[str] = None
    shift_id: Optional[int] = None
    shift_name: Optional[str] = None
    is_repeat: bool = False
    repeat_count: int = 1
    detected_at: datetime


# ---------- Analytics ----------
class StatsOverview(BaseModel):
    total_vehicles_today: int        # jami noyob mashinalar (track_id bo'yicha)
    total_trucks_today: int          # yuk mashinalari
    total_cars_today: int            # yengil mashinalar
    total_wagons_today: int          # vagonlar
    total_detections_today: int      # jami YOLO aniqlashlari
    online_cameras: int
    total_cameras: int
    repeats_today: int = 0           # bir smenada takrorlangan kelishlar


class HourlyPoint(BaseModel):
    hour: int
    count: int


class DailyPoint(BaseModel):
    day: date
    count: int


class SectionStat(BaseModel):
    section_id: Optional[int]
    section_name: Optional[str]
    count: int
