import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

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


@asynccontextmanager
async def lifespan(_app: FastAPI):
    settings = get_settings()
    settings.ensure_directories()

    # Load verified disease metadata catalog
    disease_classifier.catalog.load()

    # Connect to MongoDB (gracefully logs warning if MongoDB is offline)
    db_manager.connect()

    # Load persisted BGE-M3 FAISS index if already built
    if settings.faiss_index_file.exists() and settings.faiss_metadata_file.exists():
        vector_store.build_or_load(force_rebuild=False)

    logger.info("AgroVision AI backend started.")
    yield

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

# Serve uploaded plant images safely
app.mount(
    "/uploads",
    StaticFiles(directory=str(settings.upload_path)),
    name="uploads",
)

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
app.include_router(disease_routes.router)
app.include_router(assistant_routes.router)
app.include_router(weather_routes.router)
app.include_router(report_routes.router)
app.include_router(history_routes.router)
app.include_router(preferences_routes.router)
app.include_router(hybrid_disease_routes.router)
app.include_router(crop_monitoring_routes.router)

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
