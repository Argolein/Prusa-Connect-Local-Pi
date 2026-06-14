"""Local proxy routes that wrap the Prusa V1 API.

The frontend always calls /api/local/* — the backend handles auth, error
translation, and path normalization. The frontend never speaks to the
printer directly.
"""

from __future__ import annotations

import logging
from typing import Annotated

from fastapi import APIRouter, HTTPException, Query, Request, Response

from .. import config as cfg_mod
from .. import mesh as mesh_mod
from .. import prusa_client, thumbnails

log = logging.getLogger(__name__)

router = APIRouter(prefix="/api/local/printer")


def _client() -> prusa_client.PrusaClient:
    return prusa_client.get_client(cfg_mod.get_config())


def _raise(e: prusa_client.PrusaError) -> None:
    code = 502
    if e.kind == "auth":
        code = 401
    elif e.kind == "not_found":
        code = 404
    elif e.kind == "conflict":
        code = 409
    elif e.kind == "not_configured":
        code = 503
    raise HTTPException(status_code=code, detail=e.to_dict())


@router.get("/info")
async def info() -> dict:
    try:
        return await _client().info()
    except prusa_client.PrusaError as e:
        _raise(e)


@router.get("/storage")
async def storage() -> dict:
    try:
        return await _client().storage()
    except prusa_client.PrusaError as e:
        _raise(e)


@router.get("/status")
async def status() -> dict:
    try:
        return await _client().status()
    except prusa_client.PrusaError as e:
        _raise(e)


@router.get("/job")
async def job() -> dict | None:
    try:
        return await _client().job()
    except prusa_client.PrusaError as e:
        _raise(e)


@router.put("/job/{job_id}/pause")
async def job_pause(job_id: str) -> dict:
    try:
        await _client().job_pause(job_id)
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


@router.put("/job/{job_id}/resume")
async def job_resume(job_id: str) -> dict:
    try:
        await _client().job_resume(job_id)
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


@router.delete("/job/{job_id}")
async def job_stop(job_id: str) -> dict:
    try:
        await _client().job_stop(job_id)
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


@router.get("/transfer")
async def transfer() -> dict | None:
    try:
        return await _client().transfer()
    except prusa_client.PrusaError as e:
        _raise(e)


@router.get("/mesh")
async def mesh() -> dict:
    """On-demand bed mesh. Do NOT poll this endpoint from the UI."""
    try:
        payload = await _client().mesh()
    except prusa_client.PrusaError as e:
        _raise(e)
    return mesh_mod.compute_stats(payload)


# ---- files ----------------------------------------------------------------


@router.get("/files")
async def files_list(path: Annotated[str, Query()] = "/usb/") -> dict:
    try:
        r = await _client().files(path)
    except prusa_client.PrusaError as e:
        _raise(e)
    return r.json or {}


@router.delete("/files")
async def files_delete(path: Annotated[str, Query()] = "") -> dict:
    if not path:
        raise HTTPException(status_code=400, detail="path is required")
    try:
        await _client().delete_file(path)
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


@router.post("/files/print")
async def files_print(path: Annotated[str, Query()] = "") -> dict:
    if not path:
        raise HTTPException(status_code=400, detail="path is required")
    try:
        await _client().print_file(path)
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


@router.put("/files")
async def files_upload(
    request: Request,
    path: Annotated[str, Query()] = "",
    print_after_upload: Annotated[bool, Query()] = False,
    overwrite: Annotated[bool, Query()] = False,
) -> dict:
    if not path:
        raise HTTPException(status_code=400, detail="path is required")
    content_length = request.headers.get("content-length")
    if not content_length:
        raise HTTPException(
            status_code=411,
            detail={
                "error": "Upload requires Content-Length header.",
                "kind": "bad_request",
            },
        )

    async def body_iter():
        async for chunk in request.stream():
            yield chunk

    try:
        await _client().upload_file(
            path,
            body_iter(),
            content_length=int(content_length),
            print_after_upload=print_after_upload,
            overwrite=overwrite,
        )
    except prusa_client.PrusaError as e:
        _raise(e)
    return {"ok": True}


# ---- thumbnails -----------------------------------------------------------


@router.get("/thumbnail")
async def thumbnail(
    path: Annotated[str, Query()] = "",
    large: Annotated[bool, Query()] = False,
) -> Response:
    if not path:
        raise HTTPException(status_code=400, detail="path is required")
    cached = thumbnails.get(path, large)
    if cached:
        body, ctype = cached
        return Response(content=body, media_type=ctype)
    try:
        body, ctype = await _client().thumbnail(path, large=large)
    except prusa_client.PrusaError as e:
        _raise(e)
    thumbnails.put(path, large, body, ctype)
    return Response(content=body, media_type=ctype)
