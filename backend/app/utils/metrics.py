import logging
from typing import Any

from prometheus_client import Gauge, REGISTRY

from app.models.user import USERS_COLLECTION

logger = logging.getLogger(__name__)

REGISTERED_USERS_METRIC_NAME = "agrovision_registered_users_total"


def _get_or_create_registered_users_gauge() -> Gauge:
    """Return the singleton Gauge without triggering duplicate registration."""
    existing = REGISTRY._names_to_collectors.get(REGISTERED_USERS_METRIC_NAME)
    if isinstance(existing, Gauge):
        return existing
    try:
        return Gauge(
            REGISTERED_USERS_METRIC_NAME,
            "Total number of registered users in the AgroVision MongoDB users collection",
        )
    except ValueError:
        collector = REGISTRY._names_to_collectors.get(REGISTERED_USERS_METRIC_NAME)
        if isinstance(collector, Gauge):
            return collector
        raise


registered_users_gauge: Gauge = _get_or_create_registered_users_gauge()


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
