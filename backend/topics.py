"""Cau hinh tap MQTT Topics - Smart Campus AIoT OS."""

from __future__ import annotations

# --- Smart Parking ---------------------------------------------------------
PARKING_ENTRY = "campus/parking/entry"
PARKING_EXIT = "campus/parking/exit"
PARKING_ALERT = "campus/parking/alert"
PARKING_LCD = "campus/parking/lcd"
PARKING_CARDS = "campus/parking/cards"
PARKING_ACK = "campus/parking/ack"
PARKING_CONFIG = "campus/parking/config"
PARKING_TELEMETRY = "campus/parking/telemetry"

# --- Smart Swimming Pool ---------------------------------------------------
POOL_REGISTER = "campus/pool/register"
POOL_ENTRY = "campus/pool/entry"
POOL_SHOWER = "campus/pool/shower"
POOL_ALERT = "campus/pool/alert"

# --- Smart Garden ----------------------------------------------------------
GARDEN_DATA = "campus/garden/data"
GARDEN_ALERT = "campus/garden/alert"
GARDEN_ACK = "campus/garden/ack"

# --- Smart Classroom -------------------------------------------------------
CLASSROOM_DATA = "campus/classroom/+/data"
CLASSROOM_DISPLAY = "campus/classroom/+/display"
CLASSROOM_ACK = "campus/classroom/+/ack"

# --- Master Control --------------------------------------------------------
CONTROL = "campus/control"
SYSTEM_STATUS = "campus/system/status"
SYSTEM_ALERT = "campus/system/alert"
NODES_STATUS = "campus/nodes/+/status"

# --- Topic dang ky node moi ------------------------------------------------
PARKING_REGISTER = "campus/parking/register"
GARDEN_REGISTER = "campus/garden/register"
EXPANSION_REGISTER = "campus/expansion/register"

REGISTER_TOPICS: list[str] = [
    PARKING_REGISTER,
    POOL_REGISTER,
    GARDEN_REGISTER,
    EXPANSION_REGISTER,
]

SUBSCRIBE_ALL = "campus/#"

SUBSCRIBE_TOPICS: list[str] = [
    PARKING_ENTRY,
    PARKING_EXIT,
    PARKING_ALERT,
    PARKING_LCD,
    PARKING_CARDS,
    PARKING_ACK,
    PARKING_CONFIG,
    PARKING_TELEMETRY,
    POOL_ENTRY,
    POOL_SHOWER,
    POOL_ALERT,
    GARDEN_DATA,
    GARDEN_ACK,
    GARDEN_ALERT,
    CONTROL,
    SYSTEM_STATUS,
    SYSTEM_ALERT,
    NODES_STATUS,
    CLASSROOM_DATA,
    CLASSROOM_ACK,
] + REGISTER_TOPICS


def control_topic(node_id: str) -> str:
    return f"campus/control/{node_id}"


def node_status_topic(node_id: str) -> str:
    return f"campus/nodes/{node_id}/status"


def classroom_data_topic(room_id: str) -> str:
    return f"campus/classroom/{room_id.strip().lower()}/data"


def classroom_display_topic(room_id: str) -> str:
    return f"campus/classroom/{room_id.strip().lower()}/display"


def classroom_ack_topic(room_id: str) -> str:
    return f"campus/classroom/{room_id.strip().lower()}/ack"
