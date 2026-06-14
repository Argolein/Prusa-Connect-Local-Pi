"""Filesystem paths used by the service.

The app reads code from the clone directory (where install.sh registered the
systemd unit) but stores all persistent state under the data directory in the
installing user's home. That way an upgrade (git pull + install.sh) never
touches user configuration or cached thumbnails.
"""

from __future__ import annotations

import os
from pathlib import Path


def data_dir() -> Path:
    """Persistent data root: ~/.local/share/prusa-connect-local/.

    Override with PRUSA_CONNECT_LOCAL_DATA_DIR for tests/development.
    """
    override = os.environ.get("PRUSA_CONNECT_LOCAL_DATA_DIR")
    if override:
        return Path(override).expanduser()
    xdg = os.environ.get("XDG_DATA_HOME")
    base = Path(xdg).expanduser() if xdg else Path.home() / ".local" / "share"
    return base / "prusa-connect-local"


def config_path() -> Path:
    return data_dir() / "config.yaml"


def thumbnail_cache_dir() -> Path:
    return data_dir() / "cache" / "thumbnails"


def hls_cache_dir() -> Path:
    return data_dir() / "cache" / "hls"


def ensure_data_dirs() -> None:
    for p in (data_dir(), thumbnail_cache_dir(), hls_cache_dir()):
        p.mkdir(parents=True, exist_ok=True)


def repo_root() -> Path:
    """Repo root = parent of backend/. Used to locate frontend/dist/."""
    return Path(__file__).resolve().parents[2]


def frontend_dist_dir() -> Path:
    return repo_root() / "frontend" / "dist"
