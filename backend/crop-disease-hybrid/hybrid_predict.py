
import argparse
import json
import torch
import timm
import numpy as np

from PIL import Image
from pathlib import Path
from torchvision import transforms
from safetensors.torch import load_file
from core.segmentation import segment_leaf


# --------------------------------------------------
# 1. Configuration
# --------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
CONFIG_PATH = BASE_DIR / "model_weights" / "config.json"
WEIGHTS_DIR = BASE_DIR / "model_weights"

DEVICE = "cpu"

with open(CONFIG_PATH, "r") as f:
    config = json.load(f)

CLASSES = config["classes"]
NUM_CLASSES = config["num_classes"]
MIN_CONFIDENCE = config.get("min_confidence", 0.5)

preprocess_config = config["preprocess"]

transform = transforms.Compose([
    transforms.Resize(preprocess_config["resize_short_side"]),
    transforms.CenterCrop(preprocess_config["center_crop"]),
    transforms.ToTensor(),
    transforms.Normalize(
        mean=preprocess_config["mean"],
        std=preprocess_config["std"]
    )
])


# --------------------------------------------------
# 2. Load pretrained models
# --------------------------------------------------

def load_branch(branch):

    print(f"Loading {branch['model']}...")

    model = timm.create_model(
        branch["model"],
        pretrained=False,
        num_classes=NUM_CLASSES
    )

    weights_path = WEIGHTS_DIR / branch["file"]
    weights = load_file(str(weights_path), device=DEVICE)

    model.load_state_dict(weights, strict=True)
    model.to(DEVICE)
    model.eval()

    print(f"{branch['model']} loaded successfully!")

    return model


# --------------------------------------------------
# 3. Prepare image
# --------------------------------------------------

def prepare_image(image):

    return transform(image).unsqueeze(0).to(DEVICE)


# --------------------------------------------------
# 4. Prediction
# --------------------------------------------------

def predict(image_path):

    image_path = Path(image_path)

    if not image_path.exists():
        raise FileNotFoundError(f"Image not found: {image_path}")

    print("\nReading leaf image...")

    image = Image.open(image_path).convert("RGB")
    rgb = np.array(image)

    # Load both models
    branch_a = config["branches"][0]
    branch_b = config["branches"][1]

    model_a = load_branch(branch_a)
    model_b = load_branch(branch_b)

    # Branch A: Full image
    print("\nRunning ConvNeXt-Tiny on full image...")

    input_a = prepare_image(image)

    # Branch B: U2-Net segmentation
    print("\nRunning U2-Net leaf segmentation...")
    segmented_rgb = segment_leaf(
        rgb,
        method="u2net",
        crop=True,
        margin=config["segmentation"]["crop_margin"],
        background=0
    )

    segmented_image = Image.fromarray(segmented_rgb)

    print("Running EfficientNetV2-S on segmented leaf...")

    input_b = prepare_image(segmented_image)

    # Run both branches
    with torch.inference_mode():

        logits_a = model_a(input_a)
        logits_b = model_b(input_b)

        probabilities_a = torch.softmax(logits_a, dim=1)
        probabilities_b = torch.softmax(logits_b, dim=1)

        # Mean of both softmax probabilities
        final_probabilities = (
            probabilities_a + probabilities_b
        ) / 2

    # Top predictions
    top_values, top_indices = torch.topk(
        final_probabilities[0],
        k=5
    )

    print("\n" + "=" * 55)
    print("          AGROVISION AI - DISEASE RESULT")
    print("=" * 55)

    best_index = top_indices[0].item()
    confidence = top_values[0].item()

    predicted_class = CLASSES[best_index]

    crop, disease = predicted_class.split("___", 1)

    print(f"\nCrop: {crop.replace('_', ' ')}")
    print(f"Disease: {disease.replace('_', ' ')}")
    print(f"Confidence: {confidence * 100:.2f}%")

    if confidence < MIN_CONFIDENCE:
        print("\nResult: UNCERTAIN")
        print(
            "The model confidence is below the configured "
            f"{MIN_CONFIDENCE * 100:.0f}% threshold."
        )
        print("Do not treat this prediction as a confirmed diagnosis.")
    else:
        print("\nResult: Prediction available")

    print("\nTop 5 predictions:")

    for value, index in zip(top_values, top_indices):
        label = CLASSES[index.item()]
        print(f"{label}: {value.item() * 100:.2f}%")

    print("\n" + "=" * 55)


# --------------------------------------------------
# 5. Main
# --------------------------------------------------

if __name__ == "__main__":

    parser = argparse.ArgumentParser(
        description="AgroVision Hybrid Crop Disease Predictor"
    )

    parser.add_argument(
        "--image",
        required=True,
        help="Path to the leaf image"
    )

    args = parser.parse_args()

    predict(args.image)
