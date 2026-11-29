"""Cau hinh Smart Campus AIoT Master - doc tu file .env."""

from __future__ import annotations

from functools import lru_cache
from urllib.parse import quote_plus

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # ---------------- Application ----------------
    app_name: str = "Smart Campus AIoT Master"
    app_host: str = "0.0.0.0"
    app_port: int = 8000
    debug: bool = False
    auto_create_tables: bool = True
    cors_origins: str = "*"
    ws_require_auth: bool = False

    # ---------------- MySQL / MariaDB ----------------
    db_host: str = "127.0.0.1"
    db_port: int = 3306
    db_user: str = "campus"
    db_password: str = "campus123"
    db_name: str = "campus_iot"
    db_charset: str = "utf8mb4"
    db_ssl: bool = False

    # ---------------- MQTT ----------------
    mqtt_host: str = "127.0.0.1"
    mqtt_port: int = 1883
    mqtt_tls: bool = False
    mqtt_username: str | None = None
    mqtt_password: str | None = None
    mqtt_client_id: str = "smart-campus-master"
    mqtt_keepalive: int = 60
    mqtt_qos: int = 1

    # ---------------- Parking ----------------
    parking_capacity: int = 200
    parking_warn_occupancy_pct: float = 90.0
    parking_fee_per_hour: int = 5000

    # ---------------- Garden ----------------
    garden_soil_min: float = 30.0
    garden_soil_max: float = 60.0
    garden_pump_max_seconds: int = 60
    garden_pump_cooldown: int = 300
    garden_water_low: float = 25.0
    garden_water_high: float = 85.0
    garden_temp_high: float = 38.0

    # ---------------- Smart Classroom ----------------
    # Si so toi da dung khi tu dong diem danh van tay: "35/40"
    classroom_total_students: int = 40

    # ---------------- Auth ----------------
    auth_jwt_secret: str = "smart-campus-dev-secret-change-me"
    auth_token_minutes: int = 1440

    # ---------------- Smart Swimming Pool ----------------
    pool_small_min_cm: float = 120.0
    pool_large_min_cm: float = 160.0

    # ---------------- Chung ----------------
    node_offline_seconds: int = 90

    @property
    def database_url(self) -> str:
        user = quote_plus(self.db_user)
        pwd = quote_plus(self.db_password)
        return (
            f"mysql+pymysql://{user}:{pwd}@{self.db_host}:{self.db_port}"
            f"/{self.db_name}?charset={self.db_charset}"
        )

    @property
    def mqtt_tls_enabled(self) -> bool:
        return self.mqtt_tls or self.mqtt_port == 8883

    @property
    def cors_origins_list(self) -> list[str]:
        origins = [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]
        return origins or ["*"]


@lru_cache
def get_settings() -> Settings:
    return Settings()
