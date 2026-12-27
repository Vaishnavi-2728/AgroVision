
import importlib.util
import json
import threading
from pathlib import Path

import numpy as np
from PIL import Image


# --------------------------------------------------
# 1. Paths and configuration
# --------------------------------------------------

BACKEND_DIR = Path(__file__).resolve().parents[2]
HYBRID_DIR = BACKEND_DIR / "crop-disease-hybrid"
WEIGHTS_DIR = HYBRID_DIR / "model_weights"
CONFIG_PATH = WEIGHTS_DIR / "config.json"

DEVICE = "cpu"


# --------------------------------------------------
# 2. Load segmentation function safely
# --------------------------------------------------

SEGMENTATION_PATH = HYBRID_DIR / "core" / "segmentation.py"

spec = importlib.util.spec_from_file_location(
    "agrovision_hybrid_segmentation",
    SEGMENTATION_PATH
)

segmentation_module = importlib.util.module_from_spec(spec)
spec.loader.exec_module(segmentation_module)

segment_leaf = segmentation_module.segment_leaf


# --------------------------------------------------
# 3. Hybrid model service
# --------------------------------------------------

class HybridDiseaseModel:

    def __init__(self):
        self.available = CONFIG_PATH.exists()
        if self.available:
            with open(CONFIG_PATH, "r", encoding="utf-8") as file:
                self.config = json.load(file)
            self.classes = self.config["classes"]
            self.num_classes = self.config["num_classes"]
            self.min_confidence = self.config.get("min_confidence", 0.5)
            self.transform = None
        else:
            self.config = {}
            self.classes = []
            self.num_classes = 0
            self.min_confidence = 0.5
            self.transform = None

        self.model_a = None
        self.model_b = None
        self.loaded = False
        self.load_lock = threading.Lock()

    # --------------------------------------------------
    # 4. Load one model branch
    # --------------------------------------------------

    def _load_branch(self, branch):
        import timm
        from safetensors.torch import load_file

        model = timm.create_model(
            branch["model"],
            pretrained=False,
            num_classes=self.num_classes
        )

        weights_path = WEIGHTS_DIR / branch["file"]

        if not weights_path.exists():
            raise FileNotFoundError(
                f"Model weights not found: {weights_path}"
            )

        weights = load_file(str(weights_path), device=DEVICE)

        model.load_state_dict(weights, strict=True)
        model.to(DEVICE)
        model.eval()

        return model

    # --------------------------------------------------
    # 5. Load both branches only once
    # --------------------------------------------------

    def load(self):

        if self.loaded:
            return

        with self.load_lock:

            if self.loaded:
                return

            if not CONFIG_PATH.exists():
                raise FileNotFoundError(
                    f"Hybrid config not found: {CONFIG_PATH}"
                )

            if self.transform is None:
                from torchvision import transforms

                preprocess = self.config["preprocess"]
                self.transform = transforms.Compose([
                    transforms.Resize(preprocess["resize_short_side"]),
                    transforms.CenterCrop(preprocess["center_crop"]),
                    transforms.ToTensor(),
                    transforms.Normalize(
                        mean=preprocess["mean"],
                        std=preprocess["std"]
                    )
                ])

            branches = self.config["branches"]

            self.model_a = self._load_branch(branches[0])
            self.model_b = self._load_branch(branches[1])

            self.loaded = True

    # --------------------------------------------------
    # 6. Prepare image
    # --------------------------------------------------

    def _prepare_image(self, image):

        return self.transform(image).unsqueeze(0).to(DEVICE)

    # --------------------------------------------------
    # 7. Run prediction
    # --------------------------------------------------

    def predict(
        self,
        image: Image.Image,
        crop: str | None = None,
        plant_part: str = "Leaf",
    ):

        self.load()

        # Hybrid model is trained exclusively on Leaf images across 14 PlantVillage crops
        norm_part = (plant_part or "Leaf").strip().title()
        if norm_part != "Leaf":
            return {
                "crop": (crop or "Unknown").strip().title(),
                "disease": "No Matching Disease Found",
                "raw_label": None,
                "confidence": 0.0,
                "uncertain": True,
                "no_matching_class": True,
                "confidence_warning": (
                    f"Hybrid Disease Model only supports Leaf images, not '{norm_part}'."
                ),
                "top_predictions": [],
                "model_used": "Crop Disease Hybrid (ConvNeXt-Tiny + EfficientNetV2-S)",
                "prediction_note": (
                    f"No prediction returned because Hybrid model only has Leaf classes (selected: {norm_part})."
                ),
            }

        # Filter candidate class indices when a crop is specified
        candidate_indices = list(range(self.num_classes))
        norm_crop = (crop or "").strip()
        if norm_crop:
            crop_lower = norm_crop.lower()
            candidate_indices = [
                idx
                for idx, raw_lbl in enumerate(self.classes)
                if self._format_class_label(raw_lbl)[0].lower() == crop_lower
            ]
            if not candidate_indices:
                supported_crops = sorted(
                    {self._format_class_label(lbl)[0] for lbl in self.classes}
                )
                return {
                    "crop": norm_crop,
                    "disease": "No Matching Disease Found",
                    "raw_label": None,
                    "confidence": 0.0,
                    "uncertain": True,
                    "no_matching_class": True,
                    "confidence_warning": (
                        f"Hybrid Disease Model does not have trained classes for '{norm_crop}'. "
                        f"Supported crops: {', '.join(supported_crops)}."
                    ),
                    "top_predictions": [],
                    "model_used": "Crop Disease Hybrid (ConvNeXt-Tiny + EfficientNetV2-S)",
                    "prediction_note": (
                        f"No matching classes for '{norm_crop}' in Hybrid 38-class model."
                    ),
                }

        image = image.convert("RGB")
        rgb = np.asarray(image)

        # Branch A: Original image
        input_a = self._prepare_image(image)

        # Branch B: Segmented leaf image
        segmented_rgb = segment_leaf(
            rgb,
            method="u2net",
            crop=True,
            margin=self.config["segmentation"]["crop_margin"],
            background=0
        )

        segmented_image = Image.fromarray(segmented_rgb)
        input_b = self._prepare_image(segmented_image)

        # Run both models
        import torch

        with torch.inference_mode():

            logits_a = self.model_a(input_a)
            logits_b = self.model_b(input_b)

            probabilities_a = torch.softmax(logits_a, dim=1)
            probabilities_b = torch.softmax(logits_b, dim=1)

            final_probabilities = (
                probabilities_a + probabilities_b
            ) / 2

        probs_list = final_probabilities[0].tolist()
        global_best_idx = max(range(self.num_classes), key=lambda i: probs_list[i])

        # Rank ONLY candidate indices using their original softmax probabilities
        sorted_candidates = sorted(
            candidate_indices, key=lambda i: probs_list[i], reverse=True
        )
        best_index = sorted_candidates[0]
        confidence = float(probs_list[best_index])

        raw_label = self.classes[best_index]
        crop_name, disease_name = self._format_class_label(raw_label)

        global_mismatch = bool(norm_crop) and (global_best_idx not in candidate_indices)
        low_confidence = confidence < self.min_confidence or global_mismatch

        top_predictions = []
        for idx in sorted_candidates[:3]:
            label = self.classes[idx]
            predicted_crop, predicted_disease = self._format_class_label(label)
            top_predictions.append({
                "label": label,
                "display_name": f"{predicted_crop} - {predicted_disease}",
                "confidence_score": round(float(probs_list[idx]), 4)
            })

        return {
            "crop": crop_name,
            "disease": disease_name,
            "raw_label": raw_label,
            "confidence": round(confidence, 4),
            "uncertain": low_confidence,
            "no_matching_class": False,
            "confidence_warning": (
                "Low confidence – Please upload a clearer image matching the selected crop and plant part. "
                "Visual verification is recommended before taking treatment action."
                if low_confidence
                else ""
            ),
            "top_predictions": top_predictions,
            "model_used": "Crop Disease Hybrid (ConvNeXt-Tiny + EfficientNetV2-S)",
            "prediction_note": (
                f"Low confidence ({confidence * 100:.1f}%) – Filtered to {crop_name} ({norm_part}). "
                "Please upload a clearer image for better results."
                if low_confidence
                else "AI prediction only. Verify the result visually before treatment."
            )
        }

    @staticmethod
    def _format_class_label(raw_label: str) -> tuple[str, str]:
        crop_part, disease_part = raw_label.split("___", 1)
        crop_map = {
            "Corn_(maize)": "Maize",
            "Pepper,_bell": "Bell Pepper",
            "Cherry_(including_sour)": "Cherry",
        }
        crop_name = crop_map.get(
            crop_part, crop_part.replace("_", " ").replace(",", "").strip()
        )
        disease_clean = disease_part.replace("_", " ").strip()
        if disease_clean.lower() == "healthy":
            disease_name = "Healthy"
        elif disease_clean.lower().startswith("tomato "):
            disease_name = disease_clean[7:].strip().title()
        else:
            disease_name = " ".join(w.capitalize() if w.islower() else w for w in disease_clean.split())
        return crop_name, disease_name

    # --------------------------------------------------
    # 8. Model status
    # --------------------------------------------------

    def get_status(self):

        return {
            "model": "Crop Disease Hybrid",
            "available": self.available,
            "loaded": self.loaded,
            "device": DEVICE,
            "num_classes": self.num_classes
        }


# One shared service instance
hybrid_disease_model = HybridDiseaseModel()
