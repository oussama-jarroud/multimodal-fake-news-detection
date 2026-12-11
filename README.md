<div align="center">

# Beyond Shortcuts
### Multimodal Deep Learning for Out-of-Context Misinformation Detection

**A two-person Master's research project on image–text consistency, paired learning and robust evaluation.**

![Python](https://img.shields.io/badge/Python-3.13.7%20tested-3776AB?style=flat-square&logo=python&logoColor=white)
![Jupyter](https://img.shields.io/badge/Jupyter-Notebooks-F37626?style=flat-square&logo=jupyter&logoColor=white)
![CLIP](https://img.shields.io/badge/CLIP-ViT--B%2F32-6059B8?style=flat-square)
![Dataset](https://img.shields.io/badge/Dataset-NewsCLIPpings-087F8C?style=flat-square)
![Status](https://img.shields.io/badge/Stage-Modeling%20handoff-E0A12B?style=flat-square)

[Overview](#overview) · [Architecture](#architecture) · [Results](#research-results) · [Setup](#getting-started) · [Roadmap](#roadmap)

</div>

---

## Overview

An authentic photograph can become misleading when it is paired with the wrong caption. This project focuses on **out-of-context (OOC) misinformation**, rather than general factual verification or image forgery detection.

**Research question:** Can a trainable multimodal neural network improve image–caption mismatch detection beyond global CLIP similarity, and does a pairwise ranking objective improve robustness compared with conventional classification training?

We use frozen CLIP representations and propose a lightweight trainable fusion network. The system is intended to produce a *mismatch risk score*, not a fact-check verdict.

| 85,360 | 42,680 | 512 + 512 | 50 / 50 |
| :---: | :---: | :---: | :---: |
| Image–caption pairs | Complete caption groups | Features per pair | Class balance |

> [!NOTE]
> **Current status:** Data preparation and diagnostic analysis have been completed locally. Notebook 03 and reusable handoff utilities have been prepared and pushed according to the team workflow; its local acceptance results are still to be confirmed. Neural network training, ablations and external evaluation are upcoming. The official test set is reserved for final performance evaluation.

## Architecture

### End-to-end research workflow

```mermaid
flowchart TD
    A[NewsCLIPpings annotations] --> D
    B[VisualNews metadata] --> D
    C[Precomputed CLIP embeddings] --> D
    D[01 · Data preparation] --> E[Aligned arrays and manifests]
    E --> F[02 · Quality and robustness analysis]
    E --> G[03 · Data handoff and evaluation]
    F --> G
    G --> H[Trainable multimodal models]
    H --> I[Controlled ablations and robustness evaluation]
    I --> J[External evaluation and inference demo]
    classDef done fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
    classDef planned fill:#fff7ed,stroke:#c2410c,color:#7c2d12
    class D,E,F done
    class H,I,J planned
```

### Proposed deep learning architecture

```mermaid
flowchart TD
    T[Caption] --> TE[Frozen CLIP text encoder]
    V[Image] --> VE[Frozen CLIP vision encoder]
    TE --> X[512D text vector]
    VE --> Y[512D image vector]
    X --> Z[Explicit feature interactions · 2049D]
    Y --> Z
    Z --> L1[Linear 256 · GELU · Dropout]
    L1 --> L2[Linear 128 · GELU · Dropout]
    L2 --> L3[Linear 1 · mismatch logit]
    L3 --> P[Sigmoid · mismatch score]
    classDef frozen fill:#e0f2fe,stroke:#0369a1,color:#0c4a6e
    classDef learned fill:#dcfce7,stroke:#15803d,color:#14532d
    class TE,VE frozen
    class L1,L2,L3 learned
```

The **Interaction MLP** receives the original text and image vectors, their absolute difference, element-wise product and cosine similarity. These features are derived only from the two allowed modalities. The current dataset stores the encoder outputs; the frozen encoders need not run during head training.

$$x=[t;v;|t-v|;t\odot v;\cos(t,v)]\in\mathbb{R}^{2049}$$

**Pairwise consistency learning (proposed).** Each caption group contains an original image and a replacement image. The same network scores each pair independently. In addition to binary cross-entropy, a ranking term encourages the falsified pair's mismatch logit to exceed the pristine pair's logit by margin $m$:

$$\mathcal{L}=\mathcal{L}_{\mathrm{BCE}}+\lambda\max(0,m-(z_1-z_0))$$

At inference time, only one caption and one image are required. The architecture and objective are hypotheses to test, not demonstrated improvements. Ranking losses and explicit vector interactions are established techniques; research novelty remains to be established.

## Dataset and data engineering

**Main benchmark:** [NewsCLIPpings Merged/Balanced](https://github.com/g-luo/news_clippings), built from VisualNews. Fakeddit was explored during preliminary dataset selection. VERITE is planned for external evaluation.

| Official split | Pristine (0) | Falsified (1) | Total pairs | Caption groups |
|---|---:|---:|---:|---:|
| Train | 35,536 | 35,536 | 71,072 | 35,536 |
| Validation | 3,512 | 3,512 | 7,024 | 3,512 |
| Test | 3,632 | 3,632 | 7,264 | 3,632 |
| **Total** | **42,680** | **42,680** | **85,360** | **42,680** |

Every caption has one pristine pair and one falsified pair. All feature pairs were retained, with 100% nonempty caption coverage and no detected cross-split VisualNews ID overlap. Each modality is a 512-dimensional `float32` CLIP vector, stored in a NumPy array aligned with its CSV manifest.

| Notebook | Scope | Status |
|---|---|---|
| [01 · Data Preparation](notebooks/01_NewsCLIPpings_Data_Preparation.ipynb) | Download/cache, metadata joins, split checks, paired-group preservation, feature alignment | Completed |
| [02 · Data Quality and Robustness](notebooks/02_NewsCLIPpings_Data_Quality_and_Robustness.ipynb) | Exact vector overlap, cosine and publisher diagnostics, strategy analysis, evaluation protocol | Completed |
| [03 · Data Handoff and Evaluation](notebooks/03_Data_Handoff_and_Evaluation.ipynb) | Reusable loading, paired batches, fingerprints, evaluation slices, metric utilities | Implemented; confirm local run |

## Research results

**Measured validation diagnostics — not trained-model results.** The cosine threshold was fitted on the training split and then evaluated on validation. No final test performance is reported.

| Method | Accuracy | Macro-F1 | AUROC |
|---|---:|---:|---:|
| Constant pristine prediction | 50.00% | 33.33% | — |
| CLIP cosine threshold | **64.46%** | **64.38%** | **0.7128** |
| Publisher-only rule (audit only) | 76.52% | 75.15% | — |

The publisher-only rule uses privileged metadata, not image/text content. It is a shortcut diagnostic, not a deployable model.

### Why average accuracy is not enough

| Mismatch generation strategy | Cosine accuracy | Paired ranking |
|---|---:|---:|
| CLIP text–image semantics | 49.72% | 52.28% |
| CLIP text–text semantics | 82.80% | 84.74% |
| ResNet scene similarity | 64.35% | 50.57% |
| SBERT person-related similarity | 60.99% | 50.00% |
| **All validation groups** | **64.46%** | **59.40%** |

The 33.09 percentage-point gap across strategies and 59.40% paired ranking accuracy motivate learning beyond global cosine similarity.

<details>
<summary><b>Additional findings and interpretation</b></summary>

- **Publisher shortcut:** all 1,863 validation pairs with different publishers are falsified in the available metadata. This shows metadata predictiveness, not that a neural model necessarily exploits it.
- **Same-publisher evaluation:** 3,298 balanced validation rows (1,649 complete caption groups) remain when both pairs have matching publishers. Cosine accuracy is 65.25%, slightly higher than full validation; there is no observed degradation for this baseline.
- **Feature overlap:** zero shared IDs does not guarantee zero identical embeddings. Train–validation shares 12 distinct image fingerprints; train–test shares 20 image and 1 text fingerprint; validation–test shares 1 of each. Equality of pooled vectors is not proof of raw-image duplication.
- **Data provenance:** the third-party VisualNews metadata mirror has not yet been independently verified against the official release.

Evidence: aggregate outputs generated by Notebooks 01–02 (`data_report.json`, `diagnostic_metrics.csv`, `validation_slices.csv`, `paired_ranking.csv`, `feature_fingerprint_overlap.csv`, `publisher_counts.csv`). These files are produced locally under `data/`.

</details>

## Modeling and evaluation plan

| ID | Model | Training objective | Status |
|---|---|---|---|
| B0 | CLIP cosine | Train-fitted threshold | Measured |
| B1 | Text-only MLP | BCE | Planned |
| B2 | Image-only MLP | BCE | Planned |
| B3 | Concatenation MLP | BCE | Planned |
| P1 | Concatenation MLP | BCE + ranking | Planned |
| B4 | Interaction MLP | BCE | Planned |
| P2 | Interaction MLP | BCE + ranking | Planned |

Compare B3 with P1 and B4 with P2 to isolate the ranking objective. Compare B3 with B4 to investigate explicit interactions, reporting model capacity and considering a parameter-matched control. Use matched seeds, consistent training budgets and validation-based model selection. Gated fusion is an optional extension, not a requirement.

**Evaluation:** Accuracy, Macro-F1, AUROC, Average Precision and Paired Ranking Accuracy on the official benchmark, complete same-publisher groups, each generation strategy and duplicate-excluded slices. Train on train; select on validation; freeze the model and protocol before scoring test. Never use construction metadata, IDs, publisher names, strategy IDs or row order as predictive features.

The goal is to establish whether the proposed training objective provides measurable improvement over the same BCE-only model, particularly for difficult strategies and paired ranking. Report negative findings as well as improvements.

## Repository structure

```text
multimodal-fake-news-detection/
├── notebooks/
│   ├── 01_NewsCLIPpings_Data_Preparation.ipynb
│   ├── 02_NewsCLIPpings_Data_Quality_and_Robustness.ipynb
│   └── 03_Data_Handoff_and_Evaluation.ipynb
├── src/
│   └── research_data.py
├── tests/
│   └── test_research_data.py
├── docs/
│   ├── data_contract.md
│   ├── notebook03_handoff.md
│   └── MODELING_HANDOFF.md
├── data/                         # Generated locally; Git-ignored
│   ├── newsclippings_downloads/
│   ├── newsclippings_prepared/
│   ├── newsclippings_quality/
│   └── newsclippings_handoff/
├── requirements.txt
├── .gitignore
└── README.md
```

## Getting started

Use Git, VS Code with the Python and Jupyter extensions, and Python 3.11–3.12 (recommended by the original requirements) or the locally tested Python 3.13.7 environment. Allow at least 10 GB of free disk space. GPU is not required for the data pipeline or initial pooled-feature models.

```bash
git clone https://github.com/oussama-jarroud/multimodal-fake-news-detection.git
cd multimodal-fake-news-detection
```

<details open>
<summary><b>Windows (PowerShell)</b></summary>

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install --upgrade pip
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

</details>

<details>
<summary><b>macOS / Linux</b></summary>

```bash
python3 -m venv .venv
.venv/bin/python -m pip install --upgrade pip
.venv/bin/python -m pip install -r requirements.txt
```

</details>

Open the repository root in VS Code and select `.venv` as the notebook kernel. Run Notebooks 01, 02 and 03 in order. Notebook 01 requires internet for the initial downloads; 02 and 03 reuse local outputs. Confirm `feature_ready_all_splits` is true and review the handoff report before training. Run unit tests from the project root using the selected environment:

```bash
python -m unittest discover -s tests -v
```

For modeling, install a compatible [PyTorch build](https://pytorch.org/get-started/locally/) separately and record its version. Read the [modeling guide](docs/MODELING_HANDOFF.md) and the [handoff API documentation](docs/notebook03_handoff.md). Compare `dataset_fingerprints.json` across both computers to verify identical prepared artifacts.

## Roadmap

- [x] Preliminary Fakeddit investigation and main benchmark selection
- [x] NewsCLIPpings local preparation and feature integrity checks
- [x] Diagnostic baselines and robustness analysis
- [x] Reusable data handoff and evaluation utilities implemented
- [ ] Confirm Notebook 03 local acceptance and teammate dataset fingerprints
- [ ] Unimodal and multimodal neural network baselines
- [ ] Interaction MLP and pairwise ranking objective
- [ ] Controlled ablations, multiple seeds and final test evaluation
- [ ] Literature review and external evaluation on VERITE
- [ ] Inference demonstration, report and presentation

**Collaboration:** data engineering and evaluation are owned by the data-pipeline member; neural network development and training by the modeling member. Research interpretation, final evaluation and documentation are shared. Use `data-pipeline` and `modeling` feature branches, with reviewed pull requests into `main`.

> [!IMPORTANT]
> Do not commit datasets, embeddings, row-level manifests, slice memberships, credentials or virtual environments. Clear notebook cell outputs before committing. Follow the original dataset usage terms; a private repository does not grant redistribution rights.

## Scope and limitations

- NewsCLIPpings contains synthetic mismatches, not verified factual-truth labels.
- Metadata mirror equivalence and original feature correspondence remain unverified independently.
- Exact ID and vector audits do not rule out near-duplicates, shared events or pretraining overlap.
- Pooled CLIP vectors do not support genuine token–patch cross-attention, encoder fine-tuning or pixel-level explanations without additional inputs.
- Real-world generalization and superiority of the proposed model remain to be tested.

## References

- Luo et al. (2021), [NewsCLIPpings: Automatic Generation of Out-of-Context Multimodal Media](https://aclanthology.org/2021.emnlp-main.545/) · [Author feature files](https://huggingface.co/g-luo/news-clippings)
- [VisualNews repository](https://github.com/FuxiaoLiu/VisualNews-Repository)
- Radford et al. (2021), [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html)
- Papadopoulos et al. (2025), [Similarity over Factuality](https://arxiv.org/abs/2407.13488)
- [VERITE: a Robust benchmark for multimodal misinformation detection accounting for unimodal bias](https://link.springer.com/article/10.1007/s13735-023-00312-6)

---

<div align="center">

**Master's Deep Learning Research Project**  
Reproducibility · Multimodal consistency · Robust evaluation

</div>
