"""Async HTTP client for the Prusa CORE One WUI/PrusaLink API.

Implements the subset of endpoints declared in API-doc.md. Uses Digest auth
exclusively (see PLANS.md: API-key path is intentionally not supported in V1
because the firmware in use only has User+Password configured).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any, AsyncIterator, Optional
from urllib.parse import quote

import httpx

from .config import AppConfig

log = logging.getLogger(__name__)


class PrusaError(Exception):
    """Wraps a printer-side or transport-level failure."""

    def __init__(
        self,
        message: str,
        *,
        status_code: int | None = None,
        kind: str = "unknown",
    ) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code
        self.kind = kind

    def to_dict(self) -> dict:
        return {
            "error": self.message,
            "kind": self.kind,
            "status_code": self.status_code,
        }


@dataclass
class PrusaResponse:
    status_code: int
    json: Any = None
    raw: bytes | None = None
    headers: dict[str, str] | None = None


class PrusaClient:
    """Thin wrapper around httpx.AsyncClient with Digest auth and error mapping."""

    def __init__(self, cfg: AppConfig) -> None:
        self._cfg = cfg
        host = cfg.printer.host.strip()
        if not host:
            self._base = None
        else:
            scheme = "http://" if "://" not in host else ""
            self._base = f"{scheme}{host}".rstrip("/")
        self._auth = (
            httpx.DigestAuth(cfg.printer.username, cfg.printer.password)
            if cfg.printer.username
            else None
        )
        self._timeout = httpx.Timeout(cfg.printer.timeout_seconds)

    @property
    def base_url(self) -> str | None:
        return self._base

    def _client(self) -> httpx.AsyncClient:
        if not self._base:
            raise PrusaError(
                "Printer host is not configured.",
                kind="not_configured",
            )
        return httpx.AsyncClient(
            base_url=self._base,
            auth=self._auth,
            timeout=self._timeout,
        )

    async def _request(
        self,
        method: str,
        path: str,
        *,
        headers: dict[str, str] | None = None,
        content: bytes | AsyncIterator[bytes] | None = None,
        parse_json: bool = True,
    ) -> PrusaResponse:
        async with self._client() as client:
            try:
                resp = await client.request(
                    method, path, headers=headers, content=content
                )
            except httpx.ConnectError as e:
                raise PrusaError(
                    f"Printer unreachable at {self._base}: {e}",
                    kind="unreachable",
                ) from e
            except httpx.TimeoutException as e:
                raise PrusaError(
                    "Printer did not respond in time.",
                    kind="timeout",
                ) from e
        return self._handle_response(resp, parse_json=parse_json)

    def _handle_response(
        self, resp: httpx.Response, *, parse_json: bool
    ) -> PrusaResponse:
        sc = resp.status_code
        if sc == 401:
            raise PrusaError(
                "Printer authentication failed (check username/password).",
                status_code=401,
                kind="auth",
            )
        if sc == 404:
            raise PrusaError(
                "Printer endpoint or resource not found.",
                status_code=404,
                kind="not_found",
            )
        if sc == 409:
            raise PrusaError(
                "Printer rejected the request (busy or conflicting state).",
                status_code=409,
                kind="conflict",
            )
        if sc >= 500:
            raise PrusaError(
                f"Printer returned HTTP {sc}.",
                status_code=sc,
                kind="printer_error",
            )

        body: Any = None
        if parse_json and resp.content and sc not in (204, 304):
            ctype = resp.headers.get("content-type", "")
            if "json" in ctype:
                try:
                    body = resp.json()
                except ValueError:
                    body = None
        return PrusaResponse(
            status_code=sc,
            json=body,
            raw=resp.content if not parse_json else None,
            headers=dict(resp.headers),
        )

    # ---- V1 endpoints --------------------------------------------------

    async def info(self) -> dict:
        r = await self._request("GET", "/api/v1/info")
        return r.json or {}

    async def storage(self) -> dict:
        r = await self._request("GET", "/api/v1/storage")
        return r.json or {}

    async def status(self) -> dict:
        r = await self._request("GET", "/api/v1/status")
        return r.json or {}

    async def files(self, path: str = "") -> PrusaResponse:
        url = self._files_path(path)
        return await self._request("GET", url)

    async def file_head(self, path: str) -> PrusaResponse:
        url = self._files_path(path)
        return await self._request("HEAD", url, parse_json=False)

    async def upload_file(
        self,
        path: str,
        body: AsyncIterator[bytes] | bytes,
        *,
        content_length: int,
        print_after_upload: bool = False,
        overwrite: bool = False,
    ) -> PrusaResponse:
        if content_length is None:
            raise PrusaError(
                "Upload requires a known Content-Length.",
                kind="bad_request",
            )
        headers = {
            "Content-Length": str(content_length),
            "Content-Type": "application/octet-stream",
        }
        if print_after_upload:
            headers["Print-After-Upload"] = "?1"
        if overwrite:
            headers["Overwrite"] = "?1"
        return await self._request(
            "PUT",
            self._files_path(path),
            headers=headers,
            content=body,
            parse_json=False,
        )

    async def print_file(self, path: str) -> PrusaResponse:
        return await self._request(
            "POST", self._files_path(path), parse_json=False
        )

    async def delete_file(self, path: str) -> PrusaResponse:
        return await self._request(
            "DELETE", self._files_path(path), parse_json=False
        )

    async def job(self) -> dict | None:
        r = await self._request("GET", "/api/v1/job")
        if r.status_code == 204:
            return None
        return r.json or None

    async def job_pause(self, job_id: int | str) -> PrusaResponse:
        return await self._request(
            "PUT", f"/api/v1/job/{job_id}/pause", parse_json=False
        )

    async def job_resume(self, job_id: int | str) -> PrusaResponse:
        return await self._request(
            "PUT", f"/api/v1/job/{job_id}/resume", parse_json=False
        )

    async def job_stop(self, job_id: int | str) -> PrusaResponse:
        return await self._request(
            "DELETE", f"/api/v1/job/{job_id}", parse_json=False
        )

    async def transfer(self) -> dict | None:
        r = await self._request("GET", "/api/v1/transfer")
        if r.status_code == 204:
            return None
        return r.json or None

    async def mesh(self) -> dict:
        r = await self._request("GET", "/api/v1/mesh")
        return r.json or {}

    async def thumbnail(
        self, path: str, *, large: bool = False
    ) -> tuple[bytes, str]:
        norm = _normalize_printer_path(path)
        prefix = "/thumb/l" if large else "/thumb/s"
        async with self._client() as client:
            try:
                resp = await client.get(prefix + norm)
            except httpx.ConnectError as e:
                raise PrusaError(
                    f"Printer unreachable at {self._base}: {e}",
                    kind="unreachable",
                ) from e
        if resp.status_code == 404:
            raise PrusaError("Thumbnail not available.", status_code=404, kind="not_found")
        if resp.status_code >= 400:
            raise PrusaError(
                f"Thumbnail request failed: HTTP {resp.status_code}.",
                status_code=resp.status_code,
                kind="printer_error",
            )
        return resp.content, resp.headers.get("content-type", "image/png")

    # ---- helpers -------------------------------------------------------

    @staticmethod
    def _files_path(path: str) -> str:
        norm = _normalize_printer_path(path)
        # /api/v1/files alone (no path) lists the root.
        if not norm:
            return "/api/v1/files"
        return "/api/v1/files" + norm


def _normalize_printer_path(path: str) -> str:
    """Normalize a user-supplied printer path so it always starts with `/`
    and has each segment URL-encoded. Empty path -> ''.

    Examples:
        ""              -> ""
        "/usb/"         -> "/usb/"
        "usb/dir/f.gco" -> "/usb/dir/f.gco"
        "/usb/My File.gcode" -> "/usb/My%20File.gcode"
    """
    if not path:
        return ""
    p = path.strip()
    if not p.startswith("/"):
        p = "/" + p
    # Encode segments individually so '/' stays a separator.
    parts = p.split("/")
    encoded = [quote(seg, safe="") for seg in parts]
    return "/".join(encoded)


# Module-level singleton, rebuilt when config changes.
_client_instance: Optional[PrusaClient] = None


def get_client(cfg: AppConfig) -> PrusaClient:
    global _client_instance
    if _client_instance is None or _client_instance._cfg is not cfg:
        _client_instance = PrusaClient(cfg)
    return _client_instance


def reset_client() -> None:
    global _client_instance
    _client_instance = None
