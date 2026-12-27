import base64
import logging
import time
from typing import Any, Dict, List, Optional

import httpx

from app.ai.vector_store import RetrievedChunk
from app.config.settings import get_settings

logger = logging.getLogger(__name__)

LANGUAGE_NAMES = {
    "en": "English",
    "te": "Telugu (తెలుగు)",
    "hi": "Hindi (हिंदी)",
}


class LLMServiceUnavailableError(Exception):
    """Raised when Qwen3.8-27B hosted inference is unconfigured or unreachable."""


def build_rag_system_prompt(
    language: str,
    location: str,
    retrieved: List[RetrievedChunk],
    has_image: bool = False,
) -> str:
    lang_label = LANGUAGE_NAMES.get(language, "English")
    if retrieved:
        context_blocks = [
            f"[{i + 1}] ({item.chunk.title} — source: {item.chunk.source}, relevance={item.score:.2f})\n"
            f"{item.chunk.text}"
            for i, item in enumerate(retrieved)
        ]
        context_text = "\n\n".join(context_blocks)
        grounding_rule = (
            "Base your answer primarily on the VERIFIED CONTEXT below. If a specific fact or "
            "chemical dosage is not covered by the context, explicitly state that you are unsure "
            "and recommend consulting a local agricultural extension officer instead of guessing."
        )
    else:
        context_text = "No matching verified context snippets were retrieved from the knowledge base."
        grounding_rule = (
            "No supporting reference was retrieved from the local agricultural knowledge base. "
            "Clearly communicate this uncertainty before sharing any general agricultural hygiene "
            "guidance, and do NOT invent pesticide dosages or unsupported claims."
        )

    image_instruction = (
        "The farmer has attached a plant/crop image. Inspect the visible symptoms in the image "
        "carefully, connect them with the verified context, and explain clearly what you observe "
        "and what remains uncertain without a lab test.\n"
        if has_image
        else ""
    )

    clean_location = (location or "").strip()
    if clean_location:
        location_line = (
            f"Farmer location: {clean_location}. Use this location for regional context, "
            "and always prioritize this current location over any older location mentioned in chat history.\n"
        )
    else:
        location_line = (
            "Farmer location: Not specified. Do NOT assume, guess, or mention any default city or "
            "location (such as Kanuru). If location-specific advice is needed, clearly state that "
            "the farmer's location is not specified and ask them to provide or set it in Settings.\n"
        )

    return (
        "You are AgroVision AI, a practical agricultural assistant helping farmers.\n"
        f"Always respond strictly in {lang_label}.\n"
        f"{location_line}"
        f"{image_instruction}"
        f"{grounding_rule}\n"
        "Keep explanations clear, practical, structured, and easy for farmers to act on.\n"
        "Only answer agriculture, plant health, soil, irrigation, weather-farming, pest, or "
        "fertilizer questions; politely redirect unrelated topics.\n\n"
        f"VERIFIED CONTEXT:\n{context_text}"
    )


def _resolve_provider_credentials() -> tuple[str, str, str, str]:
    settings = get_settings()
    provider = settings.llm_provider.strip().lower() or "huggingface"
    model_id = settings.llm_model_id.strip() or "Qwen/Qwen3.8-27B"
    api_base = settings.llm_api_base.strip().rstrip("/")
    api_key = settings.llm_api_key.strip()

    if not api_base:
        if provider == "openrouter":
            api_base = "https://openrouter.ai/api/v1"
        else:
            api_base = "https://router.huggingface.co/v1"

    # Allow Hugging Face token reuse when LLM_PROVIDER=huggingface and LLM_API_KEY is unset
    if not api_key and provider == "huggingface":
        api_key = settings.huggingface_token.strip()

    # OpenRouter uses lowercase slug `qwen/qwen3.8-27b`
    if provider == "openrouter" and model_id == "Qwen/Qwen3.8-27B":
        model_id = "qwen/qwen3.8-27b"

    return provider, api_base, api_key, model_id


def generate_rag_response(
    user_message: str,
    language: str,
    location: str,
    history: List[Dict[str, str]],
    retrieved: List[RetrievedChunk],
    image_bytes: Optional[bytes] = None,
    image_mime_type: str = "image/jpeg",
    image_data_url: Optional[str] = None,
) -> str:
    """
    Call Qwen/Qwen3.8-27B via a hosted OpenAI-compatible multimodal endpoint
    with retrieved BGE-M3 + FAISS agricultural context.
    """
    settings = get_settings()
    provider, api_base, api_key, model_id = _resolve_provider_credentials()

    if not api_key:
        raise LLMServiceUnavailableError(
            f"LLM_API_KEY is not configured for provider '{provider}' ({model_id}). "
            "Set LLM_API_KEY and LLM_API_BASE in backend/.env to use hosted Qwen3.8-27B inference "
            "(local 27B weights are not downloaded automatically)."
        )

    resolved_image_url = image_data_url
    if not resolved_image_url and image_bytes:
        b64 = base64.b64encode(image_bytes).decode("ascii")
        resolved_image_url = f"data:{image_mime_type};base64,{b64}"

    has_image = bool(resolved_image_url)
    system_prompt = build_rag_system_prompt(
        language=language,
        location=location,
        retrieved=retrieved,
        has_image=has_image,
    )

    messages: List[Dict[str, Any]] = [{"role": "system", "content": system_prompt}]

    for turn in history[-8:]:
        role = "assistant" if turn.get("role") in ("ai", "assistant") else "user"
        content = str(turn.get("content", "")).strip()
        if content:
            messages.append({"role": role, "content": content})

    # Append final user turn (multimodal content blocks if image is attached)
    if has_image:
        user_content: Any = [
            {"type": "text", "text": user_message.strip()},
            {"type": "image_url", "image_url": {"url": resolved_image_url}},
        ]
        # Replace last text turn if it duplicates user_message
        if messages and messages[-1].get("role") == "user" and messages[-1].get("content") == user_message.strip():
            messages[-1]["content"] = user_content
        else:
            messages.append({"role": "user", "content": user_content})
    else:
        if not messages or messages[-1].get("content") != user_message.strip():
            messages.append({"role": "user", "content": user_message.strip()})

    endpoint = f"{api_base}/chat/completions"
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json",
    }
    if provider == "openrouter":
        headers["HTTP-Referer"] = settings.frontend_url
        headers["X-Title"] = "AgroVision AI"

    payload = {
        "model": model_id,
        "messages": messages,
        "temperature": 0.3,
        "max_tokens": 450,
    }

    try:
        with httpx.Client(timeout=settings.llm_timeout_seconds) as client:
            resp = client.post(endpoint, headers=headers, json=payload)
            if resp.status_code == 429:
                retry_after = float(resp.headers.get("retry-after", "2") or "2")
                time.sleep(min(max(retry_after, 1.0), 3.5))
                resp = client.post(endpoint, headers=headers, json=payload)
            resp.raise_for_status()
            data = resp.json()
    except httpx.HTTPStatusError as exc:
        detail = exc.response.text[:300] if exc.response is not None else str(exc)
        logger.error("Hosted Qwen3.8-27B HTTP error (%s): %s", exc.response.status_code, detail)
        raise LLMServiceUnavailableError(
            f"Hosted Qwen3.8-27B provider '{provider}' returned HTTP {exc.response.status_code}: {detail}"
        ) from exc
    except httpx.HTTPError as exc:
        logger.error("Hosted Qwen3.8-27B request failed: %s", exc)
        raise LLMServiceUnavailableError(
            f"Failed to reach hosted Qwen3.8-27B endpoint ({api_base}): {exc}"
        ) from exc

    choices = data.get("choices") or []
    content = choices[0].get("message", {}).get("content") if choices else None
    if not content:
        raise LLMServiceUnavailableError(
            f"Hosted Qwen3.8-27B endpoint returned an empty response: {data}"
        )
    return str(content).strip()
