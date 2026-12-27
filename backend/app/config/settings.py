from functools import lru_cache
from pathlib import Path
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


BACKEND_ROOT = Path(__file__).resolve().parent.parent.parent


class Settings(BaseSettings):
    """Application settings loaded strictly from environment variables / .env."""

    model_config = SettingsConfigDict(
        env_file=str(BACKEND_ROOT / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
        case_sensitive=False,
    )

    # App metadata
    app_name: str = "AgroVision AI Backend"
    app_version: str = "2.0.0"

    # MongoDB
    mongodb_url: str = "mongodb://localhost:27017"
    database_name: str = "agrovision_db"
    mongodb_server_selection_timeout_ms: int = 3000

    # Default single-farmer identifier (legacy fallback only; authenticated routes require JWT)
    default_farmer_id: str = "farmer-default-001"

    # JWT Authentication
    jwt_secret_key: str = ""
    jwt_expire_minutes: int = 1440

    # Plant Disease Detection (Sarox AgriDetector via Hugging Face Hub + ONNX Runtime)
    disease_model_id: str = "sarang-sketch/sarox-agriDetect"
    huggingface_token: str = ""
    disease_confidence_threshold: float = 0.60
    preload_disease_model: bool = True

    # Multimodal LLM & RAG Answer Generation (Qwen/Qwen3.8-27B via Hosted Provider)
    llm_model_id: str = "Qwen/Qwen3.8-27B"
    llm_api_base: str = "https://router.huggingface.co/v1"
    llm_api_key: str = ""
    llm_provider: str = "huggingface"
    llm_timeout_seconds: float = 60.0

    # Text Embeddings & Vector Search (BAAI/bge-m3 = 1024-dim + FAISS)
    embedding_model_id: str = "BAAI/bge-m3"
    embedding_provider: str = "auto"  # auto | local | huggingface
    faiss_index_path: str = "data/faiss/agrovision.index"
    knowledge_base_dir: str = "data/knowledge_base"
    rag_top_k: int = 4
    rag_min_score: float = 0.35

    # Weather (OpenWeatherMap)
    weather_api_key: str = ""
    weather_api_base_url: str = "https://api.openweathermap.org"

    # CORS & Public Backend URL
    frontend_url: str = "http://localhost:5173"
    backend_url: str = "http://localhost:8000"

    # File storage
    upload_dir: str = "uploads"
    report_dir: str = "generated_reports"
    max_upload_size_mb: int = 10

    @property
    def max_upload_size_bytes(self) -> int:
        return self.max_upload_size_mb * 1024 * 1024

    @property
    def upload_path(self) -> Path:
        p = Path(self.upload_dir)
        return p if p.is_absolute() else BACKEND_ROOT / p

    @property
    def report_path(self) -> Path:
        p = Path(self.report_dir)
        return p if p.is_absolute() else BACKEND_ROOT / p

    @property
    def faiss_index_file(self) -> Path:
        p = Path(self.faiss_index_path)
        return p if p.is_absolute() else BACKEND_ROOT / p

    @property
    def faiss_metadata_file(self) -> Path:
        return self.faiss_index_file.with_suffix(".meta.json")

    @property
    def knowledge_base_path(self) -> Path:
        p = Path(self.knowledge_base_dir)
        return p if p.is_absolute() else BACKEND_ROOT / p

    @property
    def cors_origins(self) -> List[str]:
        origins = {
            origin.strip().rstrip("/")
            for origin in self.frontend_url.split(",")
            if origin.strip()
        }
        if "http://localhost:5173" in origins:
            origins.add("http://127.0.0.1:5173")
        return sorted(origins)

    def ensure_directories(self) -> None:
        self.upload_path.mkdir(parents=True, exist_ok=True)
        self.report_path.mkdir(parents=True, exist_ok=True)
        self.faiss_index_file.parent.mkdir(parents=True, exist_ok=True)
        self.knowledge_base_path.mkdir(parents=True, exist_ok=True)


@lru_cache
def get_settings() -> Settings:
    return Settings()


def resolve_farmer_id(x_farmer_id: str | None = None) -> str:
    """Use per-client X-Farmer-Id header when provided; otherwise fall back to DEFAULT_FARMER_ID."""
    if x_farmer_id and x_farmer_id.strip():
        return x_farmer_id.strip()[:80]
    return get_settings().default_farmer_id
