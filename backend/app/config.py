"""Configuration loader and writer.

Reads YAML from ~/.local/share/prusa-connect-local/config.yaml.
If missing, falls back to config.example.yaml in the repo root.
"""

from __future__ import annotations

from pathlib import Path
from typing import Optional

import yaml
from pydantic import BaseModel, Field

from . import paths


class ServerConfig(BaseModel):
    host: str = "0.0.0.0"
    port: int = 8082


class PrinterConfig(BaseModel):
    name: str = "Prusa CORE One"
    host: str = ""
    username: str = "maker"
    password: str = ""
    timeout_seconds: float = 10.0


class CameraConfig(BaseModel):
    url: str = ""
    idle_timeout_seconds: float = 30.0


class PollingConfig(BaseModel):
    status_interval_seconds: float = 1.5


class AppConfig(BaseModel):
    server: ServerConfig = Field(default_factory=ServerConfig)
    printer: PrinterConfig = Field(default_factory=PrinterConfig)
    camera: CameraConfig = Field(default_factory=CameraConfig)
    polling: PollingConfig = Field(default_factory=PollingConfig)

    def public_dict(self) -> dict:
        """Config view that the frontend may see — secrets stripped."""
        return {
            "server": {"port": self.server.port},
            "printer": {
                "name": self.printer.name,
                "host": self.printer.host,
                "username": self.printer.username,
                "has_password": bool(self.printer.password),
            },
            "camera": {"url": self.camera.url},
            "polling": {
                "status_interval_seconds": self.polling.status_interval_seconds,
            },
        }


def _example_path() -> Path:
    return paths.repo_root() / "config.example.yaml"


def load_config() -> AppConfig:
    cfg_path = paths.config_path()
    if cfg_path.exists():
        raw = yaml.safe_load(cfg_path.read_text()) or {}
    elif _example_path().exists():
        raw = yaml.safe_load(_example_path().read_text()) or {}
    else:
        raw = {}
    return AppConfig(**raw)


def save_config(cfg: AppConfig) -> None:
    paths.ensure_data_dirs()
    cfg_path = paths.config_path()
    payload = cfg.model_dump()
    cfg_path.write_text(yaml.safe_dump(payload, sort_keys=False))


_cached: Optional[AppConfig] = None


def get_config() -> AppConfig:
    global _cached
    if _cached is None:
        _cached = load_config()
    return _cached


def reload_config() -> AppConfig:
    global _cached
    _cached = load_config()
    return _cached
