"""Ket noi Database MySQL/MariaDB bang SQLAlchemy 2.0."""

from __future__ import annotations

import logging
from collections.abc import Iterator
from contextlib import contextmanager

from sqlalchemy import create_engine, text
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from .config import get_settings

log = logging.getLogger("campus.db")


class Base(DeclarativeBase):
    pass


_settings = get_settings()
_connect_args = {"ssl": {"ssl_mode": "REQUIRED"}} if _settings.db_ssl else {}

engine = create_engine(
    _settings.database_url,
    pool_pre_ping=True,
    pool_recycle=1800,
    pool_size=10,
    max_overflow=20,
    future=True,
    echo=_settings.debug,
    connect_args=_connect_args,
)

SessionLocal = sessionmaker(
    bind=engine,
    autoflush=False,
    autocommit=False,
    expire_on_commit=False,
    class_=Session,
)


def get_db() -> Iterator[Session]:
    """Dependency cho FastAPI."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


@contextmanager
def session_scope() -> Iterator[Session]:
    """Context manager cho phan xu ly MQTT (ngoai FastAPI request)."""
    db = SessionLocal()
    try:
        yield db
        db.commit()
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def init_db() -> None:
    """Tao bang neu chua co. schema.sql moi la ban chuan cho bao cao."""
    from . import models  # noqa: F401  (dang ky metadata)

    Base.metadata.create_all(bind=engine)
    _migrate_schema()
    log.info("Database da san sang: %s", _settings.db_name)


_COLUMNS_V2 = {
    "users": {
        "finger_id": "INT NULL",
        "department": "VARCHAR(100) NULL",
        "face_image": "VARCHAR(255) NULL",
    },
    "parking_logs": {"face_recognized": "VARCHAR(64) NULL"},
    "classroom_states": {
        "light_state": "VARCHAR(6) NOT NULL DEFAULT 'off'",
        "fan_state": "VARCHAR(6) NOT NULL DEFAULT 'off'",
        "device_mode": "VARCHAR(10) NOT NULL DEFAULT 'auto'",
        "air_quality": "DECIMAL(6,2) NULL",
    },
}


def _migrate_schema() -> None:
    """Nang cap DB cu: create_all khong tu ALTER bang da ton tai.

    Chi them cot con thieu (idempotent) de ban nang cap khong phai xoa du lieu.
    """
    from sqlalchemy import inspect

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    added_finger = False
    with engine.begin() as conn:
        for table, columns in _COLUMNS_V2.items():
            if table not in tables:
                continue
            existing = {c["name"] for c in inspector.get_columns(table)}
            for name, ddl in columns.items():
                if name in existing:
                    continue
                conn.execute(text(f"ALTER TABLE `{table}` ADD COLUMN `{name}` {ddl}"))
                log.info("Migration: them cot %s.%s", table, name)
                if table == "users" and name == "finger_id":
                    added_finger = True

        if added_finger:
            indexes = inspector.get_indexes("users")
            has_unique = any(
                idx.get("unique") and idx.get("column_names") == ["finger_id"]
                for idx in indexes
            )
            if not has_unique:
                conn.execute(
                    text(
                        "ALTER TABLE `users` ADD UNIQUE INDEX "
                        "`ix_users_finger_id` (`finger_id`)"
                    )
                )
                log.info("Migration: them unique index users.finger_id")


def ping_db() -> bool:
    try:
        with engine.connect() as conn:
            conn.execute(text("SELECT 1"))
        return True
    except Exception as exc:  # pragma: no cover
        log.error("Khong ket noi duoc Database: %s", exc)
        return False
