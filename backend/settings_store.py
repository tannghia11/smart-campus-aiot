"""Doc/ghi cac nguong co the chinh tu Dashboard trong system_settings."""

from __future__ import annotations

from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session

from .config import Settings, get_settings
from .models import SystemSetting

_CM_TO_M = {
    "pool_small_min_cm": "pool_small_min_m",
    "pool_large_min_cm": "pool_large_min_m",
}
_M_TO_CM = {value: key for key, value in _CM_TO_M.items()}
_PUBLIC_KEYS = (
    "pool_small_min_cm",
    "pool_large_min_cm",
    "garden_soil_min",
    "garden_soil_max",
)


def get_raw_setting(db: Session, key: str) -> str | None:
    """Tra ve setting_value hoac None khi bang chua ton tai/chua co key."""
    try:
        value = db.execute(
            select(SystemSetting.setting_value).where(SystemSetting.setting_key == key)
        ).scalar_one_or_none()
    except SQLAlchemyError:
        return None
    return str(value) if value is not None else None


def get_float_setting(db: Session, key: str, default: float) -> float:
    value = get_raw_setting(db, key)
    if value is None:
        return float(default)
    try:
        return float(value)
    except (TypeError, ValueError):
        return float(default)


def get_text_setting(db: Session, key: str, default: str) -> str:
    value = get_raw_setting(db, key)
    return value if value else default


def set_setting(db: Session, key: str, value: Any) -> None:
    """Upsert 1 setting; goi commit o phia ngoai khi can."""
    text = f"{value:g}" if isinstance(value, float) else str(value)
    row = db.get(SystemSetting, key)
    if row is None:
        db.add(SystemSetting(setting_key=key, setting_value=text))
    else:
        row.setting_value = text
        row.updated_at = datetime.now()


def config_defaults(settings: Settings | None = None) -> dict[str, float]:
    s = settings or get_settings()
    return {
        "pool_small_min_cm": s.pool_small_min_cm,
        "pool_large_min_cm": s.pool_large_min_cm,
        "garden_soil_min": s.garden_soil_min,
        "garden_soil_max": s.garden_soil_max,
    }


def get_public_settings(db: Session, settings: Settings | None = None) -> dict[str, float]:
    defaults = config_defaults(settings)
    return {
        key: get_float_setting(db, key, defaults[key])
        for key in _PUBLIC_KEYS
    }


def update_public_settings(
    db: Session, values: dict[str, Any], settings: Settings | None = None
) -> dict[str, float]:
    """Cap nhat mot phan cac nguong; dong bo gia tri met/cm tuong ung."""
    for key, value in values.items():
        if key not in _PUBLIC_KEYS and key not in _CM_TO_M and key not in _M_TO_CM:
            continue
        if value is None:
            continue
        number = float(value)
        set_setting(db, key, number)
        if key in _CM_TO_M:
            set_setting(db, _CM_TO_M[key], round(number / 100.0, 3))
        elif key in _M_TO_CM:
            set_setting(db, _M_TO_CM[key], round(number * 100.0, 2))
    db.commit()
    return get_public_settings(db, settings)


__all__ = [
    "get_raw_setting",
    "get_float_setting",
    "get_text_setting",
    "set_setting",
    "config_defaults",
    "get_public_settings",
    "update_public_settings",
]
