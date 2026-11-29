"""REST API - Cau hinh nguong he thong (ho boi + vuon)."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import AuthAccount
from ..security import require_controller
from ..settings_store import get_public_settings, update_public_settings

router = APIRouter(prefix="/api/settings", tags=["Settings"])


class SettingsIn(BaseModel):
    pool_small_min_cm: float | None = Field(default=None, ge=80, le=250)
    pool_large_min_cm: float | None = Field(default=None, ge=80, le=250)
    garden_soil_min: float | None = Field(default=None, ge=0, le=100)
    garden_soil_max: float | None = Field(default=None, ge=0, le=100)
    pool_small_min_m: float | None = Field(default=None, ge=0.8, le=2.5)
    pool_large_min_m: float | None = Field(default=None, ge=0.8, le=2.5)


@router.get("")
@router.get("/")
def read_settings(db: Session = Depends(get_db)) -> dict:
    return get_public_settings(db)


@router.put("")
@router.put("/")
def write_settings(
    payload: SettingsIn,
    db: Session = Depends(get_db),
    _user: AuthAccount = Depends(require_controller),
) -> dict:
    values = payload.model_dump(exclude_none=True)
    if not values:
        return get_public_settings(db)
    return update_public_settings(db, values)


__all__ = ["router"]
