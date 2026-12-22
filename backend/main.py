"""Local CONTEXT API. Run with python -m uvicorn main:app --reload."""
from pathlib import Path
import json
from fastapi import FastAPI, UploadFile, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image

app = FastAPI(title="CONTEXT. Research API", version="0.1.0")
app.add_middleware(CORSMiddleware,
    allow_origin_regex=r"http://(localhost|127\.0\.0\.1):(517[3-9]|4173)",
    allow_methods=["GET", "POST"], allow_headers=["Content-Type"])

DATA = Path(__file__).parent / "data"
research = json.loads((DATA / "researchResults.json").read_text(encoding="utf8"))
challenge = json.loads((DATA / "challengeExamples.json").read_text(encoding="utf8"))


@app.get("/api/health")
def health():
    return dict(status="ok", model_loaded=False, version=app.version, device=None)


@app.get("/api/models")
def models():
    return dict(primary_model=None, models=[])


@app.get("/api/research/results")
def results():
    return research


@app.get("/api/research/training-history")
def history():
    return research.get("training_history", [])


@app.get("/api/research/examples")
def examples():
    return research.get("examples", [])


@app.get("/api/challenge/examples")
def questions():
    """Illustrative fixtures only. Photo IDs resolve to assets in the React app."""
    return challenge


@app.post("/api/inspect-image")
def inspect_image(image: UploadFile):
    """Check upload compatibility without storing the image or running a model."""
    if image.size is None or image.size > 10 * 1024**2:
        raise HTTPException(413, "Upload an image of 10 MiB or less.")
    try:
        with Image.open(image.file, formats=["JPEG", "PNG", "WEBP"]) as photo:
            if photo.width * photo.height > 25_000_000:
                raise HTTPException(413, "Image exceeds 25 megapixels.")
            if getattr(photo, "is_animated", False):
                raise HTTPException(415, "Choose a still image.")
            photo.load()
            return dict(format=photo.format, width=photo.width, height=photo.height,
                        size_bytes=image.size)
    except (ValueError, OSError, SyntaxError, Image.DecompressionBombError) as exc:
        raise HTTPException(415, "Choose a valid JPEG, PNG or WebP image.") from exc


def evaluate(image, captions):
    if any(not c.strip() or len(c) > 4000 for c in captions):
        raise HTTPException(422, "Each caption needs 1 to 4000 characters.")
    inspect_image(image)
    # Connect the verified CLIP encoder and frozen classifier here.
    raise HTTPException(503, "API online. Model unavailable. Use demo mode for sample predictions.")


@app.post("/api/analyze")
def analyze(image: UploadFile, caption: str = Form(...)):
    return evaluate(image, [caption])


@app.post("/api/compare-captions")
def compare(image: UploadFile, captions: list[str] = Form(...)):
    if not 2 <= len(captions) <= 6:
        raise HTTPException(422, "Provide 2 to 6 captions.")
    return evaluate(image, captions)
