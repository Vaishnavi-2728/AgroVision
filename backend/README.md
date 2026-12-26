# AgroVision AI – Backend (FastAPI + MongoDB + Sarox + Qwen3.8-27B + BGE-M3 + FAISS)

Modular FastAPI backend for **AgroVision AI – Intelligent Crop and Plant Health Assistant**, integrated with your completed React frontend in `../frontend/`.

---

## 1. Finalized AI Model Architecture

| Capability | Model / Technology | Execution Mode |
|---|---|---|
| **Plant Disease Detection** | `sarang-sketch/sarox-agriDetect` | Local CPU via **ONNX Runtime** (`huggingface_hub` + official `inference.py`) |
| **Multimodal Chatbot, RAG & Image Q&A** | `Qwen/Qwen3.8-27B` | **Hosted OpenAI-compatible inference** (Hugging Face Router / OpenRouter / custom vLLM) |
| **Text Embeddings** | `BAAI/bge-m3` | Local via `sentence-transformers` (**1024-dim** normalized dense vectors; EN/TE/HI) |
| **Vector Search** | **FAISS** (`IndexFlatIP`) | Local persisted index (`data/faiss/agrovision.index` + `.meta.json`) |
| **Weather & Advisories** | **OpenWeatherMap API** | Live HTTPX requests |
| **PDF Reports** | **ReportLab** | Server-side PDF export (`generated_reports/`) |

---

## 2. Folder Structure

```text
backend/
├── app/
│   ├── main.py
│   ├── config/          # settings.py, database.py
│   ├── models/          # MongoDB document builders (users, analyses, chat_history, reports, preferences)
│   ├── schemas/         # Pydantic v2 schemas
│   ├── routes/          # FastAPI routers
│   ├── services/        # Business logic services
│   ├── ai/              # disease_model.py (Sarox), llm_service.py (Qwen3.8-27B), embeddings.py (BGE-M3), vector_store.py (FAISS)
│   └── utils/           # file_handler.py, pdf_generator.py
├── data/
│   ├── knowledge_base/  # disease_catalog.json, agronomy_guides.md
│   ├── faiss/           # agrovision.index + agrovision.index.meta.json
│   └── models/          # Cached Sarox ONNX files (gitignored)
├── uploads/             # Validated uploaded plant images
├── generated_reports/   # Generated ReportLab PDF files
├── tests/               # Pytest API & AI test suite
├── .env.example
├── requirements.txt
└── README.md
```

---

## 3. Environment Setup & Installation

Requires **Python 3.10+** (tested on Python 3.12).

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
```

---

## 4. Model & Provider Configuration

### Plant Disease Detection (`sarang-sketch/sarox-agriDetect`)
- Automatically downloads `inference.py`, `config.json`, and `model.onnx` (~19.5 MB) via `huggingface_hub.snapshot_download(..., local_dir=...)` into `data/models/sarox-agriDetect`.
- Uses the repository's official `load_model()`, `predict_image()`, and `assess_plant()` functions with **ONNX Runtime** on CPU (no GPU required).
- Supports all 6 crops (`Rice`, `Tomato`, `Cotton`, `Chili`, `Maize`, `Wheat`) and handles `success`, `uncertain`, `unknown`, and `InvalidImageError`.
- Multi-image plant assessment is available at `POST /api/disease-detection/assess-plant`.

### Qwen3.8-27B (`Qwen/Qwen3.8-27B`)
- **Do not** download the 27B weights locally unless you have dedicated GPU hardware (~56 GB VRAM in BF16 or ~28 GB in FP8/INT4).
- Configure a hosted OpenAI-compatible provider in `backend/.env`:
  - **Hugging Face Router:**
    ```env
    LLM_PROVIDER=huggingface
    LLM_API_BASE=https://router.huggingface.co/v1
    LLM_MODEL_ID=Qwen/Qwen3.8-27B
    LLM_API_KEY=hf_your_token_here
    ```
  - **OpenRouter:**
    ```env
    LLM_PROVIDER=openrouter
    LLM_API_BASE=https://openrouter.ai/api/v1
    LLM_MODEL_ID=qwen/qwen3.8-27b
    LLM_API_KEY=sk-or-your_key_here
    ```
- Supports both text RAG (`POST /api/assistant/chat`) and multimodal image + question queries (`POST /api/assistant/chat/multimodal`).

### BGE-M3 (`BAAI/bge-m3`) + FAISS
Pre-build the 1024-dimensional FAISS index from `data/knowledge_base/`:
```powershell
python -c "from app.ai.vector_store import vector_store; vector_store.build_or_load(force_rebuild=True)"
```

---

## 5. Running & Testing

Start the server:
```powershell
uvicorn app.main:app --reload
```
- Health check: `http://localhost:8000/health`
- Swagger UI: `http://localhost:8000/docs`

Run tests:
```powershell
pytest -v
```
