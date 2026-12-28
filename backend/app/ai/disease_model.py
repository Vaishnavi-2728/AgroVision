import importlib.util
import json
import logging
import sys
from pathlib import Path
from typing import Any, Dict, List, Optional, Sequence

from PIL import Image

from app.config.settings import BACKEND_ROOT, get_settings
from app.utils.metrics import set_disease_model_loaded_metric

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

AGROVISION_TO_SAROX_ORGANS: Dict[str, set[str]] = {
    "Leaf": {"leaf"},
    "Stem": {"stem"},
    "Fruit": {"fruit"},
    "Other": {"flower", "root", "whole_plant"},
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
            set_disease_model_loaded_metric(False)
            raise ModelUnavailableError(
                f"Failed to load Sarox AgriDetector ONNX model from {local_dir}: {exc}",
                model_id=model_id,
            ) from exc

        self._inference_mod = module
        self._model = loaded_model
        self._model_dir = local_dir
        set_disease_model_loaded_metric(True)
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
            pil_img = self._inference_mod.load_image(image)
            batch = self._inference_mod.preprocess_image(pil_img, self._model)
            logits = self._inference_mod.predict(self._model, batch)[0]
            probs = self._inference_mod._softmax(logits, self._model.temperature)
            energy = float(self._inference_mod._energy(logits, self._model.temperature))
        except Exception as exc:
            if type(exc).__name__ == "InvalidImageError":
                raise ValueError(str(exc)) from exc
            raise ModelUnavailableError(
                f"Sarox AgriDetector inference error: {exc}",
                model_id=model_id,
            ) from exc

        classes = getattr(self._model, "classes", [])
        expected_sarox_crop = AGROVISION_TO_SAROX_CROP.get(crop, crop.lower())
        allowed_organs = AGROVISION_TO_SAROX_ORGANS.get(plant_part, {"leaf"})

        # Filter to ONLY classes matching the user's selected crop and plant part
        matching_indices = [
            idx
            for idx, c in enumerate(classes)
            if str(c.get("crop", "")).lower() == expected_sarox_crop
            and str(c.get("organ", "")).lower() in allowed_organs
            and c.get("trained", True)
        ]

        if not matching_indices:
            available_organs = sorted(
                {
                    SAROX_TO_AGROVISION_PART.get(str(c.get("organ", "")).lower(), "Other")
                    for c in classes
                    if str(c.get("crop", "")).lower() == expected_sarox_crop
                }
            )
            organ_hint = (
                f"Supported plant parts for {crop} in {model_id}: {', '.join(available_organs)}."
                if available_organs
                else f"No trained classes exist for {crop} in {model_id}."
            )
            return {
                "model_used": model_id,
                "raw_label": None,
                "detected_crop": crop,
                "detected_part": plant_part,
                "detected_disease": "No Matching Disease Found",
                "disease_status": "No Matching Class",
                "severity": "Unknown",
                "confidence_score": 0.0,
                "visible_symptoms": (
                    f"The model could not identify a matching disease because {model_id} has no "
                    f"trained {plant_part} classes for {crop}."
                ),
                "possible_causes": organ_hint,
                "preventive_measures": (
                    f"Select one of the supported plant parts ({', '.join(available_organs)}) "
                    "or upload a corresponding plant image."
                    if available_organs
                    else "Try another supported crop."
                ),
                "recommended_actions": (
                    "No prediction was forced from another crop or plant part. "
                    "Adjust the Plant Part selection or consult an agronomist."
                ),
                "uncertain": True,
                "confidence_warning": (
                    f"No trained {plant_part} classes exist for {crop}. {organ_hint}"
                ),
                "top_predictions": [],
                "possible_conditions": [],
                "prediction_note": f"Filtered by crop='{crop}' and part='{plant_part}': {organ_hint}",
            }

        # Sort matching indices by original calibrated probability (never re-normalized/inflated)
        matching_sorted = sorted(matching_indices, key=lambda i: float(probs[i]), reverse=True)
        best_idx = matching_sorted[0]
        class_info = classes[best_idx]
        confidence = float(probs[best_idx])

        top_preds = [
            {
                "label": str(classes[i]["id"]),
                "display_name": classes[i].get("display_name"),
                "confidence_score": round(float(probs[i]), 4),
            }
            for i in matching_sorted[:3]
        ]
        possible_conds = [
            {
                "label": str(classes[i]["id"]),
                "display_name": classes[i].get("display_name"),
                "confidence_score": round(float(probs[i]), 4),
            }
            for i in matching_sorted
            if float(probs[i]) >= self._model.conformal_threshold
        ][:10]

        global_best_idx = max(range(len(classes)), key=lambda i: float(probs[i]))
        global_best = classes[global_best_idx]
        global_mismatch = (
            str(global_best.get("crop", "")).lower() != expected_sarox_crop
            or str(global_best.get("organ", "")).lower() not in allowed_organs
        )

        predicted_class = str(class_info["id"])
        sarox_organ = str(class_info.get("organ", "")).lower()
        condition_raw = str(class_info.get("condition", ""))
        is_healthy = bool(class_info.get("is_healthy", False))
        low_trust_reason = class_info.get("low_trust_reason")

        detected_crop = crop
        detected_part = SAROX_TO_AGROVISION_PART.get(sarox_organ, plant_part)
        condition_display = (
            "Healthy"
            if is_healthy
            else (
                class_info.get("condition_display")
                or condition_raw.replace("_", " ").strip().title()
                or predicted_class
            )
        )

        is_low_confidence = (
            energy > self._model.energy_threshold
            or confidence < self._model.abstain_threshold
            or confidence < settings.disease_confidence_threshold
            or global_mismatch
        )

        kb_entry = self.catalog.lookup(
            crop=detected_crop,
            raw_class_id=predicted_class,
            condition=condition_raw,
        )

        notes: List[str] = [
            f"Filtered {model_id} predictions to {detected_crop} ({detected_part}); "
            f"top match '{predicted_class}' ({confidence:.1%})."
        ]
        if global_mismatch:
            notes.append(
                f"Unconstrained top score was '{global_best.get('display_name')}' "
                f"({float(probs[global_best_idx]):.1%}), which did not match {crop} ({plant_part}) and was excluded."
            )
        if is_low_confidence:
            notes.append(
                f"Low confidence ({confidence:.1%}) – Please upload a clearer {crop} {plant_part.lower()} "
                "image for better results. Visual verification is recommended."
            )
        if low_trust_reason:
            notes.append(f"Model trust notice: {low_trust_reason}")
        if kb_entry:
            notes.append("Symptoms and care guidance come from AgroVision's verified knowledge base.")

        disease_status = (
            "Low Confidence"
            if is_low_confidence
            else ("Healthy" if is_healthy else "Diseased")
        )
        confidence_warning = (
            "Low confidence – Please upload a clearer image matching the selected crop and plant part. "
            "Visual verification is recommended."
            if is_low_confidence
            else ""
        )

        if kb_entry:
            return {
                "model_used": model_id,
                "raw_label": predicted_class,
                "detected_crop": detected_crop,
                "detected_part": detected_part,
                "detected_disease": kb_entry.get("disease_name", condition_display),
                "disease_status": disease_status,
                "severity": kb_entry.get("severity", "Low" if is_healthy else "Moderate"),
                "confidence_score": round(confidence, 4),
                "visible_symptoms": kb_entry["visible_symptoms"],
                "possible_causes": kb_entry["possible_causes"],
                "preventive_measures": kb_entry["preventive_measures"],
                "recommended_actions": kb_entry["recommended_actions"],
                "uncertain": is_low_confidence,
                "confidence_warning": confidence_warning,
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
            "disease_status": disease_status,
            "severity": "Low" if is_healthy else "Moderate",
            "confidence_score": round(confidence, 4),
            "visible_symptoms": (
                f"Sarox AgriDetector classified this {detected_part.lower()} as "
                f"{class_info.get('display_name', condition_display)}."
            ),
            "possible_causes": (
                "No detailed cause entry is recorded in disease_catalog.json for this specific "
                "crop/organ condition yet."
            ),
            "preventive_measures": (
                "Follow standard field hygiene, balanced nutrition, and regular scouting."
            ),
            "recommended_actions": (
                "Verify this prediction visually and consult your local agricultural extension "
                "officer before applying treatment."
            ),
            "uncertain": is_low_confidence,
            "confidence_warning": confidence_warning,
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
