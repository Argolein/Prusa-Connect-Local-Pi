"""Camera routes — RTSP -> HLS via ffmpeg, on demand."""

from __future__ import annotations

import logging
from pathlib import Path

from fastapi import APIRouter, HTTPException, Response
from fastapi.responses import FileResponse

from .. import camera_stream, config as cfg_mod

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/local/camera")


@router.get("/config")
async def get_camera_config() -> dict:
    cfg = cfg_mod.get_config()
    return {"url": cfg.camera.url, "configured": bool(cfg.camera.url.strip())}


@router.get("/status")
async def stream_status() -> dict:
    mgr = camera_stream.get_manager(cfg_mod.get_config())
    return {
        "configured": mgr.is_configured(),
        "running": mgr.is_running(),
    }


@router.get("/stream/stream.m3u8")
async def stream_playlist() -> Response:
    mgr = camera_stream.get_manager(cfg_mod.get_config())
    if not mgr.is_configured():
        raise HTTPException(status_code=503, detail="Camera URL not configured.")
    try:
        await mgr.ensure_running()
    except RuntimeError as e:
        raise HTTPException(status_code=502, detail=str(e))
    playlist = mgr.out_dir / camera_stream.PLAYLIST_NAME
    if not playlist.exists():
        raise HTTPException(status_code=503, detail="HLS playlist not ready yet.")
    mgr.touch()
    return FileResponse(
        playlist,
        media_type="application/vnd.apple.mpegurl",
        headers={"Cache-Control": "no-store"},
    )


@router.get("/stream/{segment}")
async def stream_segment(segment: str) -> Response:
    # Strict allowlist: only segment files we wrote ourselves.
    if not (segment.startswith("seg-") and segment.endswith(".ts")):
        raise HTTPException(status_code=404, detail="Not found.")
    mgr = camera_stream.get_manager(cfg_mod.get_config())
    f: Path = mgr.out_dir / segment
    if not f.exists():
        raise HTTPException(status_code=404, detail="Segment expired.")
    mgr.touch()
    return FileResponse(
        f,
        media_type="video/mp2t",
        headers={"Cache-Control": "no-store"},
    )


@router.post("/stop")
async def stop_stream() -> dict:
    mgr = camera_stream.get_manager(cfg_mod.get_config())
    await mgr.stop()
    return {"ok": True}
