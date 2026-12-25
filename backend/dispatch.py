"""Dang ky toan bo topic MQTT voi handler tuong ung."""

from __future__ import annotations

import logging

from . import topics as T
from .context import AppContext
from .database import session_scope
from .handlers import classroom, garden, parking, pool, system
from .mqtt_bus import MQTTBus

log = logging.getLogger("campus.dispatch")


def register_handlers(bus: MQTTBus, ctx: AppContext) -> None:
    """Gan handler cho tung topic. Moi handler duoc goi trong 1 session DB rieng."""

    def _fast_forward(topic: str, data: dict) -> None:
        """Chay ngay trong luong MQTT (truoc khi xep hang doi DB): day su kien
        realtime len web tuc thi cho cac telemetry/trang thai chinh."""
        if topic.startswith("campus/nodes/") and topic.endswith("/status"):
            system.fast_node_status(ctx, topic, data)
        elif topic == T.GARDEN_DATA:
            garden.fast_garden_reading(ctx, data)
        elif topic == T.POOL_SHOWER:
            pool.fast_pool_shower(ctx, data)
        elif topic.startswith("campus/classroom/") and topic.endswith("/data"):
            classroom.fast_classroom_update(ctx, topic, data)
        elif topic == T.PARKING_LCD:
            parking.fast_parking_lcd(ctx, data)
        elif topic == T.PARKING_CARDS:
            parking.fast_parking_cards(ctx, data)
        elif topic == T.PARKING_ACK:
            parking.fast_parking_ack(ctx, data)
        elif topic == T.PARKING_CONFIG:
            parking.fast_parking_config(ctx, data)
        elif topic == T.PARKING_TELEMETRY:
            parking.fast_parking_telemetry(ctx, data)

    bus.fast_forward = _fast_forward

    # ---------------- Smart Parking ----------------
    def _entry(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_event(ctx, db, data, "entry")

    def _exit(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_event(ctx, db, data, "exit")

    def _parking_alert(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_alert(ctx, db, data)

    def _parking_register(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_register(ctx, db, data)

    def _parking_lcd(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_lcd(ctx, db, data)

    def _parking_cards(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_cards(ctx, db, data)

    def _parking_ack(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_ack(ctx, db, data)

    def _parking_config(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_config(ctx, db, data)

    def _parking_telemetry(topic: str, data: dict) -> None:
        with session_scope() as db:
            parking.handle_parking_telemetry(ctx, db, data)

    # ---------------- Smart Swimming Pool ----------------
    def _pool_entry(topic: str, data: dict) -> None:
        with session_scope() as db:
            pool.handle_pool_entry(ctx, db, data)

    def _pool_shower(topic: str, data: dict) -> None:
        with session_scope() as db:
            pool.handle_pool_shower(ctx, db, data)

    def _pool_alert(topic: str, data: dict) -> None:
        with session_scope() as db:
            pool.handle_pool_alert(ctx, db, data)

    def _pool_register(topic: str, data: dict) -> None:
        with session_scope() as db:
            pool.handle_pool_register(ctx, db, data)

    # ---------------- Smart Garden ----------------
    def _garden_data(topic: str, data: dict) -> None:
        with session_scope() as db:
            garden.handle_garden_data(ctx, db, data)

    def _garden_ack(topic: str, data: dict) -> None:
        with session_scope() as db:
            garden.handle_garden_ack(ctx, db, data)

    def _garden_alert(topic: str, data: dict) -> None:
        with session_scope() as db:
            garden.handle_garden_alert(ctx, db, data)

    def _garden_register(topic: str, data: dict) -> None:
        with session_scope() as db:
            garden.handle_garden_register(ctx, db, data)

    # ---------------- Smart Classroom ----------------
    def _classroom_data(topic: str, data: dict) -> None:
        with session_scope() as db:
            classroom.handle_classroom_data(ctx, db, topic, data)

    def _classroom_ack(topic: str, data: dict) -> None:
        with session_scope() as db:
            classroom.handle_classroom_ack(ctx, db, topic, data)

    # ---------------- Master / System ----------------
    def _node_status(topic: str, data: dict) -> None:
        with session_scope() as db:
            system.handle_node_status(ctx, db, topic, data)

    def _master_status(topic: str, data: dict) -> None:
        with session_scope() as db:
            system.handle_master_status(ctx, db, data)

    def _control(topic: str, data: dict) -> None:
        with session_scope() as db:
            system.handle_control_command(ctx, db, data)

    def _register(topic: str, data: dict) -> None:
        with session_scope() as db:
            system.handle_register(ctx, db, data)

    def _system_alert(topic: str, data: dict) -> None:
        with session_scope() as db:
            system.handle_system_alert(ctx, db, data)

    mapping: dict[str, object] = {
        T.PARKING_ENTRY: _entry,
        T.PARKING_EXIT: _exit,
        T.PARKING_ALERT: _parking_alert,
        T.PARKING_LCD: _parking_lcd,
        T.PARKING_CARDS: _parking_cards,
        T.PARKING_ACK: _parking_ack,
        T.PARKING_CONFIG: _parking_config,
        T.PARKING_TELEMETRY: _parking_telemetry,
        T.PARKING_REGISTER: _parking_register,
        T.POOL_ENTRY: _pool_entry,
        T.POOL_SHOWER: _pool_shower,
        T.POOL_ALERT: _pool_alert,
        T.POOL_REGISTER: _pool_register,
        T.GARDEN_DATA: _garden_data,
        T.GARDEN_ACK: _garden_ack,
        T.GARDEN_ALERT: _garden_alert,
        T.GARDEN_REGISTER: _garden_register,
        T.SYSTEM_STATUS: _master_status,
        T.SYSTEM_ALERT: _system_alert,
        T.NODES_STATUS: _node_status,
        T.CLASSROOM_DATA: _classroom_data,
        T.CLASSROOM_ACK: _classroom_ack,
        # Node mo rong (ngoai 3 phan he chinh) - handler chung
        T.EXPANSION_REGISTER: _register,
    }

    for topic, handler in mapping.items():
        bus.register(topic, handler)

    # Topic tong quat cho lenh Master (dashboard / node) gui len
    bus.register(T.CONTROL, _control)

    log.info("Da dang ky %d MQTT topic handler", len(bus._handlers))
