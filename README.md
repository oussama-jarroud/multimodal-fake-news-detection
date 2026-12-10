# Beyond Shortcuts — Multimodal Misinformation Detection

A two-person Master's deep-learning project focused on out-of-context image-caption pairs. NewsCLIPpings Merged/Balanced is the main benchmark; Fakeddit is a preliminary audit and VERITE is a proposed external benchmark. A predicted mismatch is not a verified verdict on factual truth.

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

- `notebooks/`: preparation and diagnostics (01, 02); add model notebooks separately.
- `src/`: reusable project modules, to be implemented.
- `tests/`: tests for future reusable modules.
- `docs/`: data contract and project decisions.
- `data/`: generated local datasets, download cache and audits; ignored by Git.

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
