"""On-demand RTSP -> HLS transcoder using ffmpeg.

Behavior:
  * Started lazily when an HLS request arrives.
  * Tracks the last-access time of any HLS file; an idle watchdog stops
    ffmpeg after `camera.idle_timeout_seconds` of inactivity.
  * Output lives in ~/.local/share/prusa-connect-local/cache/hls/.

This intentionally does NOT use a long-running daemon. It is the minimal
"transcode-while-someone-is-watching" approach (Option 1c in PLANS.md).
"""

from __future__ import annotations

import asyncio
import logging
import shutil
import time
from pathlib import Path
from typing import Optional

from .config import AppConfig
from . import paths

log = logging.getLogger(__name__)

PLAYLIST_NAME = "stream.m3u8"


class CameraStreamManager:
    def __init__(self, cfg: AppConfig) -> None:
        self._cfg = cfg
        self._proc: Optional[asyncio.subprocess.Process] = None
        self._lock = asyncio.Lock()
        self._last_access: float = 0.0
        self._watchdog_task: Optional[asyncio.Task] = None
        self._out_dir = paths.hls_cache_dir()

    @property
    def out_dir(self) -> Path:
        return self._out_dir

    def is_configured(self) -> bool:
        return bool(self._cfg.camera.url.strip())

    def touch(self) -> None:
        self._last_access = time.monotonic()

    def is_running(self) -> bool:
        return self._proc is not None and self._proc.returncode is None

    async def ensure_running(self) -> None:
        if not self.is_configured():
            raise RuntimeError("Camera URL is not configured.")
        if not shutil.which("ffmpeg"):
            raise RuntimeError("ffmpeg is not installed on the host.")
        async with self._lock:
            self.touch()
            if self.is_running():
                return
            await self._start_locked()
            if self._watchdog_task is None or self._watchdog_task.done():
                self._watchdog_task = asyncio.create_task(self._watchdog())

    async def stop(self) -> None:
        async with self._lock:
            await self._stop_locked()

    async def _start_locked(self) -> None:
        self._out_dir.mkdir(parents=True, exist_ok=True)
        # Clean stale segments
        for p in self._out_dir.iterdir():
            try:
                p.unlink()
            except OSError:
                pass

        url = self._cfg.camera.url.strip()
        # Low-latency HLS config. `-fflags nobuffer` + short segments.
        # `-c:v copy` if input is already H.264 would be ideal, but the
        # Prusa-side stream might be H.264 or MJPEG; transcoding to H.264
        # is the safe default. Pi 4 handles this fine for 720p.
        playlist = self._out_dir / PLAYLIST_NAME
        cmd = [
            "ffmpeg",
            "-loglevel", "warning",
            "-rtsp_transport", "tcp",
            "-fflags", "nobuffer",
            "-i", url,
            "-an",
            "-c:v", "libx264",
            "-preset", "veryfast",
            "-tune", "zerolatency",
            "-g", "30",
            "-sc_threshold", "0",
            "-f", "hls",
            "-hls_time", "1",
            "-hls_list_size", "4",
            "-hls_flags", "delete_segments+omit_endlist",
            "-hls_segment_filename", str(self._out_dir / "seg-%05d.ts"),
            str(playlist),
        ]
        log.info("Starting ffmpeg HLS transcoder for %s", url)
        self._proc = await asyncio.create_subprocess_exec(
            *cmd,
            stdout=asyncio.subprocess.DEVNULL,
            stderr=asyncio.subprocess.PIPE,
        )
        # Wait briefly for the playlist to appear so the first client
        # request doesn't 404. Cap at 5s.
        for _ in range(50):
            if playlist.exists():
                return
            if self._proc.returncode is not None:
                stderr = await self._proc.stderr.read() if self._proc.stderr else b""
                raise RuntimeError(
                    f"ffmpeg exited immediately: {stderr.decode(errors='replace')}"
                )
            await asyncio.sleep(0.1)

    async def _stop_locked(self) -> None:
        if not self.is_running():
            self._proc = None
            return
        log.info("Stopping ffmpeg HLS transcoder (idle).")
        try:
            self._proc.terminate()
            try:
                await asyncio.wait_for(self._proc.wait(), timeout=3)
            except asyncio.TimeoutError:
                self._proc.kill()
                await self._proc.wait()
        except ProcessLookupError:
            pass
        finally:
            self._proc = None

    async def _watchdog(self) -> None:
        timeout = max(5.0, self._cfg.camera.idle_timeout_seconds)
        while True:
            await asyncio.sleep(2.0)
            if not self.is_running():
                return
            idle = time.monotonic() - self._last_access
            if idle > timeout:
                await self.stop()
                return


_manager: Optional[CameraStreamManager] = None


def get_manager(cfg: AppConfig) -> CameraStreamManager:
    global _manager
    if _manager is None or _manager._cfg is not cfg:
        _manager = CameraStreamManager(cfg)
    return _manager


def reset_manager() -> None:
    global _manager
    _manager = None
