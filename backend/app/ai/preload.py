"""
Build-time / startup preload utility for Render deployment.
Caches Sarox AgriDetector ONNX files locally and ensures the FAISS index is ready.
Usage:
    python -m app.ai.preload
"""

import logging

from app.ai.disease_model import disease_classifier
from app.ai.vector_store import vector_store
from app.config.settings import get_settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger(__name__)


def main() -> None:
    settings = get_settings()
    settings.ensure_directories()

    disease_classifier.catalog.load()
    try:
        disease_classifier._ensure_loaded()
        logger.info("Preloaded Sarox AgriDetector: %s", disease_classifier.get_model_status())
    except Exception as exc:
        logger.warning("Could not preload Sarox AgriDetector: %s", exc)

    try:
        ready = vector_store.build_or_load(force_rebuild=False)
        logger.info("FAISS vector store ready=%s status=%s", ready, vector_store.get_status())
    except Exception as exc:
        logger.warning("Could not initialize FAISS vector store: %s", exc)


if __name__ == "__main__":
    main()
