"""FastAPI entry point.

Serves:
  * /api/local/*  — local proxy/control endpoints
  * /assets/*     — frontend build assets (Vite)
  * /             — frontend index.html (SPA fallback)

Run with:
    uvicorn app.main:app --host 0.0.0.0 --port 8082
"""

from __future__ import annotations

import logging
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles

from . import __version__, paths
from .config import get_config
from .routes import camera as camera_routes
from .routes import local as local_routes
from .routes import printer as printer_routes

logging.basicConfig(
    level=os.environ.get("LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
log = logging.getLogger(__name__)


def create_app() -> FastAPI:
    paths.ensure_data_dirs()
    cfg = get_config()
    app = FastAPI(
        title="Prusa Connect Local",
        version=__version__,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
    )

    # Dev mode runs the Vite dev server on a separate port; allow it.
    app.add_middleware(
        CORSMiddleware,
        allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
        allow_methods=["*"],
        allow_headers=["*"],
    )

    app.include_router(local_routes.router)
    app.include_router(printer_routes.router)
    app.include_router(camera_routes.router)

    @app.get("/api/local/health")
    async def health() -> dict:
        return {
            "ok": True,
            "version": __version__,
            "printer_configured": bool(cfg.printer.host),
            "camera_configured": bool(cfg.camera.url),
        }

    # ---- frontend ----------------------------------------------------------
    dist = paths.frontend_dist_dir()
    if dist.exists():
        assets_dir = dist / "assets"
        if assets_dir.exists():
            app.mount(
                "/assets",
                StaticFiles(directory=str(assets_dir)),
                name="assets",
            )

        @app.get("/")
        async def index() -> FileResponse:
            return FileResponse(dist / "index.html")

        # SPA fallback for client-side routes (e.g. /settings, /files).
        @app.get("/{full_path:path}")
        async def spa_fallback(full_path: str) -> FileResponse:
            # Don't shadow API routes; FastAPI matches more specific routes
            # first, so anything reaching here is an SPA route.
            target = dist / full_path
            if target.is_file():
                return FileResponse(target)
            return FileResponse(dist / "index.html")
    else:
        @app.get("/")
        async def no_frontend() -> JSONResponse:
            return JSONResponse(
                {
                    "error": "Frontend not built. Run `cd frontend && npm run build`.",
                    "expected_dist": str(dist),
                },
                status_code=503,
            )

    return app


app = create_app()
