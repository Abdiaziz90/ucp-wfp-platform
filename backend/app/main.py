from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select

from app import models
from app.config import FRONTEND_DIR, WEBAPP_DIST, settings
from app.database import SessionLocal, init_db
from app.routers import auth, billing, campaigns, caller_id, crbt, dashboard, integrations, records, reports, source, surveys
from app.routers import settings as settings_router
from app.schemas import HealthResponse, MessageResponse
from app.services.seed_service import ensure_seeded


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Create tables and seed demo data on first boot."""
    init_db()
    db = SessionLocal()
    try:
        ensure_seeded(db)
    finally:
        db.close()
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description="Unified Campaign Platform for WFP Somalia - OBD, SMS and analytics.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(dashboard.router)
app.include_router(dashboard.v1_router)
app.include_router(campaigns.router)
app.include_router(records.router)
app.include_router(reports.router)
app.include_router(integrations.router)
app.include_router(surveys.router)
app.include_router(crbt.router)
app.include_router(source.router)
app.include_router(billing.router)
app.include_router(auth.router)
app.include_router(settings_router.router)
app.include_router(caller_id.router)


@app.get("/api/health", response_model=HealthResponse, tags=["system"])
def health():
    db = SessionLocal()
    try:
        count = db.execute(
            select(func.count()).select_from(models.CampaignRecord)
        ).scalar_one()
        db_status = "connected"
    except Exception:  # pragma: no cover
        count = 0
        db_status = "unavailable"
    finally:
        db.close()
    return HealthResponse(
        status="ok", version=settings.app_version, database=db_status, record_count=count
    )


@app.post("/api/system/seed", response_model=MessageResponse, tags=["system"])
def reseed(force: bool = False):
    """Explicitly (re)seed the database."""
    from app.services.seed_service import seed_database

    db = SessionLocal()
    try:
        result = seed_database(db, force=force)
    finally:
        db.close()
    return MessageResponse(detail=str(result))


# --------------------------------------------------------------------------- #
# Static assets + single-page applications
# --------------------------------------------------------------------------- #
WEBAPP_INDEX = WEBAPP_DIST / "index.html"
WEBAPP_ASSETS = WEBAPP_DIST / "assets"

# Legacy vanilla SPA assets (kept available for reference / backwards compat).
if FRONTEND_DIR.exists():
    app.mount("/static", StaticFiles(directory=str(FRONTEND_DIR)), name="static")

# React (Vite) build assets.
if WEBAPP_ASSETS.exists():
    app.mount("/assets", StaticFiles(directory=str(WEBAPP_ASSETS)), name="app-assets")


def _react_index() -> FileResponse:
    if WEBAPP_INDEX.exists():
        return FileResponse(str(WEBAPP_INDEX))
    return FileResponse(str(FRONTEND_DIR / "index.html"))


@app.get("/", include_in_schema=False)
def spa_index():
    """Serve the React single-page application shell."""
    return _react_index()


@app.get("/legacy", include_in_schema=False)
def legacy_index():
    """Serve the previous vanilla-JS dashboard."""
    return FileResponse(str(FRONTEND_DIR / "index.html"))


@app.get("/{full_path:path}", include_in_schema=False)
def spa_fallback(full_path: str):
    """SPA fallback: return built files when present, otherwise the app shell."""
    if full_path.startswith(("api/", "static/", "assets/", "docs", "openapi.json")):
        raise HTTPException(status_code=404, detail="Not found")

    candidate = WEBAPP_DIST / full_path
    if candidate.is_file():
        return FileResponse(str(candidate))

    return _react_index()
