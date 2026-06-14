"""On-disk thumbnail cache.

Thumbnails are cached under ~/.local/share/prusa-connect-local/cache/thumbnails/
keyed by a hash of (path, size). Cache survives restarts but is safe to delete.
"""

from __future__ import annotations

import hashlib
import logging
from pathlib import Path
from typing import Optional

from . import paths

log = logging.getLogger(__name__)

_MAX_FILES = 500


def _key(path: str, large: bool) -> str:
    h = hashlib.sha1(path.encode("utf-8")).hexdigest()
    return f"{'l' if large else 's'}-{h}"


def get(path: str, large: bool) -> Optional[tuple[bytes, str]]:
    base = paths.thumbnail_cache_dir()
    key = _key(path, large)
    f = base / key
    meta = base / (key + ".ct")
    if not f.exists():
        return None
    try:
        ctype = meta.read_text().strip() if meta.exists() else "image/png"
        return f.read_bytes(), ctype
    except OSError:
        return None


def put(path: str, large: bool, body: bytes, content_type: str) -> None:
    base = paths.thumbnail_cache_dir()
    base.mkdir(parents=True, exist_ok=True)
    key = _key(path, large)
    try:
        (base / key).write_bytes(body)
        (base / (key + ".ct")).write_text(content_type)
        _evict_if_needed(base)
    except OSError as e:
        log.warning("Thumbnail cache write failed: %s", e)


def _evict_if_needed(base: Path) -> None:
    entries = [p for p in base.iterdir() if p.is_file() and not p.name.endswith(".ct")]
    if len(entries) <= _MAX_FILES:
        return
    entries.sort(key=lambda p: p.stat().st_mtime)
    overflow = len(entries) - _MAX_FILES
    for p in entries[:overflow]:
        try:
            p.unlink(missing_ok=True)
            meta = p.with_suffix(p.suffix + ".ct")
            meta.unlink(missing_ok=True)
        except OSError:
            pass
