import logging
from typing import Any

from prometheus_client import Gauge, REGISTRY

from app.config.settings import get_settings
from app.models.user import USERS_COLLECTION

logger = logging.getLogger(__name__)

REGISTERED_USERS_METRIC_NAME = "agrovision_registered_users_total"
DISEASE_MODEL_LOADED_METRIC_NAME = "agrovision_disease_model_loaded"
LLM_CONFIGURED_METRIC_NAME = "agrovision_llm_configured"


def _get_or_create_gauge(name: str, documentation: str) -> Gauge:
    """Return a singleton Gauge without triggering duplicate registration."""
    existing = REGISTRY._names_to_collectors.get(name)
    if isinstance(existing, Gauge):
        return existing
    try:
        return Gauge(name, documentation)
    except ValueError:
        collector = REGISTRY._names_to_collectors.get(name)
        if isinstance(collector, Gauge):
            return collector
        raise


registered_users_gauge: Gauge = _get_or_create_gauge(
    REGISTERED_USERS_METRIC_NAME,
    "Total number of registered users in the AgroVision MongoDB users collection",
)
disease_model_loaded_gauge: Gauge = _get_or_create_gauge(
    DISEASE_MODEL_LOADED_METRIC_NAME,
    "Whether the Sarox plant disease detection model is loaded into memory (1 = loaded, 0 = not loaded)",
)
llm_configured_gauge: Gauge = _get_or_create_gauge(
    LLM_CONFIGURED_METRIC_NAME,
    "Whether the Groq LLM provider configuration is present and valid (1 = configured, 0 = missing/invalid)",
)


def refresh_registered_users_metric(db: Any) -> int | None:
    """Query the MongoDB users collection count and update the Prometheus gauge."""
    if db is None:
        return None
    try:
        count = int(db[USERS_COLLECTION].count_documents({}))
        registered_users_gauge.set(count)
        return count
    except Exception as exc:
        logger.warning("Failed to refresh %s metric: %s", REGISTERED_USERS_METRIC_NAME, exc)
        return None


def set_disease_model_loaded_metric(loaded: bool) -> int:
    """Update the Prometheus gauge for Sarox disease model memory load state."""
    value = 1 if loaded else 0
    disease_model_loaded_gauge.set(value)
    logger.info("Updated %s metric to %d.", DISEASE_MODEL_LOADED_METRIC_NAME, value)
    return value


def refresh_llm_configured_metric(settings: Any = None) -> int:
    """Evaluate Groq LLM configuration from settings and update the Prometheus gauge."""
    cfg = settings or get_settings()
    provider = str(getattr(cfg, "llm_provider", "") or "").strip().lower()
    api_key = str(getattr(cfg, "llm_api_key", "") or "").strip()
    api_base = str(getattr(cfg, "llm_api_base", "") or "").strip()
    model_id = str(getattr(cfg, "llm_model_id", "") or "").strip()

    is_configured = provider == "groq" and bool(api_key) and bool(api_base) and bool(model_id)
    value = 1 if is_configured else 0
    llm_configured_gauge.set(value)
    logger.info(
        "Updated %s metric to %d (provider=%s).",
        LLM_CONFIGURED_METRIC_NAME,
        value,
        provider or "unset",
    )
    return value
