import asyncio
import logging
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from prometheus_fastapi_instrumentator import Instrumentator

from app.ai.disease_model import disease_classifier
from app.ai.vector_store import vector_store
from app.config.database import db_manager
from app.config.settings import get_settings
from app.routes import (
    assistant_routes,
    crop_monitoring_routes,
    disease_routes,
    history_routes,
    preferences_routes,
    report_routes,
    weather_routes,
    hybrid_disease_routes
)

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


async def _periodic_user_metrics_refresh(interval_seconds: int = 60) -> None:
    while True:
        await asyncio.sleep(interval_seconds)
        if db_manager.db is not None:
            await asyncio.to_thread(refresh_registered_users_metric, db_manager.db)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.ensure_directories()

    # Load verified disease metadata catalog
    disease_classifier.catalog.load()

    # Preload Sarox AgriDetector ONNX model gracefully when enabled
    if settings.preload_disease_model:
        try:
            disease_classifier._ensure_loaded()
        except Exception as exc:
            logger.warning("Sarox AgriDetector preload skipped: %s", exc)
    set_disease_model_loaded_metric(
        bool(disease_classifier.get_model_status().get("loaded_in_memory"))
    )
    refresh_llm_configured_metric(settings)

    # Connect to MongoDB (gracefully logs warning if MongoDB is offline)
    db_manager.connect()
    if db_manager.db is not None:
        refresh_registered_users_metric(db_manager.db)

    # Load persisted BGE-M3 FAISS index (or build from knowledge base if missing)
    try:
        vector_store.build_or_load(force_rebuild=False)
    except Exception as exc:
        logger.warning("FAISS vector store initialization skipped: %s", exc)

    metrics_task = asyncio.create_task(_periodic_user_metrics_refresh(60))
    logger.info("AgroVision AI backend started.")
    try:
        yield
    finally:
        metrics_task.cancel()
        with suppress(asyncio.CancelledError):
            await metrics_task
        db_manager.close()
        logger.info("AgroVision AI backend stopped.")


settings = get_settings()
settings.ensure_directories()

app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "FastAPI backend for AgroVision AI – Intelligent Crop and Plant Health Assistant. "
        "Integrates MongoDB, Hugging Face plant disease classification models, "
        "FAISS + Sentence Transformers RAG, Groq Cloud LLM, OpenWeatherMap, and ReportLab PDF reports."
    ),
    lifespan=lifespan,
)

# CORS configured for the Vite React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["X-Total-Count", "X-Page", "X-Limit", "X-Total-Pages"],
)

from typing import Any

from fastapi import Depends, HTTPException
from fastapi.responses import FileResponse, Response

from app.config.database import get_database
from app.models.analysis import ANALYSES_COLLECTION
from app.models.chat import CHAT_HISTORY_COLLECTION
from app.models.crop_monitoring import MONITORING_RECORDS_COLLECTION
from app.utils.auth import get_current_user_id
from app.utils.file_handler import decode_image_from_db
from app.utils.metrics import (
    refresh_llm_configured_metric,
    refresh_registered_users_metric,
    set_disease_model_loaded_metric,
)

@app.get("/uploads/{filename}", tags=["Uploads"])
def get_uploaded_file(
    filename: str,
    current_user_id: str = Depends(get_current_user_id),
    db: Any = Depends(get_database),
):
    """Serve an uploaded plant image only to its owning authenticated user."""
    from pathlib import Path

    if not filename or Path(filename).name != filename or ".." in filename:
        raise HTTPException(status_code=404, detail="File not found.")

    image_ref = f"/uploads/{filename}"
    owns_analysis = db[ANALYSES_COLLECTION].find_one(
        {
            "uploaded_image_path": image_ref,
            "$or": [{"user_id": current_user_id}, {"farmer_id": current_user_id}],
        },
        {"_id": 1, "image_base64": 1},
    )
    owns_monitoring = (
        None
        if owns_analysis
        else db[MONITORING_RECORDS_COLLECTION].find_one(
            {
                "$and": [
                    {
                        "$or": [
                            {"image_url": image_ref},
                            {"uploaded_image_path": image_ref},
                        ]
                    },
                    {
                        "$or": [
                            {"user_id": current_user_id},
                            {"farmer_id": current_user_id},
                        ]
                    },
                ]
            },
            {"_id": 1, "image_base64": 1},
        )
    )
    owns_chat = (
        None
        if (owns_analysis or owns_monitoring)
        else db[CHAT_HISTORY_COLLECTION].find_one(
            {
                "image_path": image_ref,
                "$or": [{"user_id": current_user_id}, {"farmer_id": current_user_id}],
            },
            {"_id": 1},
        )
    )

    if not (owns_analysis or owns_monitoring or owns_chat):
        raise HTTPException(status_code=404, detail="File not found.")

    file_path = settings.upload_path / filename
    if file_path.is_file():
        return FileResponse(path=str(file_path))

    # Ephemeral filesystem fallback (e.g., Render Free restart): restore from MongoDB base64
    owner_doc = owns_analysis or owns_monitoring
    if owner_doc and owner_doc.get("image_base64"):
        raw_bytes = decode_image_from_db(owner_doc["image_base64"])
        media = "image/png" if filename.lower().endswith(".png") else "image/jpeg"
        return Response(content=raw_bytes, media_type=media)

    raise HTTPException(status_code=404, detail="File not found.")

# Global consistent JSON error handlers
@app.exception_handler(HTTPException)
async def http_exception_handler(_request: Request, exc: HTTPException):
    if isinstance(exc.detail, dict):
        payload = {"status": exc.status_code, **exc.detail}
    else:
        payload = {
            "status": exc.status_code,
            "error": "http_error",
            "message": str(exc.detail),
        }
    # Preserve `detail` string/dict compatibility for Axios clients checking `data.detail`
    payload.setdefault("detail", payload.get("message", "Request error"))
    return JSONResponse(status_code=exc.status_code, content=payload)


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(_request: Request, exc: RequestValidationError):
    return JSONResponse(
        status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
        content={
            "status": 422,
            "error": "validation_error",
            "message": "Invalid request payload.",
            "detail": "Invalid request payload.",
            "errors": exc.errors(),
        },
    )


@app.exception_handler(Exception)
async def generic_exception_handler(_request: Request, exc: Exception):
    logger.exception("Unhandled server exception: %s", exc)
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={
            "status": 500,
            "error": "internal_server_error",
            "message": "An unexpected server error occurred.",
            "detail": "An unexpected server error occurred.",
        },
    )


# Register modular routers
from app.routes import auth_routes, crop_calendar_routes

app.include_router(auth_routes.router)
app.include_router(disease_routes.router)
app.include_router(assistant_routes.router)
app.include_router(weather_routes.router)
app.include_router(report_routes.router)
app.include_router(history_routes.router)
app.include_router(preferences_routes.router)
app.include_router(hybrid_disease_routes.router)
app.include_router(crop_monitoring_routes.router)
app.include_router(crop_calendar_routes.router)

# Prometheus HTTP metrics instrumentation (/metrics)
def _install_prometheus_router_compat() -> None:
    """Support FastAPI >=0.168 _IncludedRouter objects that lack .path."""
    from prometheus_fastapi_instrumentator import routing as prom_routing
    from starlette.routing import Match

    def _compat_get_route_name(scope, routes, route_name=None):
        matched_route = scope.get("route")
        matched_path = getattr(matched_route, "path", None)
        if matched_path:
            return matched_path
        for route in routes:
            if not hasattr(route, "path"):
                orig_router = getattr(route, "original_router", None)
                sub_routes = getattr(orig_router, "routes", None)
                if sub_routes:
                    found = _compat_get_route_name(scope, sub_routes, route_name)
                    if found is not None:
                        return found
                continue
            match, child_scope = route.matches(scope)
            if match == Match.FULL:
                route_path = route.path
                child_routes = getattr(route, "routes", None)
                if child_routes:
                    merged_scope = {**scope, **child_scope}
                    child_name = _compat_get_route_name(merged_scope, child_routes, route_path)
                    return f"{route_path}{child_name}" if child_name else None
                return route_path
            if match == Match.PARTIAL and route_name is None:
                route_name = route.path
        return None

    prom_routing._get_route_name = _compat_get_route_name


_install_prometheus_router_compat()

Instrumentator(
    should_group_status_codes=False,
    should_ignore_untemplated=True,
    should_instrument_requests_inprogress=True,
    excluded_handlers=["/metrics"],
).instrument(app).expose(
    app,
    endpoint="/metrics",
    include_in_schema=False,
    tags=["Monitoring"],
)

@app.get("/", tags=["Health"])
def root():
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", tags=["Health"])
def health_check():
    """Report real runtime status for MongoDB, FAISS vector store, and external keys."""
    mongo_ok = db_manager.ping()
    return {
        "status": "ok" if mongo_ok else "degraded",
        "service": settings.app_name,
        "version": settings.app_version,
        "database": {
            "name": settings.database_name,
            "connected": mongo_ok,
        },
        "ai": {
            "disease_model": disease_classifier.get_model_status(),
            "llm_provider": settings.llm_provider,
            "llm_model_id": settings.llm_model_id,
            "llm_configured": bool(
                settings.llm_api_key.strip()
                or (
                    settings.llm_provider.strip().lower() == "huggingface"
                    and settings.huggingface_token.strip()
                )
            ),
            "embedding_model_id": settings.embedding_model_id,
            "vector_store": vector_store.get_status(),
        },
        "weather": {
            "api_key_configured": bool(settings.weather_api_key.strip()),
        },
    }
@app.get("/debug-config")
def debug_config():
    return {
        "llm_provider": settings.llm_provider,
        "llm_model_id": settings.llm_model_id,
        "llm_api_base": settings.llm_api_base,
        "llm_api_key_present": bool(settings.llm_api_key.strip())
    }
