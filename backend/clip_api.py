"""Start from backend with python -m uvicorn clip_api:app."""
from threading import Lock
from fastapi import Form, HTTPException, UploadFile
from PIL import Image, ImageOps
from main import app, inspect_image, DATA

MODEL = DATA.parent / "models" / "clip_local"
_encoder = None
_lock = Lock()


def load_encoder():
    global _encoder
    if _encoder is None:
        if not (MODEL / "config.json").is_file():
            raise HTTPException(503, "Run prepare_clip.py first.")
        import torch
        from transformers import CLIPModel, CLIPProcessor
        proc = CLIPProcessor.from_pretrained(str(MODEL), local_files_only=True, use_fast=False)
        model = CLIPModel.from_pretrained(str(MODEL), local_files_only=True,
                                          weights_only=True).eval()
        if model.config.projection_dim != 512:
            raise HTTPException(503, "Expected a 512-dimensional CLIP projection.")
        _encoder = torch, proc, model
    return _encoder


def extract(photo, caption):
    torch, proc, model = load_encoder()
    limit = model.config.text_config.max_position_embeddings
    inputs = proc(text=[caption], images=[photo], return_tensors="pt",
                  padding=True, truncation=True, max_length=limit)
    with torch.inference_mode():
        output = model(**inputs, return_dict=True)
        vectors = []
        for raw in (output.text_embeds, output.image_embeds):
            v = torch.nn.functional.normalize(raw.float(), dim=1)
            if tuple(v.shape) != (1, 512) or not torch.isfinite(v).all() or abs(v.norm().item()-1)>1e-5:
                raise HTTPException(500, "Invalid encoder output.")
            vectors.append(v[0])
        t, v = vectors
        return dict(text_dimension=t.numel(), image_dimension=v.numel(),
                    text_norm=t.norm().item(), image_norm=v.norm().item(),
                    cosine_similarity=torch.dot(t,v).clamp(-1,1).item(),
                    text_truncated=len(proc.tokenizer(caption, truncation=False).input_ids)>limit,
                    verified_against_training=False, prediction=None)


@app.post("/api/clip/inspect", tags=["CLIP"])
def inspect_clip(image: UploadFile, caption: str = Form(..., max_length=4000)):
    """Compute similarity for debugging. No label is assigned."""
    if not caption.strip():
        raise HTTPException(422, "Enter a caption.")
    with _lock:
        inspect_image(image)
        image.file.seek(0)
        with Image.open(image.file) as source:
            photo = ImageOps.exif_transpose(source).convert("RGB")
        return extract(photo, caption.strip())
