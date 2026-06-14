"""Local-only routes: app config, settings, connection test."""

from __future__ import annotations

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

from .. import config as cfg_mod
from .. import prusa_client


router = APIRouter(prefix="/api/local")


@router.get("/config/public")
async def get_public_config() -> dict:
    return cfg_mod.get_config().public_dict()


class SettingsPayload(BaseModel):
    printer_name: str | None = None
    printer_host: str | None = None
    printer_username: str | None = None
    printer_password: str | None = None
    camera_url: str | None = None


@router.put("/settings")
async def update_settings(payload: SettingsPayload) -> dict:
    cfg = cfg_mod.get_config()
    if payload.printer_name is not None:
        cfg.printer.name = payload.printer_name.strip()
    if payload.printer_host is not None:
        cfg.printer.host = payload.printer_host.strip()
    if payload.printer_username is not None:
        cfg.printer.username = payload.printer_username.strip()
    if payload.printer_password is not None and payload.printer_password != "":
        cfg.printer.password = payload.printer_password
    if payload.camera_url is not None:
        cfg.camera.url = payload.camera_url.strip()
    cfg_mod.save_config(cfg)
    prusa_client.reset_client()
    # camera manager will be rebuilt on next access via reset_manager when
    # camera config changes
    from .. import camera_stream
    camera_stream.reset_manager()
    return cfg.public_dict()


@router.post("/printer/test")
async def test_connection() -> dict:
    """Minimal connection test — calls /api/v1/info on the printer."""
    cfg = cfg_mod.get_config()
    client = prusa_client.get_client(cfg)
    try:
        info = await client.info()
    except prusa_client.PrusaError as e:
        raise HTTPException(status_code=502, detail=e.to_dict())
    return {"ok": True, "info": info}
