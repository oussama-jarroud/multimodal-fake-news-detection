# Beyond Shortcuts — Multimodal Misinformation Detection

Detects **out-of-context image–caption pairs**: a real photo published with a caption that belongs to another story. A two-person Master's deep-learning project. A predicted mismatch is not a verdict on factual truth.

## Results

| Model | What changed | Official test accuracy | VERITE, wrong-context photos (macro-F1) |
|---|---|---:|---:|
| CLIP similarity (ViT-B/32) | Baseline, no neural network | 65.4% | 0.665 |
| Relation | First trained classifier | 68.1% | 0.641 |
| Adapter-Base | Better classifier head | 72.1% | 0.665 |
| **Adapter-Large** (final) | Same head, larger CLIP (ViT-L/14) | **84.1%** | **0.770** |

The final model does not detect false dates, names or places on the right photo (0.479 macro-F1 on VERITE). The official test and VERITE were each scored three times, once per model; each model was chosen on validation data.

## Where to start

| You want to | Read or run |
|---|---|
| Understand the project | [docs/PROJECT_GUIDE.md](docs/PROJECT_GUIDE.md) |
| Put the model in the web app | [docs/WEB_APP_HANDOFF.md](docs/WEB_APP_HANDOFF.md) |
| Find a result table or figure | [results/README.md](results/README.md) |
| Try one photo | `python scripts/predict.py photo.jpg "caption"` (needs the local weights) |

## Local setup (CPU)

Install Git, Python 3.11 or 3.12, VS Code and its Python/Jupyter extensions. Open the project directory in VS Code.

Windows (PowerShell):

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

macOS/Linux (with Python 3.12 installed):

```bash
python3.12 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt
```

In VS Code select the `.venv` interpreter/kernel. Run Notebook 01, verify `data/newsclippings_prepared/data_report.json` reports `feature_ready_all_splits: true` and the feature files exist. Run Notebook 02 using the same kernel. Notebook 02 is offline and does not repeat downloads. Allow at least 10 GB free disk for this stage; the full raw image archive is not included. Notebook 01 caches the official embedding files and annotations; the optional metadata mirror remains unverified. Download failures can be retried, with completed files reused.

## Repository layout

```text
notebooks/   01–03 data preparation and evaluation rules
             04–10 baselines and the Relation model
             11    Adapter-Base
             12–13 Adapter-Large (12 runs on Kaggle)
src/         research_data.py      loading, batching and metrics, used everywhere
             train_adapter.py      trains the adapter models
             compare_*.py          validation comparisons
             evaluate_*.py         freezes a model and scores it once
             heads/                network definitions
             large_clip_data.py, archive_reader.py, altered_captions.py   data helpers
scripts/     predict.py            score a photo and caption
             build_handoff.py      build the web-app package (with check_install.py)
             prepare_external_inputs.py, stream_visualnews_references.py, run_notebook_local.py
results/     saved tables, figures and model settings, one folder per notebook
docs/        project guide, web-app instructions, data contract, Kaggle runbook, original plan
tests/       unit tests
data/        local datasets and features (not in Git)
handoff/     generated web-app package (not in Git)
```

Run the tests with `python -m unittest discover -s tests -v`.

## Collaboration

Proposed roles: Member A owns data preparation and audits; Member B owns modeling. Agree evaluation and app ownership together. Create a private GitHub repository. Use `main` for reviewed code, and separate feature branches such as `data-pipeline` and `modeling-baselines`. Pull `main` before new work and open pull requests for review. Clear all notebook outputs before committing: rendered cells can contain third-party content even when the data directory is ignored. Keep raw data, embeddings, checkpoints, row-level audit files and secrets off GitHub. Each collaborator can reproduce data locally subject to dataset usage terms.

## Experiment policy

Official split sizes: train 71,072; validation 7,024; test 7,264. Use train for learning, validation for model selection, and test only for final performance. Notebook 02 checks test structure, not performance. Report accuracy, macro-F1, ROC-AUC, average precision, paired ranking and same-publisher slices. Start with unimodal baselines, cosine and pooled fusion before advanced models. Pooled embeddings cannot support real token-patch cross-attention, encoder fine-tuning or pixel-level explanation. Raw image acquisition is a separate milestone.

## Sources

- [NewsCLIPpings paper](https://aclanthology.org/2021.emnlp-main.545/)
- [Official repository](https://github.com/g-luo/news_clippings)
- [Author feature files](https://huggingface.co/g-luo/news-clippings)
- [VisualNews](https://github.com/FuxiaoLiu/VisualNews-Repository)
- [CLIP paper](https://arxiv.org/abs/2103.00020)

The notebook code is a local adaptation of the project preparation notebooks; remote downloads and full local execution must be verified by the team.
