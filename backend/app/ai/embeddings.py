import logging
from typing import List, Optional

import numpy as np

from app.config.settings import get_settings

logger = logging.getLogger(__name__)

BGE_M3_DIMENSION = 1024


class EmbeddingUnavailableError(Exception):
    """Raised when Sentence Transformers / BGE-M3 cannot be imported or loaded."""


class EmbeddingService:
    """
    Multilingual BAAI/bge-m3 dense embedding encoder (1024-dimensional, L2-normalized).
    Supports English, Telugu, Hindi, and 100+ languages for cosine-similarity retrieval.
    """

    def __init__(self) -> None:
        self._model: Optional[object] = None
        self._model_name: Optional[str] = None
        self.dimension: int = BGE_M3_DIMENSION

    def _ensure_loaded(self) -> None:
        settings = get_settings()
        target_model = settings.embedding_model_id.strip() or "BAAI/bge-m3"
        if self._model is not None and self._model_name == target_model:
            return

        try:
            from sentence_transformers import SentenceTransformer
        except ImportError as exc:
            raise EmbeddingUnavailableError(
                "sentence-transformers is not installed. Run pip install -r requirements.txt "
                "to enable BAAI/bge-m3 embeddings."
            ) from exc

        try:
            logger.info("Loading embedding model '%s'...", target_model)
            self._model = SentenceTransformer(target_model)
            self._model_name = target_model
            dim = self._model.get_sentence_embedding_dimension()
            if dim:
                self.dimension = int(dim)
        except Exception as exc:
            raise EmbeddingUnavailableError(
                f"Failed to load embedding model '{target_model}': {exc}"
            ) from exc

    def embed_texts(self, texts: List[str], batch_size: int = 16) -> np.ndarray:
        """Encode a batch of agricultural documents into normalized 1024-dim float32 vectors."""
        if not texts:
            return np.empty((0, self.dimension), dtype="float32")

        self._ensure_loaded()
        vectors = self._model.encode(  # type: ignore[union-attr]
            texts,
            batch_size=batch_size,
            convert_to_numpy=True,
            normalize_embeddings=True,
            show_progress_bar=False,
        )
        arr = np.asarray(vectors, dtype="float32")
        if arr.ndim == 1:
            arr = arr.reshape(1, -1)
        return arr

    def embed_query(self, query: str) -> np.ndarray:
        """Encode a user query (EN/TE/HI) into a normalized 1024-dim float32 vector."""
        return self.embed_texts([query], batch_size=1)[0]


embedding_service = EmbeddingService()
