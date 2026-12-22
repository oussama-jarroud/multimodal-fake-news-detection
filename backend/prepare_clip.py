from huggingface_hub import snapshot_download
from clip_api import MODEL, load_encoder

if __name__ == "__main__":
    snapshot_download("openai/clip-vit-base-patch32",
        revision="3d74acf9a28c67741b2f4f2ea7635f0aaf6f0268",
        local_dir=MODEL,
        allow_patterns=["*.json","merges.txt","pytorch_model.bin"])
    load_encoder()
    print("CLIP ready for inspection. Training feature equivalence still needs verification.")
