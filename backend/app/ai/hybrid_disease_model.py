
import importlib.util
import json
import threading
from pathlib import Path

import numpy as np
import timm
import torch

from PIL import Image
from safetensors.torch import load_file
from torchvision import transforms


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
        with open(CONFIG_PATH, "r", encoding="utf-8") as file:
            self.config = json.load(file)

        self.classes = self.config["classes"]
        self.num_classes = self.config["num_classes"]
        self.min_confidence = self.config.get("min_confidence", 0.5)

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

        self.model_a = None
        self.model_b = None
        self.loaded = False
        self.load_lock = threading.Lock()

    # --------------------------------------------------
    # 4. Load one model branch
    # --------------------------------------------------

    def _load_branch(self, branch):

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

    def predict(self, image: Image.Image):

        self.load()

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
        with torch.inference_mode():

            logits_a = self.model_a(input_a)
            logits_b = self.model_b(input_b)

            probabilities_a = torch.softmax(logits_a, dim=1)
            probabilities_b = torch.softmax(logits_b, dim=1)

            final_probabilities = (
                probabilities_a + probabilities_b
            ) / 2

        # Get top predictions
        top_count = min(5, self.num_classes)

        top_values, top_indices = torch.topk(
            final_probabilities[0],
            k=top_count
        )

        best_index = top_indices[0].item()
        confidence = top_values[0].item()

        raw_label = self.classes[best_index]
        crop, disease = raw_label.split("___", 1)

        crop_name = crop.replace("_", " ").replace(",", "").strip()
        disease_name = disease.replace("_", " ").strip()

        uncertain = confidence < self.min_confidence

        top_predictions = []

        for value, index in zip(top_values, top_indices):

            label = self.classes[index.item()]
            predicted_crop, predicted_disease = label.split("___", 1)

            display_name = (
                predicted_crop.replace("_", " ").replace(",", "").strip()
                + " - "
                + predicted_disease.replace("_", " ").strip()
            )

            top_predictions.append({
                "label": label,
                "display_name": display_name,
                "confidence_score": round(value.item(), 4)
            })

        return {
            "crop": crop_name,
            "disease": disease_name,
            "raw_label": raw_label,
            "confidence": round(confidence, 4),
            "uncertain": uncertain,
            "top_predictions": top_predictions,
            "model_used": "Crop Disease Hybrid (ConvNeXt-Tiny + EfficientNetV2-S)",
            "prediction_note": (
                f"Confidence is below the configured "
                f"{self.min_confidence * 100:.0f}% threshold. "
                "This result is uncertain and is not a confirmed diagnosis."
                if uncertain
                else "AI prediction only. Verify the result before treatment."
            )
        }

    # --------------------------------------------------
    # 8. Model status
    # --------------------------------------------------

    def get_status(self):

        return {
            "model": "Crop Disease Hybrid",
            "loaded": self.loaded,
            "device": DEVICE,
            "num_classes": self.num_classes
        }


# One shared service instance
hybrid_disease_model = HybridDiseaseModel()
