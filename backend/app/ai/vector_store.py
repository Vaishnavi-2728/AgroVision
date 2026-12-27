import json
import logging
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import numpy as np

from app.ai.embeddings import BGE_M3_DIMENSION, EmbeddingUnavailableError, embedding_service
from app.config.settings import get_settings

logger = logging.getLogger(__name__)


@dataclass
class KnowledgeChunk:
    doc_id: str
    source: str
    title: str
    text: str
    metadata: Dict[str, Any] = field(default_factory=dict)


@dataclass
class RetrievedChunk:
    chunk: KnowledgeChunk
    score: float


def _load_knowledge_chunks(kb_dir: Path) -> List[KnowledgeChunk]:
    """Read Markdown and JSON files from data/knowledge_base into searchable documents."""
    chunks: List[KnowledgeChunk] = []
    if not kb_dir.exists():
        return chunks

    for md_file in sorted(kb_dir.glob("*.md")):
        raw = md_file.read_text(encoding="utf-8")
        current_title = md_file.stem.replace("_", " ").title()
        buffer: List[str] = []

        def flush() -> None:
            text = "\n".join(buffer).strip()
            if text:
                chunks.append(
                    KnowledgeChunk(
                        doc_id=f"{md_file.stem}-{len(chunks)}",
                        source=md_file.name,
                        title=current_title,
                        text=f"{current_title}\n{text}",
                        metadata={"type": "guide", "file": md_file.name},
                    )
                )

        for line in raw.splitlines():
            if line.startswith("## "):
                flush()
                buffer = []
                current_title = line.removeprefix("## ").strip()
            elif line.startswith("# "):
                continue
            else:
                buffer.append(line)
        flush()

    catalog_file = kb_dir / "disease_catalog.json"
    if catalog_file.exists():
        data = json.loads(catalog_file.read_text(encoding="utf-8"))
        for key, entry in data.get("classes", {}).items():
            if "alias" in entry:
                continue
            text = (
                f"{entry.get('crop')} - {entry.get('disease_name')} ({entry.get('status')}). "
                f"Symptoms: {entry.get('visible_symptoms')} "
                f"Causes: {entry.get('possible_causes')} "
                f"Prevention: {entry.get('preventive_measures')} "
                f"Actions: {entry.get('recommended_actions')}"
            )
            chunks.append(
                KnowledgeChunk(
                    doc_id=f"catalog-{key}",
                    source="disease_catalog.json",
                    title=f"{entry.get('crop')} – {entry.get('disease_name')}",
                    text=text,
                    metadata={
                        "type": "disease_catalog",
                        "crop": entry.get("crop"),
                        "status": entry.get("status"),
                        "severity": entry.get("severity"),
                    },
                )
            )

    return chunks


class VectorStore:
    """
    FAISS IndexFlatIP (cosine similarity via L2-normalized BAAI/bge-m3 1024-dim vectors)
    with separate document metadata persistence (`agrovision.index` + `agrovision.index.meta.json`).
    """

    def __init__(self, expected_dim: int = BGE_M3_DIMENSION) -> None:
        self._index: Optional[Any] = None
        self._chunks: List[KnowledgeChunk] = []
        self._ready: bool = False
        self._mode: str = "uninitialized"
        self.expected_dim: int = expected_dim

    def _index_files(self) -> Tuple[Path, Path]:
        settings = get_settings()
        index_path = settings.faiss_index_file
        meta_path = settings.faiss_metadata_file
        index_path.parent.mkdir(parents=True, exist_ok=True)
        return index_path, meta_path

    def _save(self) -> None:
        import faiss

        if self._index is None:
            return
        settings = get_settings()
        index_path, meta_path = self._index_files()
        faiss.write_index(self._index, str(index_path))
        meta_payload = {
            "embedding_model": settings.embedding_model_id,
            "dimension": int(self._index.d),
            "count": len(self._chunks),
            "documents": [
                {
                    "doc_id": c.doc_id,
                    "source": c.source,
                    "title": c.title,
                    "text": c.text,
                    "metadata": c.metadata,
                }
                for c in self._chunks
            ],
        }
        meta_path.write_text(
            json.dumps(meta_payload, ensure_ascii=False, indent=2),
            encoding="utf-8",
        )

    def build_or_load(self, force_rebuild: bool = False) -> bool:
        settings = get_settings()
        index_path, meta_path = self._index_files()

        try:
            import faiss
        except ImportError:
            logger.warning("faiss-cpu is not installed; FAISS vector search disabled.")
            return False

        if not force_rebuild and index_path.exists() and meta_path.exists():
            try:
                loaded_index = faiss.read_index(str(index_path))
                meta_payload = json.loads(meta_path.read_text(encoding="utf-8"))
                # Reject stale indexes from previous embedding models (e.g. 384-dim MiniLM)
                if (
                    loaded_index.d != self.expected_dim
                    or meta_payload.get("embedding_model") != settings.embedding_model_id
                ):
                    logger.info(
                        "Existing FAISS index (dim=%s, model=%s) does not match %s (dim=%d); rebuilding.",
                        loaded_index.d,
                        meta_payload.get("embedding_model"),
                        settings.embedding_model_id,
                        self.expected_dim,
                    )
                else:
                    self._index = loaded_index
                    self._chunks = [
                        KnowledgeChunk(**doc) for doc in meta_payload.get("documents", [])
                    ]
                    self._ready = True
                    self._mode = "faiss_bge_m3"
                    logger.info(
                        "Loaded FAISS BGE-M3 index (%d docs, dim=%d) from %s.",
                        len(self._chunks),
                        loaded_index.d,
                        index_path,
                    )
                    return True
            except Exception as exc:
                logger.warning("Failed loading cached FAISS index (%s); rebuilding.", exc)

        chunks = _load_knowledge_chunks(settings.knowledge_base_path)
        if not chunks:
            logger.warning("Knowledge base is empty at %s.", settings.knowledge_base_path)
            return False

        self._chunks = chunks
        try:
            vectors = embedding_service.embed_texts([c.text for c in chunks])
        except EmbeddingUnavailableError as exc:
            logger.warning(
                "Embedding model unavailable (%s); enabling lexical knowledge-base fallback (%d chunks).",
                exc,
                len(chunks),
            )
            self._index = None
            self._ready = True
            self._mode = "lexical_fallback"
            return True

        dim = int(vectors.shape[1])
        if dim != self.expected_dim:
            raise ValueError(
                f"Expected {self.expected_dim}-dim embeddings from {settings.embedding_model_id}, "
                f"but received {dim}-dim vectors."
            )

        index = faiss.IndexFlatIP(dim)
        index.add(np.asarray(vectors, dtype="float32"))
        self._index = index
        self._chunks = chunks
        self._ready = True
        self._mode = "faiss_bge_m3"
        self._save()
        logger.info(
            "Built FAISS BGE-M3 index with %d documents (dim=%d) at %s.",
            len(chunks),
            dim,
            index_path,
        )
        return True

    def add_documents(self, documents: List[KnowledgeChunk]) -> int:
        """Embed and append additional agricultural documents to the FAISS index."""
        if not documents:
            return 0

        import faiss

        vectors = embedding_service.embed_texts([d.text for d in documents])
        dim = int(vectors.shape[1])

        if self._index is None:
            self._index = faiss.IndexFlatIP(dim)
            self._chunks = []

        if self._index.d != dim:
            raise ValueError(
                f"Vector dimension mismatch: index expects {self._index.d}, got {dim}."
            )

        self._index.add(np.asarray(vectors, dtype="float32"))
        self._chunks.extend(documents)
        self._ready = True
        self._save()
        return len(documents)

    @staticmethod
    def _lexical_search(query: str, chunks: List[KnowledgeChunk], top_k: int) -> List[RetrievedChunk]:
        import re

        tokens = {t for t in re.findall(r"[a-zA-Z0-9\u0900-\u097F\u0C00-\u0C7F]+", query.lower()) if len(t) > 2}
        if not tokens:
            return []
        scored: List[RetrievedChunk] = []
        for chunk in chunks:
            hay = f"{chunk.title} {chunk.text}".lower()
            hits = sum(1 for t in tokens if t in hay)
            if hits > 0:
                score = min(0.95, hits / max(len(tokens), 1))
                scored.append(RetrievedChunk(chunk=chunk, score=float(score)))
        scored.sort(key=lambda r: r.score, reverse=True)
        return scored[:top_k]

    def search(
        self, query: str, top_k: Optional[int] = None, min_score: Optional[float] = None
    ) -> List[RetrievedChunk]:
        settings = get_settings()
        k = top_k or settings.rag_top_k
        threshold = settings.rag_min_score if min_score is None else min_score

        if not self._ready:
            if not self.build_or_load():
                return []

        if not self._chunks:
            return []

        if self._index is None:
            return self._lexical_search(query, self._chunks, k)

        try:
            query_vec = embedding_service.embed_query(query).reshape(1, -1)
        except EmbeddingUnavailableError:
            return self._lexical_search(query, self._chunks, k)

        scores, indices = self._index.search(
            np.asarray(query_vec, dtype="float32"), min(k, len(self._chunks))
        )
        results: List[RetrievedChunk] = []
        for score, idx in zip(scores[0], indices[0]):
            if idx < 0 or idx >= len(self._chunks):
                continue
            if float(score) >= threshold:
                results.append(RetrievedChunk(chunk=self._chunks[idx], score=float(score)))
        return results

    @property
    def chunk_count(self) -> int:
        return len(self._chunks)

    @property
    def is_ready(self) -> bool:
        return self._ready

    def get_status(self) -> Dict[str, Any]:
        settings = get_settings()
        return {
            "ready": self._ready,
            "mode": self._mode,
            "embedding_model": settings.embedding_model_id,
            "dimension": self._index.d if self._index is not None else self.expected_dim,
            "chunks_indexed": len(self._chunks),
            "index_path": str(settings.faiss_index_file),
        }


vector_store = VectorStore()
