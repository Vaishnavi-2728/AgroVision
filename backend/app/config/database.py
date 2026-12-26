import logging
from typing import Any, Optional

from fastapi import HTTPException, status
from pymongo import ASCENDING, DESCENDING, MongoClient
from pymongo.errors import PyMongoError

from app.config.settings import get_settings

logger = logging.getLogger(__name__)


class DatabaseManager:
    """Manages the PyMongo connection lifecycle and indexes for agrovision_db."""

    def __init__(self) -> None:
        self.client: Optional[MongoClient] = None
        self.db: Any = None
        self.connected: bool = False
        self.last_error: Optional[str] = None

    def connect(self) -> bool:
        settings = get_settings()
        try:
            self.client = MongoClient(
                settings.mongodb_url,
                serverSelectionTimeoutMS=settings.mongodb_server_selection_timeout_ms,
                connectTimeoutMS=settings.mongodb_server_selection_timeout_ms,
            )
            # Ping verifies server reachability early
            self.client.admin.command("ping")
            self.db = self.client[settings.database_name]
            self._ensure_indexes()
            self.connected = True
            self.last_error = None
            logger.info("Connected to MongoDB database '%s'.", settings.database_name)
            return True
        except PyMongoError as exc:
            self.connected = False
            self.last_error = str(exc)
            logger.warning(
                "MongoDB unavailable at '%s': %s. Endpoints requiring DB will return HTTP 503.",
                settings.mongodb_url,
                exc,
            )
            return False

    def _ensure_indexes(self) -> None:
        if self.db is None:
            return

        # users collection
        self.db["users"].create_index([("farmer_id", ASCENDING)], unique=True)
        self.db["users"].create_index([("user_id", ASCENDING)], unique=True, sparse=True)
        self.db["users"].create_index([("email", ASCENDING)], unique=True, sparse=True)

        # analyses collection
        self.db["analyses"].create_index([("analysis_id", ASCENDING)], unique=True)
        self.db["analyses"].create_index(
            [("farmer_id", ASCENDING), ("created_at", DESCENDING)]
        )
        self.db["analyses"].create_index(
            [("user_id", ASCENDING), ("created_at", DESCENDING)]
        )
        self.db["analyses"].create_index(
            [("farmer_id", ASCENDING), ("crop_type", ASCENDING)]
        )
        self.db["analyses"].create_index(
            [("farmer_id", ASCENDING), ("disease_status", ASCENDING)]
        )

        # chat_history collection
        self.db["chat_history"].create_index(
            [("conversation_id", ASCENDING), ("timestamp", ASCENDING)]
        )
        self.db["chat_history"].create_index(
            [("farmer_id", ASCENDING), ("timestamp", DESCENDING)]
        )

        # reports collection
        self.db["reports"].create_index([("report_id", ASCENDING)], unique=True)
        self.db["reports"].create_index(
            [("farmer_id", ASCENDING), ("generated_at", DESCENDING)]
        )

        # preferences collection
        self.db["preferences"].create_index([("farmer_id", ASCENDING)], unique=True)

        # crops collection (Crop Monitoring)
        self.db["crops"].create_index([("crop_id", ASCENDING)], unique=True)
        self.db["crops"].create_index(
            [("farmer_id", ASCENDING), ("created_at", DESCENDING)]
        )
        self.db["crops"].create_index(
            [("farmer_id", ASCENDING), ("crop_type", ASCENDING)]
        )

        # monitoring_records collection (Crop Monitoring)
        self.db["monitoring_records"].create_index([("record_id", ASCENDING)], unique=True)

        # crop_calendar_events collection (Crop Calendar)
        self.db["crop_calendar_events"].create_index([("event_id", ASCENDING)], unique=True)
        self.db["crop_calendar_events"].create_index(
            [("user_id", ASCENDING), ("scheduled_start_date", ASCENDING)]
        )
        self.db["crop_calendar_events"].create_index(
            [("user_id", ASCENDING), ("crop_id", ASCENDING), ("scheduled_start_date", ASCENDING)]
        )
        self.db["monitoring_records"].create_index(
            [("crop_id", ASCENDING), ("analyzed_at", DESCENDING)]
        )
        self.db["monitoring_records"].create_index(
            [("farmer_id", ASCENDING), ("analyzed_at", DESCENDING)]
        )

    def ping(self) -> bool:
        if self.client is None or self.db is None:
            return False
        try:
            self.client.admin.command("ping")
            self.connected = True
            self.last_error = None
            return True
        except PyMongoError as exc:
            self.connected = False
            self.last_error = str(exc)
            return False

    def close(self) -> None:
        if self.client is not None:
            self.client.close()
            self.client = None
            self.db = None
            self.connected = False


db_manager = DatabaseManager()


def get_database() -> Any:
    """FastAPI dependency returning the active MongoDB database handle."""
    if db_manager.db is None:
        db_manager.connect()
    if db_manager.db is None or not db_manager.connected:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail={
                "error": "database_unavailable",
                "message": (
                    "MongoDB is not reachable. Verify MONGODB_URL in backend/.env "
                    "and ensure the MongoDB service is running."
                ),
            },
        )
    return db_manager.db


def get_optional_database() -> Optional[Any]:
    """Return the database handle when available, or None without raising."""
    if db_manager.db is not None and db_manager.connected:
        return db_manager.db
    return None
