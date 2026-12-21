# Multimodal misinformation detection — Team handoff

**Working plan | 11 December 2026**  
**Repository:** https://github.com/oussama-jarroud/multimodal-fake-news-detection

## 1. What are we trying to build?

We want to detect **out-of-context (OOC) misinformation**: a real image can be paired with a misleading caption, even if neither item was fabricated. The system will receive an image and a caption and produce a mismatch score. It is not a general fact-checker and cannot prove whether a news claim is true.

Our research question is: **Can a lightweight multimodal model learn better image–text consistency than a simple CLIP similarity score, especially when the replacement image is semantically similar to the correct image?** We also want to know whether paired training improves robustness rather than just overall accuracy.

## 2. What I have done (data and evaluation)

- **Preliminary work:** explored Fakeddit and identified dataset-source shortcuts. We selected NewsCLIPpings Merged/Balanced as our primary benchmark because it targets image–caption mismatches directly.
- **Notebook 01 — Data Preparation:** downloaded official annotations and precomputed CLIP ViT-B/32 vectors, joined VisualNews metadata, preserved the official splits and complete caption groups, checked IDs and vector validity, and exported aligned NumPy arrays and CSV manifests. The metadata comes from a third-party mirror and still needs independent verification.
- **Notebook 02 — Data Quality and Robustness:** measured cosine and metadata-only diagnostics, audited exact cross-split vector overlap, compared the four mismatch strategies, and defined our evaluation protocol. No trainable model was trained and final test performance was not measured.
- **Notebook 03 — Data Handoff and Evaluation:** provides reusable loading, paired batching, dataset fingerprints, slice selection and evaluation functions in `src/research_data.py`. The update is prepared; confirm the local run succeeds and the code is merged before training.

### Dataset ready for modeling

| Split | Samples | Complete caption groups |
|---|---:|---:|
| Train | 71,072 | 35,536 |
| Validation | 7,024 | 3,512 |
| Test | 7,264 | 3,632 |
| Total | 85,360 | 42,680 |

Each sample contains a 512-dimensional text embedding, a 512-dimensional image embedding and a binary target: **0 = pristine, 1 = falsified**. Every caption occurs in two rows: its original image and a replacement image. All feature pairs were retained; classes are balanced. The arrays are already extracted, so we do not need a GPU for the initial experiments.

### Why our modeling plan matters

| Diagnostic (validation) | Result |
|---|---:|
| Constant prediction | 50.00% accuracy |
| CLIP cosine threshold | 64.46% accuracy / 0.7128 AUROC |
| Publisher-only rule (audit only) | 76.52% accuracy |
| Cosine paired ranking | 59.40% |
| CLIP text–image strategy | 49.72% accuracy |
| CLIP text–text strategy | 82.80% accuracy |
| Same-publisher cosine subset | 65.25% accuracy (3,298 rows) |

The 33.09 percentage-point strategy gap and weak paired ranking motivate a trainable interaction model. Publisher metadata is strongly predictive, but this does **not** prove that a content-only model uses publisher shortcuts. Cosine accuracy did not drop in the same-publisher subset. Exact vector overlap also exists across splits despite zero ID overlap (20 shared train–test image fingerprints); we keep the original splits and evaluate an additional duplicate-excluded subset.

## 3. Recommended architecture (modeling part)

**Keep frozen CLIP ViT-B/32. Add an Interaction MLP as the main candidate, alongside the original concatenation MLP.** Do not start with cross-attention, encoder fine-tuning or a larger vision-language model. We have pooled vectors, not token/patch features or raw images, and we want controlled, CPU-friendly experiments. Gated fusion is optional after the main comparisons.

### A. Baseline: concatenation MLP

Text `t` (512) + image `v` (512) → concatenate (1024) → Linear(256) → GELU → Dropout(0.2) → Linear(128) → GELU → Dropout(0.2) → Linear(1).

The output is one raw logit per sample. Higher means more likely falsified. These widths are starting values, not proven optimal.

### B. Main candidate: Interaction MLP

Use the same frozen embeddings. Compute:

- `t`, `v`: the original vectors (512 each).
- `abs(t-v)`: coordinate-wise differences (512).
- `t*v`: coordinate-wise products (512).
- `cos(t,v)`: global cosine similarity (1).

Concatenate these into a **2049-dimensional vector**, then use the same MLP head as above. Explicit interactions make agreement and difference information available to the classifier rather than forcing it to learn all relationships from concatenation. This is a hypothesis, not a guarantee of higher accuracy or a new mathematical operation. These features are derived entirely from the allowed inputs; never use the annotation field `similarity_score`.

For an architecture comparison, report parameter counts and, if feasible, add a width-adjusted parameter-matched concatenation control. The Interaction MLP has more input weights, so a gain alone would not isolate the value of interaction features from model capacity.

### C. Proposed learning contribution: pairwise consistency

Train each architecture with standard binary cross-entropy (BCE), then train the **same** architecture with an added ranking loss. For a caption group, let `z0` be the raw mismatch logit for the original image and `z1` the logit for its replacement.

```text
rank_loss = mean(max(0, margin - (z1 - z0)))
total_loss = BCEWithLogitsLoss(logits, labels) + lambda * rank_loss
```

We want the replacement to receive a higher mismatch score. The pair is used for training only; at inference the model receives a single image-caption pair. Use the same model weights for both rows. Never pass the label, pair position, group ID or row index into the model.

**Our key comparison is BCE versus BCE + ranking on the same architecture, with identical batches, seeds and training budget.** Ranking losses and feature interactions are established ideas. Our proposed contribution is their controlled application and robustness assessment in this task; novelty and improvement still need evidence. Pairwise loss alone does not guarantee multimodal reasoning, so unimodal controls remain essential.

## 4. What you need to implement

| ID | Model | Objective |
|---|---|---|
| B0 | CLIP cosine | Existing diagnostic |
| B1 | Text-only MLP | BCE |
| B2 | Image-only MLP | BCE |
| B3 | Concatenation MLP | BCE |
| P1 | Concatenation MLP | BCE + ranking |
| B4 | Interaction MLP | BCE |
| P2 | Interaction MLP | BCE + ranking |
| Optional | Gated fusion or image-only paired training | BCE / BCE + ranking |

Start with B1–B3 and P1 to validate the training loop. Then run B4 and P2. An image-only ranking control is especially useful if the paired method improves: it tests whether improvement can be achieved without caption information. Do not select the winning architecture in advance.

### Suggested starting configuration

Use PyTorch, AdamW (learning rate 0.001, weight decay 0.0001), 64 caption groups per batch (128 rows), up to 30 epochs, early stopping with patience 5, dropout 0.2. Select checkpoints on validation macro-F1 using a fixed logit cutoff of 0. Start with margin = 1.0 and ranking weight = 0.1; compare a small validation-only grid (e.g. 0.05, 0.1, 0.5). Use matched seeds 42, 123 and 2026 and report mean and standard deviation. These are proposed hyperparameters; record changes and apply a comparable selection budget across models.

### How to start in VS Code

1. Accept the GitHub invitation, clone the private repository and create a `modeling` branch from updated `main`.
2. Create a Python environment and install the repository requirements. Install a compatible PyTorch CPU build from https://pytorch.org/get-started/locally/ (GPU optional). Record versions. Do not commit `.venv` or data.
3. Run Notebooks 01, 02 and 03 locally in order if the data is not already prepared. Compare `dataset_fingerprints.json` with mine; investigate differences before training. Alternatively use locally prepared artifacts only if access and redistribution terms permit. No dataset files in GitHub.
4. Read `docs/notebook03_handoff.md` and use the existing utilities. Run `python -m unittest discover -s tests -v`.

```python
from pathlib import Path
from src.research_data import load_split, paired_batches

root = Path('data/newsclippings_prepared')
train = load_split(root, 'train')
val = load_split(root, 'val')

# For each epoch, generate paired row indices.
for idx in paired_batches(train, groups_per_batch=64, seed=42, epoch=0):
    t = train.text[idx]       # (G, 2, 512)
    v = train.image[idx]      # (G, 2, 512)
    y = train.labels[idx]     # (G, 2), columns 0 and 1
    # Convert to tensors, flatten the two group rows to independent samples,
    # run the shared model, reshape logits to (G, 2), compute loss and optimize.
```

Use a single logit per sample with `BCEWithLogitsLoss`; do not sigmoid before loss. Change `epoch` each epoch to reshuffle. Use the same paired batches for BCE and BCE + ranking comparisons. The handoff doc contains the PyTorch loss sketch. Training code is still your task; the utilities do not train models.

## 5. Evaluation and deliverables

Use `prediction_frame` and `evaluate_predictions` from `src/research_data.py`. Keep one continuous label-1 score per manifest row and attach the correct `pair_id`. Use the saved slice membership CSVs from Notebook 03. See `docs/notebook03_handoff.md` for the API example.

- Train only on train; select architecture, hyperparameters and checkpoint using validation. Do not use test results to tune anything. Freeze the protocol before the final test run.
- Report Accuracy, Macro-F1, AUROC, Average Precision and Paired Ranking Accuracy. The main research outcome is paired ranking, alongside full-validation Macro-F1 and strategy-specific performance. Compare per-strategy, same-publisher complete pairs and duplicate-excluded subsets. Use group-aware uncertainty estimates where possible; repeated images/events may induce further dependence.
- IDs, publishers, strategy IDs, construction similarity, row order, and split names must never become model inputs. Metadata is allowed for auditing, grouping and evaluation only. The 76.52% publisher diagnostic is not a deployable-model baseline.
- Deliver `src/models.py`, training/evaluation scripts, reproducible configuration files, saved model weights (outside Git if large), aggregate validation metrics per seed/slice, learning curves, and a short interpretation of each ablation. These are suggested filenames; agree on structure before merging.

## 6. Goal and final contribution

We want a credible, lightweight mismatch detector that improves over cosine and tests whether the ranking objective gives additional value. We will look for improvements over the BCE-only counterpart in paired ranking and difficult strategies, without sacrificing overall performance. Report negative results if improvements do not materialize. There is no promised accuracy or state-of-the-art claim.

My next tasks are literature review, deeper data analysis, presentation, shared evaluation and preparing an external evaluation on VERITE (if access and feature compatibility allow). Use the truthful-versus-out-of-context subset with a clearly documented protocol; do not treat all misinformation categories as equivalent. We can later build a small image+caption inference demo using the same CLIP encoder/preprocessing and the selected head. Its output should be a mismatch risk score, not a verified fact-check verdict. Calibration can be considered using validation only.

**Scope:** the current approach uses pooled embeddings and synthetic mismatch labels. No raw-image/token-patch model or verified real-world generalization is available yet. Our current contributions are reproducible data engineering, empirical diagnostics and the controlled evaluation framework. The methodological contribution is proposed, and research novelty remains to be established.

## 7. References to read

- Luo et al. (2021), *NewsCLIPpings*: https://aclanthology.org/2021.emnlp-main.545/
- Radford et al. (2021), *CLIP*: https://proceedings.mlr.press/v139/radford21a.html
- Papadopoulos et al. (2025), *Similarity over Factuality*: https://arxiv.org/abs/2407.13488 — shows that lightweight similarity-based classifiers can be competitive. Its MUSE framework uses external evidence as well; our interaction head is not a reproduction of MUSE and cannot be compared directly without matching inputs/protocols.
- *VERITE: a Robust benchmark for multimodal misinformation detection accounting for unimodal bias*: https://link.springer.com/article/10.1007/s13735-023-00312-6

Internal evidence: Notebook 01 `data_report.json`, `pair_quality.csv`; Notebook 02 `diagnostic_metrics.csv`, `validation_slices.csv`, `paired_ranking.csv`, `feature_fingerprint_overlap.csv`, `evaluation_protocol.json`; Notebook 03 update `docs/notebook03_handoff.md` and `src/research_data.py`.
