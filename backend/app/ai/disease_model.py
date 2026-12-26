import importlib.util
import json
import logging
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

from PIL import Image

from app.config.settings import BACKEND_ROOT, get_settings

logger = logging.getLogger(__name__)


class ModelUnavailableError(Exception):
    """Raised when Sarox AgriDetector cannot be downloaded or loaded."""

    def __init__(self, message: str, model_id: str = "") -> None:
        super().__init__(message)
        self.model_id = model_id


class UnsupportedPlantPartError(Exception):
    """Raised when a plant part is not supported for a given crop in Sarox."""

    def __init__(self, message: str, supported_parts: Sequence[str]) -> None:
        super().__init__(message)
        self.supported_parts = tuple(supported_parts)


# Maps AgroVision's 6 UI crop names to Sarox AgriDetector's internal crop keys
AGROVISION_TO_SAROX_CROP: Dict[str, str] = {
    "Rice": "rice",
    "Tomato": "tomato",
    "Cotton": "cotton",
    "Chili": "chilli",
    "Maize": "maize",
    "Wheat": "wheat",
}

SAROX_TO_AGROVISION_CROP: Dict[str, str] = {
    "rice": "Rice",
    "tomato": "Tomato",
    "cotton": "Cotton",
    "chilli": "Chili",
    "maize": "Maize",
    "wheat": "Wheat",
}

SAROX_TO_AGROVISION_PART: Dict[str, str] = {
    "leaf": "Leaf",
    "stem": "Stem",
    "fruit": "Fruit",
    "flower": "Other",
    "root": "Other",
    "whole_plant": "Other",
}


class DiseaseKnowledgeCatalog:
    """Loads verified agricultural reference info from data/knowledge_base/disease_catalog.json."""

    def __init__(self) -> None:
        self._classes: Dict[str, Dict[str, Any]] = {}
        self._sources: List[str] = []
        self._loaded: bool = False

    def load(self) -> None:
        settings = get_settings()
        catalog_path = settings.knowledge_base_path / "disease_catalog.json"
        if not catalog_path.exists():
            logger.warning("Disease catalog not found at %s", catalog_path)
            self._classes = {}
            self._loaded = True
            return

        payload = json.loads(catalog_path.read_text(encoding="utf-8"))
        self._classes = payload.get("classes", {})
        self._sources = payload.get("_meta", {}).get("sources", [])
        self._loaded = True

    def lookup(
        self,
        crop: str,
        raw_class_id: str = "",
        condition: str = "",
    ) -> Optional[Dict[str, Any]]:
        if not self._loaded:
            self.load()

        # 1. Exact Sarox class ID lookup (e.g. "rice|leaf|blast")
        candidates = []
        if raw_class_id:
            candidates.append(raw_class_id)
            candidates.append(f"{crop}::{raw_class_id}")
        if condition:
            candidates.append(f"{crop}::{condition}")
            candidates.append(f"{crop}::{condition.replace('_', ' ').title()}")

        for candidate in candidates:
            entry = self._classes.get(candidate)
            if not entry:
                lowered = candidate.lower()
                for k, v in self._classes.items():
                    if k.lower() == lowered:
                        entry = v
                        break
            if entry:
                if "alias" in entry:
                    entry = self._classes.get(entry["alias"])
                if entry:
                    return entry

        # 2. Fuzzy match on condition name within the same crop
        if condition:
            norm_cond = condition.lower().replace("_", " ").strip()
            for k, v in self._classes.items():
                if "alias" in v:
                    continue
                if v.get("crop", "").lower() == crop.lower():
                    d_name = v.get("disease_name", "").lower()
                    if norm_cond in d_name or d_name in norm_cond:
                        return v

        return None

    @property
    def sources(self) -> List[str]:
        if not self._loaded:
            self.load()
        return list(self._sources)


class SaroxDiseaseDetector:
    """
    Official Sarox AgriDetector (`sarang-sketch/sarox-agriDetect`) integration
    using huggingface_hub + ONNX Runtime (`inference.py`: load_model, predict_image, assess_plant).
    """

    def __init__(self) -> None:
        self._inference_mod: Any = None
        self._model: Any = None
        self._model_dir: Optional[Path] = None
        self.catalog = DiseaseKnowledgeCatalog()

    @property
    def default_local_dir(self) -> Path:
        return BACKEND_ROOT / "data" / "models" / "sarox-agriDetect"

    def _ensure_loaded(self) -> None:
        if self._model is not None and self._inference_mod is not None:
            return

        settings = get_settings()
        model_id = settings.disease_model_id.strip() or "sarang-sketch/sarox-agriDetect"
        local_dir = self.default_local_dir

        try:
            from huggingface_hub import snapshot_download
        except ImportError as exc:
            raise ModelUnavailableError(
                "huggingface_hub is not installed. Run pip install -r requirements.txt.",
                model_id=model_id,
            ) from exc

        # Download only if inference.py / model.onnx / config.json are not already present locally
        required_files = [
            local_dir / "inference.py",
            local_dir / "config.json",
            local_dir / "model.onnx",
        ]
        if not all(p.exists() for p in required_files):
            try:
                token = settings.huggingface_token.strip() or None
                local_dir.mkdir(parents=True, exist_ok=True)
                snapshot_download(
                    repo_id=model_id,
                    local_dir=str(local_dir),
                    allow_patterns=["inference.py", "config.json", "model.onnx", "*.json"],
                    token=token,
                )
            except Exception as exc:
                raise ModelUnavailableError(
                    f"Failed to download Sarox AgriDetector '{model_id}' from Hugging Face: {exc}",
                    model_id=model_id,
                ) from exc

        inference_path = local_dir / "inference.py"
        if not inference_path.exists():
            raise ModelUnavailableError(
                f"Official inference.py not found in {local_dir}.",
                model_id=model_id,
            )

        try:
            spec = importlib.util.spec_from_file_location("sarox_inference", str(inference_path))
            if spec is None or spec.loader is None:
                raise RuntimeError("Could not create module spec for sarox inference.py")
            module = importlib.util.module_from_spec(spec)
            sys.modules["sarox_inference"] = module
            spec.loader.exec_module(module)
            loaded_model = module.load_model(str(local_dir))
        except Exception as exc:
            raise ModelUnavailableError(
                f"Failed to load Sarox AgriDetector ONNX model from {local_dir}: {exc}",
                model_id=model_id,
            ) from exc

        self._inference_mod = module
        self._model = loaded_model
        self._model_dir = local_dir
        logger.info(
            "Loaded Sarox AgriDetector (%s, version=%s, %d classes).",
            model_id,
            getattr(loaded_model, "version", "unknown"),
            len(getattr(loaded_model, "classes", [])),
        )

    def get_model_status(self) -> Dict[str, Any]:
        settings = get_settings()
        local_ready = all(
            (self.default_local_dir / name).exists()
            for name in ("inference.py", "config.json", "model.onnx")
        )
        return {
            "model_id": settings.disease_model_id,
            "runtime": "onnxruntime",
            "local_files_cached": local_ready,
            "loaded_in_memory": self._model is not None,
            "model_version": getattr(self._model, "version", None),
            "supported_crops": list(AGROVISION_TO_SAROX_CROP.keys()),
            "supported_parts": ["Leaf", "Stem", "Fruit", "Other"],
        }

    def _map_top_predictions(self, items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        return [
            {
                "label": str(item.get("class") or item.get("condition") or ""),
                "display_name": item.get("display_name"),
                "confidence_score": round(float(item.get("confidence", item.get("probability", 0.0))), 4),
            }
            for item in items
        ]

    def predict(
        self, image: Image.Image, crop: str, plant_part: str
    ) -> Dict[str, Any]:
        self._ensure_loaded()
        settings = get_settings()
        model_id = settings.disease_model_id

        try:
            raw = self._inference_mod.predict_image(image, self._model)
        except Exception as exc:
            if type(exc).__name__ == "InvalidImageError":
                raise ValueError(str(exc)) from exc
            raise ModelUnavailableError(
                f"Sarox AgriDetector inference error: {exc}",
                model_id=model_id,
            ) from exc

        status_flag = str(raw.get("status", "uncertain")).lower()
        confidence = float(raw.get("confidence", 0.0))
        top_preds = self._map_top_predictions(raw.get("top_predictions", []))
        possible_conds = self._map_top_predictions(raw.get("possible_conditions_95", []))

        if status_flag == "unknown":
            return {
                "model_used": model_id,
                "raw_label": None,
                "detected_crop": crop,
                "detected_part": plant_part,
                "detected_disease": "Unknown / Not a Plant",
                "disease_status": "Unknown",
                "severity": "Unknown",
                "confidence_score": round(confidence, 4),
                "visible_symptoms": "No recognizable plant tissue was detected in this image.",
                "possible_causes": str(
                    raw.get(
                        "message",
                        "This photo does not look like any plant part the model was trained on.",
                    )
                ),
                "preventive_measures": (
                    "Capture a focused, well-lit close-up photo of the crop leaf, stem, or fruit."
                ),
                "recommended_actions": (
                    "Upload a valid plant photograph and try again. Do not apply treatments based "
                    "on an unrecognized image."
                ),
                "uncertain": True,
                "top_predictions": top_preds,
                "possible_conditions": possible_conds,
                "prediction_note": (
                    "Sarox AgriDetector unknown-image gate rejected this photo "
                    f"(energy={raw.get('energy')})."
                ),
            }

        if status_flag == "uncertain" or confidence < settings.disease_confidence_threshold:
            return {
                "model_used": model_id,
                "raw_label": raw.get("predicted_class"),
                "detected_crop": crop,
                "detected_part": plant_part,
                "detected_disease": "Unknown / Uncertain",
                "disease_status": "Uncertain",
                "severity": "Unknown",
                "confidence_score": round(confidence, 4),
                "visible_symptoms": (
                    "Model confidence is below the diagnostic certainty threshold; symptoms could "
                    "not be reliably confirmed."
                ),
                "possible_causes": str(
                    raw.get(
                        "message",
                        f"Sarox AgriDetector calibrated confidence ({confidence:.0%}) is below "
                        f"the threshold ({settings.disease_confidence_threshold:.0%}).",
                    )
                ),
                "preventive_measures": (
                    "Retake the photograph in natural daylight with the affected plant part filling "
                    "the frame and minimal background clutter."
                ),
                "recommended_actions": (
                    "Review top candidate conditions below and consult a local agronomist before "
                    "applying pesticides or fungicides."
                ),
                "uncertain": True,
                "top_predictions": top_preds,
                "possible_conditions": possible_conds,
                "prediction_note": (
                    "Calibrated confidence is uncertain. Confidence scores are probabilistic "
                    "and do not prove diagnostic accuracy."
                ),
            }

        # Success branch: extract Sarox prediction fields
        predicted_class = str(raw.get("predicted_class") or "")
        sarox_crop = str(raw.get("crop") or "").lower()
        sarox_organ = str(raw.get("organ") or "").lower()
        condition_raw = str(raw.get("condition") or "")
        is_healthy = bool(raw.get("is_healthy", False))
        low_trust_reason = raw.get("low_trust_reason")

        detected_crop = SAROX_TO_AGROVISION_CROP.get(
            sarox_crop, sarox_crop.replace("_", " ").title() or crop
        )
        detected_part = SAROX_TO_AGROVISION_PART.get(sarox_organ, plant_part)
        condition_display = (
            "Healthy"
            if is_healthy
            else condition_raw.replace("_", " ").strip().title()
        )

        # Look up verified agronomic reference in disease_catalog.json
        kb_entry = self.catalog.lookup(
            crop=detected_crop,
            raw_class_id=predicted_class,
            condition=condition_raw,
        )

        notes: List[str] = [
            f"Predicted by {model_id} (class '{predicted_class}', {raw.get('inference_ms', '?')} ms)."
        ]
        expected_sarox_crop = AGROVISION_TO_SAROX_CROP.get(crop, crop.lower())
        if sarox_crop and sarox_crop != expected_sarox_crop:
            notes.append(
                f"Note: Selected crop was '{crop}', but Sarox AgriDetector identified '{detected_crop}'."
            )
        if low_trust_reason:
            notes.append(f"Model trust notice: {low_trust_reason}")
        if kb_entry:
            notes.append(
                "Symptoms and care guidance come from AgroVision's verified knowledge base."
            )
        else:
            notes.append(
                "No curated catalog entry matched this specific class; verify care steps with an agronomist."
            )

        if kb_entry:
            return {
                "model_used": model_id,
                "raw_label": predicted_class,
                "detected_crop": detected_crop,
                "detected_part": detected_part,
                "detected_disease": kb_entry.get("disease_name", condition_display),
                "disease_status": "Healthy" if is_healthy else "Diseased",
                "severity": kb_entry.get("severity", "Low" if is_healthy else "Moderate"),
                "confidence_score": round(confidence, 4),
                "visible_symptoms": kb_entry["visible_symptoms"],
                "possible_causes": kb_entry["possible_causes"],
                "preventive_measures": kb_entry["preventive_measures"],
                "recommended_actions": kb_entry["recommended_actions"],
                "uncertain": False,
                "top_predictions": top_preds,
                "possible_conditions": possible_conds,
                "prediction_note": " ".join(notes),
            }

        return {
            "model_used": model_id,
            "raw_label": predicted_class,
            "detected_crop": detected_crop,
            "detected_part": detected_part,
            "detected_disease": condition_display,
            "disease_status": "Healthy" if is_healthy else "Diseased",
            "severity": "Low" if is_healthy else "Unknown",
            "confidence_score": round(confidence, 4),
            "visible_symptoms": (
                f"Sarox AgriDetector classified this {detected_part.lower()} as "
                f"{raw.get('display_name', condition_display)}."
            ),
            "possible_causes": (
                "No detailed cause entry is recorded in disease_catalog.json for this specific "
                "crop/organ condition yet."
            ),
            "preventive_measures": (
                "Follow standard field hygiene, balanced nutrition, and regular scouting."
            ),
            "recommended_actions": (
                "No treatment is fabricated without a verified reference. Consult your local "
                "agricultural extension officer or ask the AI Assistant for general guidance."
            ),
            "uncertain": False,
            "top_predictions": top_preds,
            "possible_conditions": possible_conds,
            "prediction_note": " ".join(notes),
        }

    def assess_multiple(self, images: Sequence[Image.Image]) -> Dict[str, Any]:
        """Run Sarox assess_plant() across multiple photos of the same plant."""
        self._ensure_loaded()
        settings = get_settings()
        model_id = settings.disease_model_id

        try:
            raw = self._inference_mod.assess_plant(list(images), self._model)
        except Exception as exc:
            if type(exc).__name__ == "InvalidImageError":
                raise ValueError(str(exc)) from exc
            raise ModelUnavailableError(
                f"Sarox AgriDetector multi-image assessment failed: {exc}",
                model_id=model_id,
            ) from exc

        sarox_crop = str(raw.get("crop") or "").lower()
        crop_name = SAROX_TO_AGROVISION_CROP.get(
            sarox_crop, sarox_crop.replace("_", " ").title() if sarox_crop else None
        )

        guidance: Dict[str, str] = {}
        problems = raw.get("possible_problems", [])
        if crop_name and problems:
            top_cond = str(problems[0].get("condition", "")).split("|")[-1]
            kb_entry = self.catalog.lookup(crop=crop_name, condition=top_cond)
            if kb_entry:
                guidance = {
                    "disease_name": kb_entry.get("disease_name", top_cond),
                    "visible_symptoms": kb_entry.get("visible_symptoms", ""),
                    "preventive_measures": kb_entry.get("preventive_measures", ""),
                    "recommended_actions": kb_entry.get("recommended_actions", ""),
                }

        return {
            "status": raw.get("status", "unknown"),
            "message": raw.get("message"),
            "crop": crop_name,
            "crop_confidence": raw.get("crop_confidence"),
            "photo_agreement": raw.get("photo_agreement"),
            "plant_healthy_probability": raw.get("plant_healthy_probability"),
            "possible_problems": problems,
            "photos_used": raw.get("photos_used", 0),
            "photos_rejected_as_unknown": raw.get("photos_rejected_as_unknown", 0),
            "photos": raw.get("photos", []),
            "model_used": model_id,
            "recommended_guidance": guidance,
        }


disease_classifier = SaroxDiseaseDetector()
