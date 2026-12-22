# Image–caption checker: instructions for the web app

This package takes **one photo and one caption** and says whether they fit together. It is self-contained: no training, no dataset and no internet connection are needed once it is installed.

## Install and check (5 minutes)

```bash
python -m venv .venv
source .venv/bin/activate          # Windows: .venv\Scripts\activate
pip install -r requirements.txt
python check_install.py            # must end with: ALL CHECKS PASSED
```

A GPU is not needed. Installing plain `torch` on Linux can download large GPU files; to avoid that, run `pip install torch --index-url https://download.pytorch.org/whl/cpu` first.

## Use it

```python
from predict import MismatchDetector

detector = MismatchDetector()                      # once, when the server starts (a few seconds)
result = detector.predict("photo.jpg", "caption")  # for each request
```

For an uploaded file, pass a Pillow image instead of a path:

```python
from PIL import Image
result = detector.predict(Image.open(uploaded_file), caption)
```

Command line: `python predict.py photo.jpg "caption" --json`

**Load the detector once and reuse it.** Loading it for every request would be very slow.

## What you get back

| Field | Meaning | Use in the app |
|---|---|---|
| `answer` | `mismatch`, `no_mismatch` or `uncertain` | **Decide what to display with this field** |
| `message` | Short text for that answer | Can be displayed as it is |
| `mismatch_logit` | Score; higher means a more likely mismatch | Optional detail. **Not a percentage or a probability** |
| `flagged` | `true` when the score reaches the threshold | Logs only |
| `threshold`, `clip_cosine`, `model`, `run_id`, `input_mode` | Technical details | Logs only |

## What to display

| `answer` | Suggested text |
|---|---|
| `mismatch` | Possible mismatch: check the original source. |
| `no_mismatch` | No mismatch found. **This tool only checks whether the photo fits the caption. It does not verify names, dates or places.** |
| `uncertain` | Uncertain: check the original source. |

- Never write "true", "fake" or "verified". The model compares a photo with a caption; it does not check facts.
- A link to a reverse image search next to the result helps users check the origin themselves.

## What it needs

Measured on a laptop without a GPU, for one photo at a time:

| | Adapter-Large (main package) | Adapter-Base (`-light` package) |
|---|---:|---:|
| Accuracy on the official test | **84.1%** | 72.1% |
| Peak memory | 2.1 GB (plan for 3 GB free) | 1.1 GB (plan for 2 GB free) |
| Time per photo | about 1.1 s | about 0.15 s |

Both packages have the same code and the same fields. To switch, replace the folder; the app code stays the same.

## Good to know

- **Input:** JPEG, PNG or any format Pillow opens. Captions should be in English. Very long captions are cut after about 75 word pieces.
- **Errors:** an unreadable image raises an exception. Catch it and ask the user for another photo. Reject empty captions before calling the model.
- **Known weak points:** false dates, names or places on the right photo, and photos of politicians or athletes, which are sometimes flagged wrongly.
- **Keep private:** the photos in `examples/` are copyrighted news photos for testing only. Don't publish them or show them in the public app.

## Files

| File | Purpose |
|---|---|
| `predict.py` | The only file your app imports |
| `model/` | Trained classifier and its settings |
| `clip/` | CLIP image and text encoder |
| `check_install.py`, `examples/` | Confirms that your installation gives the expected scores |
| `requirements.txt` | Python packages |
