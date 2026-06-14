import os
import tempfile
from pathlib import Path

import pytest


@pytest.fixture(autouse=True)
def isolated_data_dir(monkeypatch):
    """Each test gets a fresh data dir so config/cache don't leak."""
    with tempfile.TemporaryDirectory() as tmp:
        monkeypatch.setenv("PRUSA_CONNECT_LOCAL_DATA_DIR", tmp)
        # Force config reload between tests
        from app import config as cfg_mod
        from app import prusa_client
        from app import camera_stream
        cfg_mod._cached = None
        prusa_client.reset_client()
        camera_stream.reset_manager()
        yield Path(tmp)
