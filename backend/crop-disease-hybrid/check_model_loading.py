
import json
import torch
import timm
from safetensors.torch import load_file

# Load model configuration
with open("model_weights/config.json", "r") as f:
    config = json.load(f)

device = "cpu"

for branch in config["branches"]:
    print("\nChecking:", branch["name"])
    print("Architecture:", branch["model"])

    # Create architecture without downloading pretrained weights
    model = timm.create_model(
        branch["model"],
        pretrained=False,
        num_classes=config["num_classes"]
    )

    # Load downloaded pretrained weights
    weights = load_file(
        "model_weights/" + branch["file"],
        device=device
    )

    # Strictly verify all model parameters
    model.load_state_dict(weights, strict=True)

    model.eval()

    print("SUCCESS: Weights loaded correctly!")
    print("Parameters:", sum(p.numel() for p in model.parameters()))

print("\nBoth pretrained models loaded successfully!")
