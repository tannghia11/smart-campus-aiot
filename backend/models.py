"""Mo hinh ORM - Co so du lieu Smart Campus AIoT (MySQL).

Bang chinh:
    auth_accounts, users, parking_logs, swimming_pool_logs, shower_system_logs,
    garden_logs, alerts, system_settings
Bang mo rong:
    nodes, garden_nodes, classroom_states, control_commands
"""

from __future__ import annotations

from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    JSON,
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


# --------------------------------------------------------------------------
# 1. auth_accounts - Tai khoan dang nhap JWT va phan quyen
# --------------------------------------------------------------------------
class AuthAccount(Base):
    __tablename__ = "auth_accounts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    # admin | staff | student
    role: Mapped[str] = mapped_column(String(16), default="student", index=True)
    # active | blocked
    status: Mapped[str] = mapped_column(String(16), default="active", index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# 2. users - Thong tin nguoi dung (SV / GV / NV / Khach)
# --------------------------------------------------------------------------
class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_code: Mapped[str] = mapped_column(String(32), unique=True, index=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    user_type: Mapped[str] = mapped_column(String(20), default="student", index=True)
    # student | teacher | staff | visitor
    rfid_uid: Mapped[str | None] = mapped_column(String(32), unique=True, index=True)
    plate_number: Mapped[str | None] = mapped_column(String(16), index=True)
    balance: Mapped[Decimal] = mapped_column(Numeric(14, 2), default=Decimal("0.00"))
    phone: Mapped[str | None] = mapped_column(String(20))
    email: Mapped[str | None] = mapped_column(String(120))
    department: Mapped[str | None] = mapped_column(String(100), index=True)
    face_image: Mapped[str | None] = mapped_column(String(255))
    # active | blocked
    status: Mapped[str] = mapped_column(String(16), default="active", index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )

    parking_logs: Mapped[list["ParkingLog"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )
    pool_logs: Mapped[list["SwimmingPoolLog"]] = relationship(
        back_populates="user", cascade="all, delete-orphan"
    )


# --------------------------------------------------------------------------
# 3. parking_logs - Lich su xe ra vao
# --------------------------------------------------------------------------
class ParkingLog(Base):
    __tablename__ = "parking_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    node_id: Mapped[str] = mapped_column(String(32), default="parking-01", index=True)
    rfid_uid: Mapped[str | None] = mapped_column(String(32), index=True)
    plate_number: Mapped[str | None] = mapped_column(String(16), index=True)
    user_type: Mapped[str | None] = mapped_column(String(20))
    event: Mapped[str] = mapped_column(String(10), index=True)  # entry | exit
    event_time: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    entry_time: Mapped[datetime | None] = mapped_column(DateTime)
    exit_time: Mapped[datetime | None] = mapped_column(DateTime)
    duration_minutes: Mapped[int | None] = mapped_column(Integer)
    fee: Mapped[Decimal] = mapped_column(Numeric(12, 2), default=Decimal("0.00"))
    # open | closed | denied
    barrier_status: Mapped[str] = mapped_column(String(10), default="open")
    # granted | denied
    auth_result: Mapped[str] = mapped_column(String(10), index=True)
    # rfid_only | plate_only | rfid_and_plate | unknown
    match_type: Mapped[str] = mapped_column(String(20), default="rfid_only")
    face_recognized: Mapped[str | None] = mapped_column(String(64))
    image_path: Mapped[str | None] = mapped_column(String(255))
    note: Mapped[str | None] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    user: Mapped["User | None"] = relationship(back_populates="parking_logs")

    __table_args__ = (
        Index("ix_parking_plate_event", "plate_number", "event"),
        Index("ix_parking_time_event", "event_time", "event"),
    )


# --------------------------------------------------------------------------
# 4. swimming_pool_logs - Lich su do chieu cao / mo cua ho boi
# --------------------------------------------------------------------------
class SwimmingPoolLog(Base):
    __tablename__ = "swimming_pool_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(String(32), default="pool-01", index=True)
    user_id: Mapped[int | None] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True
    )
    height_cm: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    # small | large
    pool_type: Mapped[str] = mapped_column(String(10), index=True)
    min_required_cm: Mapped[Decimal] = mapped_column(Numeric(5, 2), nullable=False)
    # granted | denied_height
    access_result: Mapped[str] = mapped_column(String(16), index=True)
    # open | closed
    gate_status: Mapped[str] = mapped_column(String(10), default="closed")
    note: Mapped[str | None] = mapped_column(String(255))
    recorded_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    user: Mapped["User | None"] = relationship(back_populates="pool_logs")

    __table_args__ = (Index("ix_pool_node_time", "node_id", "recorded_at"),)


# --------------------------------------------------------------------------
# 5. shower_system_logs - Cam bien nguoi va van phun tam trang
# --------------------------------------------------------------------------
class ShowerSystemLog(Base):
    __tablename__ = "shower_system_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(String(32), default="pool-01", index=True)
    person_detected: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    # on | off
    sprayer_state: Mapped[str] = mapped_column(String(6), default="off", index=True)
    # auto | manual
    trigger_mode: Mapped[str] = mapped_column(String(10), default="auto")
    recorded_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    __table_args__ = (Index("ix_shower_node_time", "node_id", "recorded_at"),)


# --------------------------------------------------------------------------
# 6. system_settings - Nguong co the chinh tu Dashboard
# --------------------------------------------------------------------------
class SystemSetting(Base):
    __tablename__ = "system_settings"

    setting_key: Mapped[str] = mapped_column(String(64), primary_key=True)
    setting_value: Mapped[str] = mapped_column(String(64), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# 7. garden_logs - Du lieu moi truong
# --------------------------------------------------------------------------
class GardenLog(Base):
    __tablename__ = "garden_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(String(32), default="garden-01", index=True)
    soil_moisture: Mapped[float | None] = mapped_column(Numeric(6, 2))
    temperature: Mapped[float | None] = mapped_column(Numeric(6, 2))
    humidity: Mapped[float | None] = mapped_column(Numeric(6, 2))
    light_intensity: Mapped[float | None] = mapped_column(Numeric(8, 2))
    water_level: Mapped[float | None] = mapped_column(Numeric(6, 2))
    # auto | manual | off
    pump_mode: Mapped[str | None] = mapped_column(String(12))
    pump_state: Mapped[str] = mapped_column(String(6), default="off", index=True)
    # Cam bien hong ngoai LM393 + man hinh LCD 16x2 tren node
    ir_detected: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    # Quat thong gio (firmware garden v1.2.1+): on/off + ly do (auto|manual)
    fan_state: Mapped[str | None] = mapped_column(String(6), nullable=True)
    fan_reason: Mapped[str | None] = mapped_column(String(12), nullable=True)
    lcd_line1: Mapped[str | None] = mapped_column(String(24))
    lcd_line2: Mapped[str | None] = mapped_column(String(24))
    lcd_page: Mapped[int | None] = mapped_column(Integer, nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime, index=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )

    __table_args__ = (Index("ix_garden_node_time", "node_id", "recorded_at"),)


# --------------------------------------------------------------------------
# 8. alerts - Danh sach canh bao
# --------------------------------------------------------------------------
class Alert(Base):
    __tablename__ = "alerts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str | None] = mapped_column(String(32), index=True)
    # parking | pool | garden | system
    subsystem: Mapped[str] = mapped_column(String(20), index=True)
    # info | warning | critical
    level: Mapped[str] = mapped_column(String(10), default="info", index=True)
    code: Mapped[str] = mapped_column(String(50), index=True)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSON)
    acknowledged: Mapped[bool] = mapped_column(Boolean, default=False, index=True)
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime)
    acknowledged_by: Mapped[str | None] = mapped_column(String(64))
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), index=True, nullable=False
    )


# ==========================================================================
# Bang mo rong
# ==========================================================================


# --------------------------------------------------------------------------
# nodes - Registry + trang thai thiet bi (heartbeat)
# --------------------------------------------------------------------------
class Node(Base):
    __tablename__ = "nodes"

    node_id: Mapped[str] = mapped_column(String(32), primary_key=True)
    name: Mapped[str] = mapped_column(String(80), nullable=False)
    # parking | pool | garden | master | expansion
    role: Mapped[str] = mapped_column(String(20), index=True)
    location: Mapped[str | None] = mapped_column(String(80))
    firmware: Mapped[str | None] = mapped_column(String(32))
    ip_address: Mapped[str | None] = mapped_column(String(45))
    mac_address: Mapped[str | None] = mapped_column(String(23))
    rssi: Mapped[int | None] = mapped_column(Integer)
    # online | offline
    status: Mapped[str] = mapped_column(String(10), default="offline", index=True)
    uptime_seconds: Mapped[int | None] = mapped_column(Integer)
    free_heap: Mapped[int | None] = mapped_column(Integer)
    last_seen: Mapped[datetime | None] = mapped_column(DateTime, index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# classroom_states - Trang thai hien tai cua phong hoc (OLED + Dashboard)
# --------------------------------------------------------------------------
class ClassroomState(Base):
    __tablename__ = "classroom_states"

    room_id: Mapped[str] = mapped_column(String(16), primary_key=True)
    node_id: Mapped[str] = mapped_column(String(32), default="classroom_a101", index=True)
    room_name: Mapped[str | None] = mapped_column(String(80))
    # WAITING | IN_CLASS | BREAK | EMPTY | MAINTENANCE | OFFLINE
    status: Mapped[str] = mapped_column(String(20), default="WAITING", index=True)
    subject: Mapped[str | None] = mapped_column(String(80))
    teacher: Mapped[str | None] = mapped_column(String(80))
    students: Mapped[str | None] = mapped_column(String(20))
    temp: Mapped[float | None] = mapped_column(Numeric(5, 2))
    humidity: Mapped[float | None] = mapped_column(Numeric(5, 2))
    # Trang thai thiet bi node bao ve (relay 4 kenh + che do)
    light_state: Mapped[str] = mapped_column(String(6), default="off", index=True)
    fan_state: Mapped[str] = mapped_column(String(6), default="off", index=True)
    # auto | manual
    device_mode: Mapped[str] = mapped_column(String(10), default="auto")
    # Chi so chat luong khong khi tuong doi tu MQ135 (0-100, khong phai ppm)
    air_quality: Mapped[float | None] = mapped_column(Numeric(6, 2))
    # HC-SR04 (khoang cach truoc cua) + servo MG996R (trang thai cua)
    distance_cm: Mapped[float | None] = mapped_column(Numeric(6, 2))
    person_near: Mapped[bool] = mapped_column(Boolean, default=False)
    presence: Mapped[bool] = mapped_column(Boolean, default=False)
    flame_detected: Mapped[bool] = mapped_column(Boolean, default=False)
    door_state: Mapped[str] = mapped_column(String(8), default="closed", index=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# garden_nodes - Cau hinh dieu khien tuoi tu dong cho tung zone
# --------------------------------------------------------------------------
class GardenNode(Base):
    __tablename__ = "garden_nodes"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(
        String(32), ForeignKey("nodes.node_id", ondelete="CASCADE"), unique=True, index=True
    )
    zone_name: Mapped[str] = mapped_column(String(80), default="Khu vườn")
    # auto | manual
    mode: Mapped[str] = mapped_column(String(10), default="auto")
    pump_state: Mapped[str] = mapped_column(String(6), default="off")
    soil_threshold: Mapped[float] = mapped_column(Numeric(6, 2), default=30.0)
    last_watered_at: Mapped[datetime | None] = mapped_column(DateTime)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# control_commands - Nhat ky lenh Master gui xuong Node
# --------------------------------------------------------------------------
class ControlCommand(Base):
    __tablename__ = "control_commands"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    node_id: Mapped[str] = mapped_column(String(32), index=True)
    command: Mapped[str] = mapped_column(String(40), nullable=False)
    payload: Mapped[dict | None] = mapped_column(JSON)
    source: Mapped[str] = mapped_column(String(20), default="dashboard")
    # sent | ack | failed
    result: Mapped[str] = mapped_column(String(10), default="sent")
    issued_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), index=True, nullable=False
    )


# --------------------------------------------------------------------------
# 14. email_verifications - Ma OTP xac nhan email khi dang ky
# --------------------------------------------------------------------------
class EmailVerification(Base):
    __tablename__ = "email_verifications"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    email: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    code_hash: Mapped[str] = mapped_column(String(128), nullable=False)
    expires_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    attempts: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    consumed: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now(), nullable=False)


# --------------------------------------------------------------------------
# 15. parking_lcd_state - Trang thai man hinh LCD 20x4 + anh sang LDR (parking-01)
# --------------------------------------------------------------------------
class ParkingLcdState(Base):
    __tablename__ = "parking_lcd_state"

    node_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    page: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    lines: Mapped[list | None] = mapped_column(JSON, nullable=True)
    light_pct: Mapped[int | None] = mapped_column(Integer, nullable=True)
    light_ok: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    light_level: Mapped[str | None] = mapped_column(String(32), nullable=True)
    occupied: Mapped[int | None] = mapped_column(Integer, nullable=True)
    available: Mapped[int | None] = mapped_column(Integer, nullable=True)
    extras: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# 16. parking_cards_state - Danh sach the RFID da dang ky tren parking-01
# --------------------------------------------------------------------------
class ParkingCardsState(Base):
    __tablename__ = "parking_cards_state"

    node_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    pending_uid: Mapped[str | None] = mapped_column(String(32), nullable=True)
    max_cards: Mapped[int | None] = mapped_column(Integer, nullable=True)
    cards: Mapped[list | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# 17. parking_config_state - Cau hinh 5 thong so cua parking-01
# --------------------------------------------------------------------------
class ParkingConfigState(Base):
    __tablename__ = "parking_config_state"

    node_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    config: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )


# --------------------------------------------------------------------------
# 18. parking02_state - Telemetry cam bien parking-02 (nhiet do, do am, gas, lua)
# --------------------------------------------------------------------------
class Parking02State(Base):
    __tablename__ = "parking02_state"

    node_id: Mapped[str] = mapped_column(String(64), primary_key=True)
    data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime, server_default=func.now(), onupdate=func.now(), nullable=False
    )
