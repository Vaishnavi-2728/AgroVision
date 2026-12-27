import logging
from typing import List, Optional

import httpx
import numpy as np

from app.config.settings import get_settings

logger = logging.getLogger(__name__)

BGE_M3_DIMENSION = 1024


class EmbeddingUnavailableError(Exception):
    """Raised when BGE-M3 embeddings cannot be generated locally or via Hugging Face API."""


class EmbeddingService:
    """
    Multilingual BAAI/bge-m3 dense embedding encoder (1024-dimensional, L2-normalized).
    Supports local SentenceTransformers or hosted Hugging Face Inference API
    (recommended for low-memory 512 MB hosts such as Render Free tier).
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
                "to enable local BAAI/bge-m3 embeddings."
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

    @staticmethod
    def _l2_normalize(arr: np.ndarray) -> np.ndarray:
        norms = np.linalg.norm(arr, axis=1, keepdims=True)
        norms = np.where(norms == 0, 1.0, norms)
        return (arr / norms).astype("float32")

    def _embed_via_huggingface_api(self, texts: List[str]) -> np.ndarray:
        settings = get_settings()
        token = settings.huggingface_token.strip()
        if not token:
            raise EmbeddingUnavailableError(
                "HUGGINGFACE_TOKEN is required for hosted BAAI/bge-m3 embeddings."
            )
        model_id = settings.embedding_model_id.strip() or "BAAI/bge-m3"
        url = f"https://router.huggingface.co/hf-inference/models/{model_id}/pipeline/feature-extraction"
        headers = {"Authorization": f"Bearer {token}"}
        try:
            with httpx.Client(timeout=30.0) as client:
                resp = client.post(url, headers=headers, json={"inputs": texts})
                resp.raise_for_status()
                data = resp.json()
        except Exception as exc:
            raise EmbeddingUnavailableError(
                f"Hosted BAAI/bge-m3 embedding request failed: {exc}"
            ) from exc

        arr = np.asarray(data, dtype="float32")
        if arr.ndim == 1:
            arr = arr.reshape(1, -1)
        if arr.ndim == 3:
            # Mean-pool token embeddings if model returns [batch, seq, dim]
            arr = arr.mean(axis=1)
        if arr.shape[1] != self.dimension:
            raise EmbeddingUnavailableError(
                f"Expected {self.dimension}-dim embeddings, got {arr.shape[1]}."
            )
        return self._l2_normalize(arr)

    def embed_texts(self, texts: List[str], batch_size: int = 16) -> np.ndarray:
        """Encode a batch of agricultural documents into normalized 1024-dim float32 vectors."""
        if not texts:
            return np.empty((0, self.dimension), dtype="float32")

        import os

        settings = get_settings()
        provider = settings.embedding_provider.strip().lower() or "auto"

        if provider == "lexical":
            raise EmbeddingUnavailableError("Lexical retrieval mode enabled (EMBEDDING_PROVIDER=lexical).")

        if provider == "huggingface":
            return self._embed_via_huggingface_api(texts)

        # Render Free/Starter instances have 512 MB RAM; loading local BAAI/bge-m3 (~2.2 GB)
        # triggers an OOM kill (502 Bad Gateway / Failed to fetch). Prefer hosted or lexical fallback.
        if provider == "auto" and os.getenv("RENDER", "").lower() == "true":
            if settings.huggingface_token.strip():
                return self._embed_via_huggingface_api(texts)
            raise EmbeddingUnavailableError("Skipping local BAAI/bge-m3 on Render 512 MB host.")

        try:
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
        except EmbeddingUnavailableError:
            if provider == "auto" and settings.huggingface_token.strip():
                return self._embed_via_huggingface_api(texts)
            raise

    def embed_query(self, query: str) -> np.ndarray:
        """Encode a user query (EN/TE/HI) into a normalized 1024-dim float32 vector."""
        return self.embed_texts([query], batch_size=1)[0]


embedding_service = EmbeddingService()
