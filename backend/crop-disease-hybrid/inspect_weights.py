from safetensors import safe_open

files = [
    "model_weights/branch_a_convnext_tiny.safetensors",
    "model_weights/branch_b_efficientnetv2_s.safetensors"
]

for filename in files:
    print("\nMODEL:", filename)

    with safe_open(filename, framework="pt", device="cpu") as f:
        keys = list(f.keys())

        print("Total tensors:", len(keys))
        print("\nFirst 12 tensors:")

        for key in keys[:12]:
            print(key, tuple(f.get_tensor(key).shape))

        print("\nLast 5 tensor names:")
        print(keys[-5:])