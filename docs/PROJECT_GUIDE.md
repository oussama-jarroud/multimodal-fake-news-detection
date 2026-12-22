# Image–caption mismatch detection: from dataset to working model

**Project status, 22 December 2026.** The best model is **Adapter-Large** (CLIP ViT-L/14, §11c). The classifier is trained, selected, exported and evaluated on the official NewsCLIPpings test set. The raw CLIP encoder has been verified against six original VisualNews photos (revised rule, see §11). VERITE has been evaluated (NB09 run `e4cf0d29b357`), and raw image + caption inference runs (NB10 run `6d4f097ab510`, `scripts/predict.py`).

**If the deadline is close:** read [the one-minute explanation](#1-the-one-minute-explanation), [the official results](#10-notebook-09--the-official-test), [the handoff and runnable demo](#12-notebook-10--web-application-handoff) and [the deadline checklist](#13-deadline-checklist). For the full story, follow the notebooks in order below.

| Question | Answer from this project's files |
|---|---|
| What did we build? | A model that scores how well one photograph fits one news caption. A higher score indicates a potential mismatch. |
| What did we train? | Small neural classifiers on precomputed CLIP features. We did not train CLIP itself. |
| Which model is best? | **Adapter-Large** (Notebook 13, §11c), 460,805 trainable parameters. Adapter-Base (329,733 parameters, §11b) is the lighter fallback for the web app. Relation (65,729) is kept as a comparison. |
| Where are the weights? | Adapter-Large: `results/nb13/eaf6dbe3a5e0/bundle/` plus `data/external/clip_large/`. Adapter-Base: `results/nb11/fa2a28937943/bundle/`. Relation: `results/nb08/8f88409a69f0/bundle/`. For the web app, send the package built by `scripts/build_handoff.py` (§12). |
| Does it work locally? | Yes on stored embeddings. Section 12 reproduces six predictions on CPU. |
| How well did it do? | Official test, Adapter-Large: **84.07% accuracy, 0.8407 macro-F1, 0.9217 AUROC, 92.70% paired ranking**. Adapter-Base: 72.05%, 0.7201, 0.8012, 78.94%. Relation: 68.10%, 0.6810, 0.7645, 72.03%. |
| Do we need to train again? | No. Notebook 13 froze and evaluated Adapter-Large. Test and VERITE have now been used three times, so don't tune further against them. |
| Is the 91 GB archive required? | No. `scripts/stream_visualnews_references.py` streams the start of the archive and recovered 6 pristine training photos after 50 MB. |
| Is VERITE evaluated? | Yes, on the 683 available-image examples: Adapter-Large 0.581 macro-F1 / 0.719 AUROC, Adapter-Base 0.525 / 0.661, cosine B/32 0.542 / 0.666. Adapter-Large gains on out-of-context photos, not on false claims about the right photo. |

**The three models, in order**

| Name | What it is | How to introduce it |
|---|---|---|
| **Relation** (Notebooks 05–09) | First model: compares the CLIP ViT-B/32 vectors directly | "Our first model" |
| **Adapter-Base** (Notebook 11) | Improved head: learns its own projection of photo and caption before comparing them | "An improved version with a better classifier" |
| **Adapter-Large** (Notebooks 12–13) | Same head on the larger CLIP ViT-L/14 | "Our final model, with a larger image–text encoder" |

This guide distinguishes the original [team proposal](MODELING_HANDOFF.md) from the actual Kaggle runs. The saved architecture, configurations and result tables determine what we can report. Paths in code blocks start at the repository root. Data and run artifacts may only exist in the private working copy.

## 1. The one-minute explanation

Imagine a genuine photograph of a flooded road in one city. Someone posts it under a story about a flood in another city. The photo may be unedited and the story may describe a real event. What is misleading is the connection between them. This is **out-of-context misinformation**.

We ask two questions:

1. Can a small learned classifier distinguish matched and mismatched pairs better than simply measuring how similar the image and caption are in CLIP's representation?
2. Does explicitly teaching the classifier to rank a replacement image above the original in mismatch score help it generalize?

Our evidence supports the first question **on NewsCLIPpings**. The controlled ranking experiment did not show a reliable extra benefit. The model still struggles when the replacement looks highly relevant. For instance, both flood photos might fit the generic words “flooded road.” Without location evidence, apparent agreement can be misleading.

```text
                         PRECOMPUTED FOR NEWSCLIPPINGS
caption ──► CLIP text encoder  ──► 512 numbers ─┐
                                               ├─► compare the vectors ─► small neural network
photo   ──► CLIP image encoder ──► 512 numbers ─┘                           │
                                                                          ▼
                                                              one mismatch score
                                                          < 0                 >= 0
                                                   no mismatch flagged    review this pair
```

The diagram shows Relation and Adapter-Base; Adapter-Large has the same flow with 768 numbers (CLIP ViT-L/14). The left side is the **encoder**. The right side is the **classifier**, also called the **head**. We already had the middle vectors for the benchmark. That is why a model could be trained without the original JPEGs. New uploads and VERITE start at the left and require a working encoder.

### What the labels mean

| Label | NewsCLIPpings term | Meaning in this experiment |
|---|---|---|
| 0 | Pristine | The dataset's original caption–image association. |
| 1 | Falsified | The caption is paired with a replacement image. This is the positive class. |

The labels describe how examples were constructed. They do not certify the original article's truth. A replacement can still look plausible. The system neither searches evidence nor verifies sources, dates, locations, image editing or deepfakes. Use **“Potential image–caption mismatch”**, not “Fake news detected.”

### Who did what and why

| Stage | Work | What it made possible |
|---|---|---|
| Teammate, 01–03 | Prepare and audit data, establish baselines and reusable evaluation code | Everyone trains on the same rows and measures results consistently. |
| Modeling, 04 | First single-seed neural comparisons | Check whether using both modalities helps. |
| Modeling, 05–07 | Controlled architectures, objectives and robustness experiments | Separate the effects of model size, input representation and ranking loss. |
| Modeling, 08 | Choose by validation results and freeze weights and rules | Hand off one reproducible classifier. |
| Evaluation, 09 official | Evaluate the frozen choice on reserved data | Final in-dataset benchmark. |
| Integration, 09 external and 10 | Verify raw encoder, evaluate transfer, serve predictions | Embedding inference is available; verified raw inference and external evaluation remain open. |

## 2. Understanding the data and CLIP

### Three names that are easy to confuse

- **VisualNews** supplies original news photographs, captions and associated metadata. A path in its metadata tells you where a photograph belongs; it does not contain the photograph.
- **NewsCLIPpings Merged/Balanced** defines which items belong together, which images are replacements, and the official training, validation and test splits. We use its published CLIP vectors. The earlier Fakeddit exploration described in the handoff raised concerns about learning dataset-source patterns instead of relationships. The team chose a benchmark directly targeting mismatches.
- **VERITE** is a separate benchmark with truthful, miscaptioned and out-of-context examples. We want to measure transfer to a different collection without retraining. It is not a source of training photos for verification.

### One row versus one group

These abbreviated rows come from `data/newsclippings_prepared/features/train_manifest.csv`. The caption describes Saudi troops on an army truck near the Yemen border.

| `pair_id` | `caption_id` | `image_id` | `label` | `feature_row` |
|---|---:|---:|---:|---:|
| `train:0` | 620701 | 620701 | 0 | 0 |
| `train:1` | 620701 | 1179991 | 1 | 1 |

One **row** is one image and one caption. One **group** consists of both rows for a caption. The text vector is shared, while the image vectors differ. A model that reads only the caption cannot choose between those two images. The web app needs only **one row**: comparing the two rows is a training or evaluation technique.

An obvious cheat would be to compare caption and image IDs in this example. That would reveal a dataset convention unrelated to what is depicted. We exclude identifiers, publishers, strategy, split, annotation similarity, labels, group position and row order from predictive inputs. IDs are useful for joins, auditing and attribution only.

| Official split | Rows | Complete groups | Original | Replacement | Purpose |
|---|---:|---:|---:|---:|---|
| Training | 71,072 | 35,536 | 35,536 | 35,536 | Learn weights and fit the baseline cutoff. |
| Validation | 7,024 | 3,512 | 3,512 | 3,512 | Choose checkpoints and compare model designs. |
| Test | 7,264 | 3,632 | 3,632 | 3,632 | Evaluate the frozen choice. |
| **Total** | **85,360** | **42,680** | **42,680** | **42,680** | All official feature pairs retained. |

### How CLIP represents a caption and photograph

CLIP was pretrained to bring matching texts and images closer in a shared representation and distinguish other pairings. The **ViT-B/32** variant uses a Vision Transformer with 32-pixel patches on its processed image. Its text encoder reads tokens, not raw words. Both sides project their output into the same vector space. Here each modality is summarized by **one vector of 512 floating-point values**. We use the pooled output rather than individual word or patch representations.

An **embedding** is a learned numerical description. A coordinate is not a named fact such as the year or city. You cannot reliably reconstruct the original photograph from the 512 numbers. “Frozen CLIP” means our optimizer never updates CLIP's parameters. This reduces training cost but limits us to information the embeddings retained. Token-to-patch attention would require different inputs.

For a nonzero vector `x`, L2 normalization divides it by its length: `x / sqrt(sum(x²))`. Our `float32` vectors have length approximately one. For text `t` and image `v`:

```text
cosine(t,v) = sum(t_i * v_i) / (length(t) * length(v))
            ≈ sum(t_i * v_i) for unit vectors
```

Cosine measures alignment, so larger values normally mean **more similar**. Our positive label represents mismatch, so the baseline uses **negative cosine**. Every model then follows the same convention: a larger score means stronger evidence of mismatch.

## 3. Notebook 01 — data preparation

[Open Notebook 01](../notebooks/01_NewsCLIPpings_Data_Preparation.ipynb) · [Data contract](data_contract.md)

**Problem:** the official annotations, the photos' metadata and the precomputed embeddings are not one ready-to-train table. A wrong join could silently associate a correct caption with the wrong vector.

1. Read the official Merged/Balanced annotations and keep the provided split boundaries. Audit counts and binary labels.
2. Check that each caption group contains one original and one replacement. Inspect repeated IDs and text across splits; checking structural integrity is different from measuring test performance.
3. Join caption information by `caption_id` and image information by `image_id`. Using the caption ID to fetch both would accidentally give a replacement row its original image. Retrieve text, relative paths and publisher fields from VisualNews metadata. The mirror's equivalence to official metadata still needs independent confirmation.
4. Associate each row with the authors' precomputed text and image representations. Check availability, dimensions, numerical validity and alignment. Preserve complete groups and write the feature row index explicitly.
5. Export per-split annotations, aligned arrays, manifests and quality reports. The optional raw-photo pilot is separate; the feature export does not populate an image folder.

```text
data/newsclippings_prepared/
├── data_report.json, label_mapping.json
├── class_counts.csv, pair_quality.csv, feature_quality.csv
├── id_overlap.csv, text_overlap.csv
├── {train,val,test}_annotations.csv
└── features/
    ├── {train,val,test}_manifest.csv   # meaning of each row
    ├── {train,val,test}_text.npy       # [N,512] caption embeddings
    └── {train,val,test}_image.npy      # [N,512] image embeddings
```

The key invariant is `manifest.feature_row = i` → text array row `i` and image array row `i`. Shuffle indices together, never the arrays independently. For training, both matrices have shape `[71072,512]`.

**What this stage achieved:** we can train with compact numerical data without reading a 91 GB photo archive. We cannot yet turn arbitrary uploaded files into those vectors.

## 4. Notebook 02 — quality, shortcuts and the baseline

[Open Notebook 02](../notebooks/02_NewsCLIPpings_Data_Quality_and_Robustness.ipynb)

The team first asked how well simple rules perform and where the dataset may reward shortcuts.

### Four checks and what they tell us

1. **Exact vector overlap.** Different IDs do not guarantee different content. Hash each vector's bytes and compare fingerprints across splits. The handoff records 20 shared train–test image fingerprints despite no ID overlap. This catches identical representations, not every near-duplicate or recurring event. Keep official splits intact and repeat evaluation on a duplicate-excluded subset.
2. **Cosine baseline.** Recompute similarity from the two allowed embeddings, never the construction field `similarity_score`. On training data, choose the finite negative-cosine cutoff maximizing `TPR − FPR`, equivalent to maximizing balanced accuracy. Freeze it at `−0.3000221252441406`. Predict mismatch when `−cosine >= cutoff`, equivalently when cosine is at most about `0.3000`. For example, cosine `0.24` flags a mismatch; `0.36` does not.
3. **Publisher shortcut.** Predict an aligned pair when publishers match and a mismatch otherwise. The high validation accuracy shows that metadata is predictive. It does not prove that a classifier trained only on embeddings uses the same shortcut. Check complete groups where publisher differences cannot separate candidates.
4. **Generation strategies.** The benchmark combines four ways of selecting replacements. An image chosen specifically for its similarity to the caption can fool a similarity detector. Inspect results separately. The team handoff identifies the difficult CLIP text–image and easier text–text cases. Use the saved strategy IDs when discussing other slices unless their names have been verified against the release.

| Validation diagnostic | Result | Interpretation |
|---|---:|---|
| Always pristine | 50.00% accuracy | Balanced classes make a constant rule correct half the time. |
| Negative cosine | 64.46% accuracy, 0.7128 AUROC | Useful reference without a neural classifier. |
| Publisher-only audit | 76.52% accuracy | Dataset artifact; not an eligible system input. |
| Cosine on same-publisher groups | 65.25% accuracy, 3,298 rows | No obvious drop here; not proof of independence. |
| Cosine paired ranking | 59.40% | Orders the two candidates correctly less often than row accuracy might suggest. |
| Strategy 0 versus strategy 1 | 49.72% vs 82.80% accuracy | The overall mean hides a large difficulty gap. |

**Outputs:** `data/newsclippings_quality/` contains `diagnostic_metrics.csv`, `paired_ranking.csv`, `validation_slices.csv`, `feature_fingerprint_overlap.csv`, `validation_hard_cases.csv`, publisher counts, cosine histograms and `evaluation_protocol.json`. The protocol captures inputs, exclusions, score direction and evaluation rules. No neural model was fitted here.

## 5. Notebook 03 — common evaluation and training interface

[Open Notebook 03](../notebooks/03_Data_Handoff_and_Evaluation.ipynb) · [Utility documentation](notebook03_handoff.md) · [Implementation](../src/research_data.py)

**Why this matters:** two people can use the same classifier and get different results if predictions are in a different order, class 1 is reversed, or a subset contains only the easy half of a group. Notebook 03 standardizes the data and checks it reproduces Notebook 02's validation reference.

| Utility | Role |
|---|---|
| `load_split` | Read features and metadata and check the row/group contract. |
| `paired_batches` | Shuffle caption groups deterministically for a given seed and epoch. Return indices with original first and replacement second. |
| `prediction_frame` | Attach one continuous mismatch score to the right `pair_id`. |
| `evaluate_predictions` | Align predictions, apply the fixed threshold, compute aggregate and subset metrics, and guard test usage. |

With 64 groups per batch, `text[idx]` and `image[idx]` each have shape `[64,2,512]`. Flatten the group and pair axes to `[128,512]`, score 128 independent rows with shared weights, then reshape the logits to `[64,2]` for paired calculations. There are 556 training batches per full epoch; the final batch contains 16 groups. Position controls the loss calculation, not the classifier input.

`data/newsclippings_handoff/` contains `handoff_report.json`, `handoff_integrity.csv`, `dataset_fingerprints.json`, per-split `*_slice_membership.csv`, `evaluation_slice_counts.csv` and `validation_baseline_check.csv`. A SHA-256 fingerprint records file identity so a changed dataset or code version can be detected. The report confirms baseline reproduction. Its `test_performance_evaluated: false` describes **that stage**; the later official test is recorded separately in Notebook 09.

### How to read every results table

Let a positive prediction mean “mismatch.” TP = correctly flagged replacement, FP = original falsely flagged, TN = original correctly accepted, FN = missed replacement.

| Quantity | Computation or intuition | Why it matters |
|---|---|---|
| Accuracy | `(TP + TN) / N` | Fraction of correct row decisions. |
| Mismatch precision | `TP / (TP + FP)` | Of the pairs we flagged, how many were replacements? |
| Mismatch recall | `TP / (TP + FN)` | Of all replacements, how many were flagged? |
| F1 | `2 × precision × recall / (precision + recall)` | Requires both precision and recall. |
| Macro-F1 | Compute F1 separately for each class, then take the unweighted mean. | Gives the two labels equal weight. This was the final selection metric. |
| Balanced accuracy | Mean of the two class recalls. | Same as accuracy on a perfectly class-balanced sample, but not necessarily on VERITE. |
| AUROC | How often a random positive scores higher than a random negative, with half credit for ties. | Measures separation across thresholds, not fixed-cutoff accuracy. |
| Average precision (AP) | Precision averaged over increases in recall as the cutoff changes. | Describes the quality of the ranked positive results; depends on class frequency. |
| Paired ranking accuracy | Within each caption group, credit 1 if `z1 > z0`, 0.5 if tied, 0 otherwise; average over groups. | Can it identify the less appropriate image **for the same caption**? |

Example: scores `z0 = 0.2` and `z1 = 0.8` correctly order a pair but flag both images at cutoff zero. Ranking is correct and row accuracy is only 50%. This explains why a model can improve one metric without improving the other. A change from 60% to 72% is **12 percentage points (pp)**.

## 6. Notebook 04 — first neural baselines

[Open Notebook 04](../notebooks/04_Multimodal_Deep_Learning_Baselines.ipynb) · [Saved comparison](../results/nb04/20261215T121001142825Z/results/model_comparison.csv)

The first Kaggle run checked whether the training loop worked and whether both modalities were useful. A **multilayer perceptron (MLP)** repeatedly takes weighted sums plus biases and applies nonlinear activations. A final linear layer produces one unrestricted number, the **logit** `z`.

### How the network learns

1. Initialize the network weights using a fixed random seed. Prepare complete caption groups.
2. Compute logits for all rows in a batch. During training, **dropout** randomly turns off some hidden activations so the model cannot rely on exactly the same units every time. **ReLU** keeps positive values and replaces negatives with zero.
3. For `y ∈ {0,1}`, the sigmoid `p = 1/(1+exp(−z))` maps the logit to `[0,1]`. Binary cross-entropy is `−y log(p) − (1−y) log(1−p)`. It heavily penalizes confident mistakes. PyTorch's `BCEWithLogitsLoss` computes this stably from the logit. Do not apply sigmoid before that loss.
4. Backpropagation computes how changing each parameter would change the loss. AdamW updates weights using running gradient statistics and weight decay. Only the classifier parameters change.
5. An **epoch** is one pass through training data. At the end, switch to evaluation mode, disable dropout and measure held-out validation performance. A **checkpoint** is a saved set of learned parameters. Keep the strongest validation checkpoint instead of blindly using the last epoch.

Notebook 04: seed 42, up to 30 epochs, patience 5, AdamW learning rate `0.001`, weight decay `0.0001`, 64 groups per batch, neural cutoff `0`. The best checkpoint maximizes validation macro-F1; ties prefer lower validation BCE, then earlier epoch.

| Validation model | Input → hidden widths → output | Accuracy | Macro-F1 | Paired ranking |
|---|---|---:|---:|---:|
| Cosine | Fixed similarity rule | 64.46% | 0.6438 | 59.40% |
| Text only | 512 → 256 → 64 → 1 | 50.00% | 0.4997 | 50.00% |
| Image only | 512 → 256 → 64 → 1 | 53.27% | 0.5327 | 54.93% |
| Concatenation | 1,024 → 512 → 128 → 1 | 64.31% | 0.6413 | 69.85% |

**Interpretation:** identical text per group explains chance-level text-only ranking. Image-only performance modestly above chance suggests image-side patterns. Combining modalities improves paired ranking but does not yet beat cosine on macro-F1. This motivates changing how the network sees the relationship.

**Outputs:** `results/nb04/20261215T121001142825Z/` contains configuration, training and per-model histories, validation metrics and comparison. See [learning curves](../results/nb04/20261215T121001142825Z/figures/learning_curves.png) and [confusion matrices](../results/nb04/20261215T121001142825Z/figures/confusion_matrices.png). These figures are **validation baselines**, not the final classifier's official test results. Notebook 05 starts its own reproducible chain.

## 7. Notebook 05 — compact networks and the selected architecture

[Open Notebook 05](../notebooks/05_Compact_Fusion_and_Overfitting.ipynb) · [Training implementation](../results/nb05/52a0b0981ddb/fit_heads.py) · [Curves](../results/nb05/52a0b0981ddb/figures/curves.png)

### The original proposal versus the executed experiment

| Item | Initial handoff proposal | What the saved runs actually used |
|---|---|---|
| Interaction features | `t, v, abs(t−v), t*v, cosine` = 2,049 | `t*v, abs(t−v), cosine` = **1,025**, in that order. |
| Hidden network | Suggested 256 → 128, GELU | Relation: 64 units, ReLU, dropout 0.3. |
| Experiment budget | Suggested early stopping, seeds 42/123/2026 | Main comparison: 15 fixed epochs, seeds **42/123/2024**. |
| Ranking loss | Proposed comparisons across several architectures | Controlled test on **compact concatenation only**. No relation + ranking result. |
| Selection | Ranking emphasized as a research outcome | Mean validation macro-F1 determines model selection; ranking is separately reported. |
| External benchmark | Suggested truthful vs out-of-context | Current binary mapping includes both mismatch categories; category results must be separate. |

The handoff is a design proposal. Cite the saved runs for actual implementation details. In particular, do not describe the deployed model as a 2,049-input network trained with ranking loss.

### What changed in the model

| Model name | Input | Hidden layers and dropout | Purpose |
|---|---|---|---|
| `image` | Image only | 256 (0.3), 64 (0) | Diagnostic control. |
| `concat04` | `[t,v]`, 1,024 features | 512 (0.3), 128 (0.2) | Repeat the large fusion model under the new budget. |
| `compact` | `[t,v]`, 1,024 features | 64 (0.3) | Reduce capacity and provide a size-matched comparison. |
| `relation` | `[t*v, abs(t−v), cosine]`, 1,025 features | 64 (0.3) | Give the head direct information about agreement and disagreement. |

All four use BCE. Four architectures times three seeds = 12 training runs. The main chain uses AdamW, learning rate `0.001`, weight decay `0.0001`, 64 groups per batch, 15 epochs per fit and cutoff zero. The three seeds change initialization and shuffling so we can see whether outcomes depend on chance.

### Inside `relation`, step by step

1. **Element-wise product** `t*v` gives 512 numbers. Similar signs give a positive product and opposing signs a negative product. The sum is the dot product, but keeping each product allows different dimensions to be weighted differently.
2. **Absolute difference** `abs(t−v)` gives 512 nonnegative numbers describing how far corresponding coordinates differ.
3. **Cosine** gives one summary of overall alignment. For unit vectors it is already recoverable from the products; including it makes the summary directly available.
4. Concatenate the three blocks, apply a learned linear map to 64 values, then ReLU, dropout during training, and a final linear map to one mismatch logit.

```text
                         ┌─ element-wise product ── 512 ─┐
t: [N,512], v: [N,512] ──┼─ absolute difference ──── 512 ─┼─► [N,1025]
                         └─ cosine similarity ─────── 1 ─┘       │
                                      Linear(1025,64) ◄─────────┘
                                             ↓
                                      ReLU → Dropout(0.3)
                                             ↓
                                      Linear(64,1) → z
```

Toy example using two dimensions: `t = [1,0]`, `v = [0.8,0.6]`. Products are `[0.8,0]`, differences `[0.2,0.6]`, cosine `0.8`. The input is `[0.8,0,0.2,0.6,0.8]`. The actual network uses 512 dimensions per modality. It learns how to weight these patterns; no hand-written rule converts this example into a verdict.

**Parameter count:** `1025 × 64 + 64` weights and biases in the first layer, plus `64 × 1 + 1` in the output = **65,729**. The compact concatenation control has 65,665, just 64 fewer. This makes feature representation a more plausible explanation for a performance gap than sheer model size. The counts exclude CLIP.

### Overfitting and checkpoint choice

Overfitting occurs when training performance improves but generalization does not. Watch the training and validation BCE curves. A network may classify more validation rows correctly while becoming very confident on its remaining mistakes, so its BCE can get worse even as macro-F1 improves.

| Three-seed mean | Macro-F1 at lowest validation BCE | Macro-F1 at best validation F1 | Validation BCE at best F1 |
|---|---:|---:|---:|
| `concat04` | 0.6213 | 0.6397 | 0.7764 |
| `compact` | 0.6319 | 0.6340 | 0.6373 |
| `relation` | 0.6706 | 0.6764 | 0.5809 |

The large model's mean validation BCE at its minimum was 0.6464. Its later F1-selected checkpoints had substantially higher loss. Relation performed better on both criteria. The relation F1-selected epochs were **10, 8 and 11** for seeds 42, 123 and 2024. The exported run uses seed 42, epoch 10.

**Outputs:** `results/nb05/52a0b0981ddb/` holds shared `newsclip_head.py`, `fit_heads.py`, `development.py`, checkpoints, `configs/training.json`, `results/training_history.csv`, `overfitting.csv`, `checkpoint_comparison.csv`, `cosine_reference.csv`, `validation_metrics.csv` and a completion marker. Keep the whole saved output for later Kaggle stages.

## 8. Notebooks 06 and 07 — testing the explanation

### Notebook 06: does an extra ranking loss help?

[Open Notebook 06](../notebooks/06_Paired_Ranking_Ablation.ipynb) · [Per-seed changes](../results/nb06/080cbc0bff57/results/ranking_delta_pp.csv) · [Plot](../results/nb06/080cbc0bff57/figures/ranking_deltas.png)

An **ablation** is a comparison that changes one component while holding other conditions constant. Both arms use the same compact network. The initialization and group batch order are matched within each seed and checked using hashes. Six fits = two objectives × three seeds.

```text
z0 = mismatch logit for original image
z1 = mismatch logit for replacement image
ranking penalty per group = max(0, 1 − (z1 − z0))
compact loss              = BCE
compact_rank loss         = BCE + 0.1 × mean(ranking penalty)
```

If `z0 = −0.8` and `z1 = 0.7`, the gap is 1.5, so there is no penalty. If `z0 = 0.3` and `z1 = 0.5`, the order is correct but the gap is only 0.2, so the penalty is 0.8 before weighting. BCE still teaches which side of zero each row should be on.

| Full validation | Compact BCE | Compact BCE + ranking | Change and paired 95% interval |
|---|---:|---:|---:|
| Macro-F1 | 0.6340 | 0.6316 | −0.24 pp [−0.76, +0.31] |
| Paired ranking | 69.68% | 69.79% | +0.11 pp [−0.64, +0.83] |

Both intervals include zero. This experiment does not support a consistent benefit at this margin and weight. It does not rule out other objectives or architectures. **The final model's higher paired ranking is not evidence that the extra loss worked.** The final model used BCE alone.

Outputs in `results/nb06/080cbc0bff57/` include validation metrics, `ranking_delta_pp.csv`, training histories, checkpoints, figures and completion metadata. The intervals above come from Notebook 08.

### Notebook 07: does the classifier rely on benchmark patterns?

[Open Notebook 07](../notebooks/07_Shortcut_and_Held_Out_Strategy_Tests.ipynb) · [Held-out changes](../results/nb07/d5e4de7df6f2/figures/held_out_deltas.png)

**Standard slices** keep the trained models fixed and evaluate subsets: same-publisher complete groups, groups without identified exact overlaps, and each generation strategy. **Held-out strategy tests** instead retrain the model without one type of replacement to ask whether the learned rule transfers to an unseen construction method.

For each of four folds, remove one strategy from training and checkpoint-selection validation. Train on the three remaining strategies. Fit the cosine cutoff using only the seen training strategies. Choose neural checkpoints using only seen validation strategies. Finally evaluate the withheld **validation** strategy. Five neural variants × three seeds × four folds = 60 fits. The official test split is not part of this exercise.

| Relation model, validation | Standard macro-F1 | Strategy withheld during development | Change, pp |
|---|---:|---:|---:|
| Strategy 0 | 0.5500 | 0.4913 | −5.88 |
| Strategy 1 | 0.8399 | 0.8200 | −1.99 |
| Strategy 2 | 0.6812 | 0.6724 | −0.88 |
| Strategy 3 | 0.6333 | 0.6023 | −3.10 |

Strategy 0 is the clearest weakness. Held-out accuracy was about 50.21% and mismatch recall about 35.69%. Even when the model sees all strategies during training, it struggles with this subset. That is a useful limitation to present, not a reason to discard the fold.

On ordinary validation, relation macro-F1 was 0.6764 overall, 0.6825 on same-publisher groups and 0.6763 after exact duplicate exclusion. Those checks do not reveal a large aggregate drop. They cannot eliminate all shortcuts, near-duplicates or event overlap. Withholding a strategy also reduces training size, so the drop cannot be attributed solely to the strategy itself.

**Outputs:** `results/nb07/d5e4de7df6f2/results/` contains `standard_slices.csv`, `fold_sizes.csv`, `fold_history.csv`, `held_out.csv`, `strategy_deltas.csv`. Read the standard and held-out columns separately; the fold-specific models are diagnostic, not deployment candidates.

## 9. Notebook 08 — choose and freeze the model

[Open Notebook 08](../notebooks/08_Model_Comparison_and_Freeze.ipynb) · [Decision report](../results/nb08/8f88409a69f0/results/selection_report.md) · [Full comparison](../results/nb08/8f88409a69f0/results/model_comparison.csv) · [Intervals](../results/nb08/8f88409a69f0/results/paired_intervals.csv)

Notebook 08 checks completion markers and input hashes, reloads the selected checkpoints, reproduces validation scores, compares candidates, estimates uncertainty and exports the selected model. It does not learn new weights from test data.

| Validation method | Macro-F1 | Accuracy | AUROC | Paired ranking | Role |
|---|---:|---:|---:|---:|---|
| Image only | 0.5322 | 53.25% | 0.5455 | 54.78% | Diagnostic, ineligible |
| Compact + ranking | 0.6316 | 63.23% | 0.6855 | 69.79% | Candidate |
| Compact | 0.6340 | 63.44% | 0.6846 | 69.68% | Candidate |
| Large concat | 0.6397 | 64.13% | 0.6879 | 70.18% | Candidate |
| Cosine | 0.6438 | 64.46% | 0.7128 | 59.40% | Fixed reference and candidate |
| **Relation** | **0.6764** | **67.66%** | **0.7536** | **70.60%** | **Selected** |

Neural entries are means across seeds 42, 123 and 2024. Cosine is deterministic. Relation macro-F1 standard deviation across seeds was approximately 0.00013; this describes seed variation, not uncertainty about other datasets.

**Decision rule:** highest mean validation macro-F1 at prespecified cutoffs. Exact ties follow `cosine`, `compact`, `relation`, `compact_rank`, `concat04`. The selected architecture was `relation`. The export uses the predesignated seed 42, **not an ensemble**, not a seed chosen by looking at test scores, and not a refit on train plus validation.

### How much evidence supports the difference?

A paired bootstrap repeatedly resamples whole caption groups with replacement, using the same sampled groups for both methods. Keeping the two images together avoids treating the rows as independent. The full run used 2,000 resamples. The intervals describe variation from resampling these validation groups under this comparison, not guarantees about unseen websites or the official test.

| Validation comparison | Estimated difference | Paired 95% interval |
|---|---:|---:|
| Relation minus cosine, macro-F1 | +3.26 pp | [+2.42, +4.12] |
| Relation minus cosine, paired ranking | +11.20 pp | [+9.95, +12.45] |
| Relation minus compact, macro-F1 | +4.24 pp | [+3.03, +5.46] |
| Relation minus compact, paired ranking | +0.93 pp | [−0.80, +2.73] |

The interaction representation helped macro-F1 compared with a similarly sized model. The paired ranking advantage over compact is less certain. Do not attach these **validation** intervals to the official test scores.

### The actual model files

```text
results/nb08/8f88409a69f0/
├── nb08_complete.json        # run identity, parents and artifact hashes
├── configs/                  # environment, training settings, input hashes
├── results/                  # model_comparison, paired_intervals, robustness_summary, selection_report
└── bundle/
    ├── neural.pt             # trained PyTorch head, 265,763 bytes
    ├── newsclip_head.py      # architecture, loader and prediction functions
    ├── freeze.json           # selected model, thresholds, preprocessing and source runs
    └── protocol_checks.py    # verification utilities used by downstream notebooks
```

“Frozen” now has a second meaning: the trained classifier, preprocessing contract and thresholds have been fixed **before** final testing. The `neural.pt` file is small because it contains only the classifier, not CLIP. The four bundle files match the hashes recorded in the local completion marker.

## 10. Notebook 09 — the official test

[Open Notebook 09](../notebooks/09_Frozen_Test_and_External_Evaluation.ipynb) · [Official test CSV](../results/nb09/9fc3be149e69/results/official_test.csv)

The notebook has three modes. `check` verifies the handoff, `official` evaluates the reserved NewsCLIPpings features, and `external` evaluates VERITE starting with raw photos. The official run **already exists** under `results/nb09/9fc3be149e69/`. The table below uses `split=test, slice=all` and the exported seed-42 model.

| Test metric, 7,264 rows / 3,632 groups | Cosine | Relation | Relation minus cosine, pp |
|---|---:|---:|---:|
| Accuracy | 65.38% | **68.10%** | +2.73 |
| Macro-F1 | 0.6528 | **0.6810** | +2.82 |
| AUROC | 0.7197 | **0.7645** | +4.48 |
| Average precision | 0.7143 | **0.7735** | +5.92 |
| Paired ranking | 60.19% | **72.03%** | +11.84 |
| Mismatch precision | 63.92% | **68.48%** | +4.56 |
| Mismatch recall | **70.59%** | 67.07% | −3.52 |

Differences use unrounded CSV values. The important trade-off is **fewer false alarms but more missed mismatches**. Better macro-F1 does not mean better performance on every metric.

### What the errors mean for a web user

Counts reconstructed from the balanced test totals, recall and accuracy in the saved CSV:

| Actual class | Relation: no flag | Relation: flagged | Cosine: no flag | Cosine: flagged |
|---|---:|---:|---:|---:|
| Original, 3,632 | 2,511 TN | 1,121 FP | 2,185 TN | 1,447 FP |
| Replacement, 3,632 | 1,196 FN | 2,436 TP | 1,068 FN | 2,564 TP |

Relation correctly classified 4,947 examples, 198 more than cosine. It made 326 fewer false alarms but missed 128 additional replacements. A tool prioritizing high recall might value that trade-off differently. Changing the cutoff after inspecting test results would compromise this benchmark.

### Where the official results are strong and weak

| Test slice | Rows | Cosine macro-F1 | Relation macro-F1 | Relation paired ranking |
|---|---:|---:|---:|---:|
| Same publisher, complete groups | 3,324 | 0.6468 | 0.6814 | 71.57% |
| Excluding exact duplicates | 7,202 | 0.6523 | 0.6806 | 71.98% |
| Strategy 0 | 1,816 | 0.5008 | 0.5337 | 58.43% |
| Strategy 1 | 1,816 | 0.8345 | 0.8451 | 90.86% |
| Strategy 2 | 1,816 | 0.6475 | 0.6905 | 72.63% |
| Strategy 3 | 1,816 | 0.6214 | 0.6534 | 66.19% |

The hardest strategy remains near chance in row classification. The duplicate-excluded check removes 31 full test groups relative to train plus validation. This is different from the earlier count of 20 shared train–test **image fingerprints**. These subsets overlap; do not sum their row counts.

**Use this as the final in-dataset result.** The table is not a three-seed average. The validation comparison selected the architecture, and the official test measured the actual exported model. Keep the test results separate from any later external evaluation.

## 11. What remains for raw images and VERITE

### Package V: VERITE data is prepared, evaluation is pending

The [preparation script](../scripts/prepare_external_inputs.py) reads the [Zenodo release](https://zenodo.org/records/10474450), checks the archive hash, joins annotation paths to article URLs, caches available images and builds the Kaggle ZIP. The original release ZIP contains annotations and URLs; `verite_input.zip` is the converted package to upload.

I checked `verite_input.zip` against its CSV. All 683 references point to archive members. There are 457 distinct image paths because different captions can share an image. The release CSV contains 1,001 rows, one more than the frequently cited total of 1,000. Use the release actually processed as the coverage denominator.

| Exact release label | Binary target | Release | In ZIP | Missing | Coverage |
|---|---:|---:|---:|---:|---:|
| `true` | 0 | 338 | 226 | 112 | 66.9% |
| `miscaptioned` | 1 | 338 | 226 | 112 | 66.9% |
| `out-of-context` | 1 | 325 | 231 | 94 | 71.1% |
| **Total** | | **1,001** | **683** | **318** | **68.2%** |

`verite_examples.csv` contains `example_id,image_path,caption,label`. `verite_labels.json` preserves the exact strings above. `verite_coverage.json` reports counts. The working folder also retains `missing_images.csv`. The ZIP and the download cache were removed on 22 December because they duplicate `data/external/verite_input/`; zip that folder again if you need to upload it. No need to download this package again for the current study.

**Why macro-F1 matters:** 457 mismatch rows out of 683 means always predicting mismatch would achieve about 66.9% accuracy. That says little about detection quality. Report binary macro-F1, both class recalls and the original categories. For `true`, a correct decision is no flag. For either mismatch category, a missed case is a prediction of 0. Compare both the number of misses and the miss rate. Do not invent caption pairs for paired ranking.

**Limitations:** availability may be related to source, date or content. Missing images can bias results; a URL returning a readable picture does not by itself guarantee the original content. Call this the **available-image VERITE subset**. The current mapping combines both mismatch categories. A separate `true` vs `out-of-context` analysis, if reported, would be a different population of 457 rows, not the primary 683-row evaluation.

### Package R: result of the encoder check (December 21)

**How the photos were obtained.** The archive is one sequential tar file that starts with `origin/bbc/images/0038/`. The earlier script chose three targets first and issued many small range requests. Reading its code, the likely reason it failed is that those targets were too deep in the archive; the actual failure was not observed. `scripts/stream_visualnews_references.py` streams from byte 0 and keeps any image belonging to a distinct pristine training row. It found 6 after 586 entries (50 MB).

| Reference | Text cosine | Image cosine | Nearest stored train image is its own row |
|---|---:|---:|---|
| train:1046 | 0.9999996 | 0.9823 | yes |
| train:10642 | 0.9999995 | 0.9857 | yes |
| train:26974 | 0.9999992 | 0.9988 | yes |
| train:33900 | 0.9999987 | 0.9960 | yes |
| train:51844 | 0.9999991 | 0.9743 | yes |
| train:67138 | 0.9999988 | 0.9901 | yes |

**Diagnosis.** Text reproduces the stored vectors almost exactly, so `openai/clip-vit-base-patch32` is the correct checkpoint. Several things were tested and ruled out as the cause of the image gap:
- **Preprocessing:** a manual OpenAI-style pipeline (bicubic short-side resize to 224 and center crop) gives exactly the same vectors as the HF processor. Squash, bilinear, nearest and Lanczos variants are worse.
- **Numeric precision:** fp16 and bf16 do not change the result.
- **Wrong images:** each fresh image is closest to its own row among all 71,072 stored training images (next best ≤ 0.92).

The most likely remaining explanation is that the archive's JPEGs (often small 464×261 BBC files) differ from the versions NewsCLIPpings encoded. This was inferred by elimination and could not be confirmed. Measured effect on the classifier: relation logits for the six stored captions shift by 0.00–0.23, and one borderline row crosses the threshold (−0.017 → +0.073).

**Revised rule (a documented deviation, fixed before any VERITE score was computed):** text cosine ≥ 0.999. Image cosine ≥ 0.97, plus the nearest-neighbour identity check. It is implemented identically in `scripts/prepare_external_inputs.py`, NB09 and NB10 and recorded in `configs/encoder_check.json`. Raw-image scores are therefore *approximately* comparable to the stored-feature benchmark, not identical.

### Package R: why we need three original photos (original rationale)

The benchmark's stored embeddings are like reference measurements. Before measuring another dataset with a newly installed CLIP encoder, we need to know that it reproduces those measurements. An encoder can output exactly 512 numbers and still be incompatible because of different weights, tokenizer, crop, normalization or image version.

The reference check compares **fresh text to stored text, and fresh image to stored image**, never text to image. For each of at least three pristine training rows:

```text
cosine(new_text_vector,  stored_text_vector_for_this_row)  >= 0.999
cosine(new_image_vector, stored_image_vector_for_this_row) >= 0.999
```

That is at least six separate checks, not a minimum average, and **0.999 is not the classifier threshold**. The reference photos verify compatibility; they do not train the classifier. An unrelated image, a screenshot, or a VERITE photo cannot stand in for the original.

### Practical way forward without storing 91 GB

1. Ask the teammate or a collaborator with authorized VisualNews access to send three to five original training photos, preserving their paths. Share `data/external/candidates.csv` privately as a convenience. It lists 30 candidates, not the only usable ones.
2. If someone can stream the archive, match entries against **all** pristine rows of `data/newsclippings_prepared/features/train_manifest.csv`, not just the first 30. Normalize the leading `./` and archive root, retain original relative paths and stop after three distinct image IDs and distinct nonempty captions. Archive order does not matter. Streaming can still be slow because a sequential archive may require reading many earlier bytes. Random access depends on the host, compression and available index.
3. The existing script scans an **extracted directory**, not a remote `.tar`. It does not require the full tree. Place the available originals at paths such as `data/visualnews/guardian/images/0338/482.jpg` and `data/visualnews/bbc/images/0303/584.jpg`, with at least one more eligible original.
4. Run the following from the repository root in the project environment. The first command just refreshes the candidate list. The second requires PyTorch, Transformers with CLIP support, Pillow, NumPy and safetensors. Initial model download requires network access unless `--model` points to a compatible local folder.

```bash
python scripts/prepare_external_inputs.py candidates
python scripts/prepare_external_inputs.py clip --visualnews data/visualnews
```

The default Hugging Face candidate is `openai/clip-vit-base-patch32`. The script exports processor, tokenizer and safetensors, reloads locally and compares the vectors to stored rows. If successful, `data/external/clip_input.zip` contains `clip_local/`, `clip_references.csv` (`pair_id,image_path`) and images. Captions come from the training manifest. A failed text check suggests checking captions, tokenizer and checkpoint; a failed image check suggests checking original bytes, checkpoint and preprocessing. Do not lower the threshold to bypass a failure.

### VERITE results (NB09 external, run `e4cf0d29b357`, executed locally on CPU)

| VERITE, 683 available-image rows | Cosine | Relation (frozen primary) |
|---|---:|---:|
| Accuracy | 54.17% | 51.68% |
| Balanced accuracy | 60.61% | 59.20% |
| Macro-F1 | 0.5416 | 0.5166 |
| AUROC | 0.6665 | 0.6600 |
| Average precision (base rate 66.9%) | 0.7934 | 0.7933 |
| Mismatch precision | 80.51% | 80.09% |
| Mismatch recall | 41.58% | 36.98% |

| Category, fraction correctly decided | n | Cosine | Relation |
|---|---:|---:|---:|
| `true` (correct = not flagged) | 226 | 79.65% | 81.42% |
| `miscaptioned` (correct = flagged) | 226 | 28.32% | 24.78% |
| `out-of-context` (correct = flagged) | 231 | 54.55% | 48.92% |

**Interpretation.**
- Both methods keep some ranking ability outside NewsCLIPpings (AUROC ≈ 0.66), but neither transfers well at the frozen cutoffs.
- The relation head's advantage on NewsCLIPpings (+2.8 pp test macro-F1) **does not transfer**: on VERITE it is 2.5 pp below cosine.
- It rarely flags miscaptioned pairs. These keep the image's real subject but alter the claim (who, where, when), and that is exactly what pooled CLIP similarity cannot see.
- Out-of-context pairs (a different image) are caught about half the time, which is closer to the training task.
- The thresholds were **not** retuned on VERITE.
- Limitations: 68.2% image coverage and the approximate image-encoder verification described above.

### When the reference package passes (procedure used)

Create a separate private Kaggle version of Notebook 09. Attach the **full** Notebook 08 output, original development dataset, extracted CLIP package and extracted VERITE package. Set `TASK = 'external'`. The official test input is unnecessary. Keep both models and cutoffs frozen. Save the new run in its own `results/nb09/<new_run_id>/` directory.

| File to review | Question |
|---|---|
| `configs/encoder_check.json` | Did both modalities reproduce the reference features? |
| `results/verite_metrics.csv` | Which model has higher macro-F1 on these same 683 rows? How do precision and recall change? |
| `results/verite_by_label.csv` | Which mismatch category accounts for the missed examples? How often are truthful pairs flagged? |

**If reference images remain unavailable at submission:** report “External dataset prepared; evaluation pending encoder verification.” Leave external performance blank. The official test is still valid because it used the same precomputed feature pipeline as training. The unanswered question is transfer to raw images and other datasets.

## 11b. Notebook 11 — Adapter-Base, the improved classifier head

[Open Notebook 11](../notebooks/11_Improved_Adapter_Model.ipynb) · [Validation slices](../results/nb11/fa2a28937943/figures/validation_slices.png) · [Frozen spec](../results/nb11/fa2a28937943/bundle/freeze.json)

### What limited the Relation model
| Suspect | Evidence (validation) | Verdict |
|---|---|---|
| Data preparation | Fresh text vectors match stored ones, photos match their own rows, classes balanced | Not the problem |
| Amount of data | One-seed macro-F1 with 25 / 50 / 100% of training data: 0.661 / 0.672 / 0.674 | Not the main limit |
| Parameter count alone | Much larger MLP on the same relation inputs: 0.677 (one seed) | Doesn't help |
| **Head design** | Learned projection before comparing text and image: 0.711 vs 0.674 | **Main fixable limit** |

**Architecture.** Text and image each go through dropout 0.5 and their own `Linear(512→256)`, then L2 normalisation. The head receives the product, absolute difference, new cosine and original CLIP cosine (514 values) → BatchNorm → 128 → ReLU → dropout 0.5 → 1. BCE loss, AdamW, learning rate 0.001, weight decay 0.05, 12 epochs, small image noise.

### Validation ablation (3-seed means, cutoff 0)
| Arm | Macro-F1 | AUROC | Paired ranking | Altered-caption AUROC |
|---|---:|---:|---:|---:|
| A0: Relation head, retrained | 0.6744 | 0.7524 | 70.96% | 0.634 |
| A1: adapter | 0.7108 | 0.7901 | 76.99% | 0.612 |
| **A2: adapter + image noise (chosen as Adapter-Base)** | **0.7111** | **0.7904** | **77.06%** | 0.614 |
| A3: A2 + altered-caption negatives | 0.6988 | 0.7794 | 75.66% | 0.691 |

- A2 minus A0: +3.67 pp macro-F1, 95% interval [+2.89, +4.49]. A1 and A2 are effectively tied, so the noise made no measurable difference.
- **A3 was rejected as a shortcut.** A text-only control reached the same altered-caption AUROC (0.692) without seeing the photo: it detected unnatural edits. A3 also cost 1.2 pp on the main task.
- Image-only control: 0.532 macro-F1, near chance.
- Withheld strategies (macro-F1, Relation head → Adapter-Base): strategy 0 0.487 → 0.543, strategy 1 0.823 → **0.789 (worse)**, strategy 2 0.663 → 0.675, strategy 3 0.603 → 0.612. Mean 0.644 → 0.655.

### Official test (second use of this split)
| 7,264 rows | Cosine | Relation | Adapter-Base |
|---|---:|---:|---:|
| Accuracy | 65.38% | 68.10% | **72.05%** |
| Macro-F1 | 0.6528 | 0.6810 | **0.7201** |
| AUROC | 0.7197 | 0.7645 | **0.8012** |
| Average precision | 0.7143 | 0.7735 | **0.8155** |
| Paired ranking | 60.19% | 72.03% | **78.94%** |
| Same-publisher macro-F1 | 0.6468 | 0.6814 | **0.7081** |
| Duplicate-excluded macro-F1 | 0.6523 | 0.6806 | **0.7208** |
| Strategy 0 / 1 / 2 / 3 macro-F1 | 0.501 / 0.835 / 0.648 / 0.621 | 0.534 / **0.845** / 0.691 / 0.653 | **0.637** / 0.830 / **0.729** / **0.685** |

Adapter-Base minus Relation: +3.92 pp macro-F1 [+3.02, +5.02]. Adapter-Base was chosen on validation only, but Relation's test result was already known, so disclose this as a second use.

### VERITE (683 available-image rows, second use)
| Task | Metric | Cosine | Relation | Adapter-Base |
|---|---|---:|---:|---:|
| All | Accuracy / macro-F1 / AUROC | 54.2% / 0.542 / 0.666 | 51.7% / 0.517 / 0.660 | 52.6% / 0.525 / 0.661 |
| True vs out-of-context (457) | Accuracy / macro-F1 / AUROC | 67.0% / 0.665 / 0.750 | 65.0% / 0.641 / 0.733 | 67.2% / 0.665 / 0.749 |
| True vs miscaptioned (452) | Accuracy / macro-F1 / AUROC | 54.0% / 0.507 / 0.581 | 53.1% / 0.490 / 0.586 | 52.4% / 0.479 / 0.571 |

Every Adapter-Base difference on VERITE has an interval that includes zero. **The improvement is established on NewsCLIPpings, not across datasets.** The low overall accuracy partly reflects mixing two tasks, with two thirds of rows being mismatches. Out-of-context pairs are the trained task. Miscaptioned pairs keep the right photo and change the claim, which the training data doesn't contain; finding those probably needs external evidence.

## 11c. Notebooks 12 and 13 — Adapter-Large, with a larger CLIP

[Notebook 12, Kaggle feature extraction](../notebooks/12_Large_CLIP_Features.ipynb) · [Notebook 13](../notebooks/13_Large_CLIP_Model.ipynb) · [Withheld-source figure](../results/nb13/eaf6dbe3a5e0/figures/withheld.png) · [Frozen spec](../results/nb13/eaf6dbe3a5e0/bundle/freeze.json)

**Question:** with the same head and settings as Adapter-Base, do CLIP ViT-L/14 features improve accuracy and generalization? All 71,966 photos and 42,680 captions were re-encoded on Kaggle; none were missing.

### Decision on validation (3-seed means)
The rule was fixed before any ViT-L/14 result existed. All four checks passed.

| Check | Adapter-Base | Adapter-Large |
|---|---:|---:|
| Macro-F1 | 0.711 | **0.838** (+12.7 pp, 95% interval [+11.8, +13.6]) |
| Mean macro-F1, strategy withheld from training | 0.655 | **0.804** |
| Mean macro-F1, publisher withheld from training | 0.674 | **0.810** |
| Photo-only control (limit 0.56) | 0.532 | 0.530 |

- **The larger CLIP causes the gain, not the photo files:** ViT-B/32 re-encoded from the same files gives 0.713, no measurable difference from Adapter-Base.
- **The trained head still matters:** untrained ViT-L/14 similarity reaches 0.799; the head adds 3.9 pp [+3.2, +4.6]. This comparison was added after seeing the untrained result and was not part of the rule.

### Official test (third use of this split)
| 7,264 rows | Cosine B/32 | Adapter-Base | Cosine L/14 | Adapter-Large |
|---|---:|---:|---:|---:|
| Accuracy | 65.38% | 72.05% | 80.49% | **84.07%** |
| Macro-F1 | 0.6528 | 0.7201 | 0.8048 | **0.8407** |
| AUROC | 0.7197 | 0.8012 | 0.8881 | **0.9217** |
| Average precision | 0.7143 | 0.8155 | 0.8918 | **0.9290** |
| Paired ranking | 60.19% | 78.94% | 89.90% | **92.70%** |
| Same-publisher macro-F1 | 0.6468 | 0.7081 | 0.8000 | **0.8300** |
| Duplicate-excluded macro-F1 | 0.6523 | 0.7208 | 0.8046 | **0.8407** |
| Strategy 0 / 1 / 2 / 3 macro-F1 | 0.501 / 0.835 / 0.648 / 0.621 | 0.637 / 0.830 / 0.729 / 0.685 | 0.777 / 0.913 / 0.841 / 0.679 | **0.805 / 0.925 / 0.879 / 0.754** |

Adapter-Large minus Adapter-Base: +12.1 pp macro-F1 [+11.0, +13.0]. Adapter-Large minus cosine L/14: +3.6 pp [+2.8, +4.4].

### VERITE (683 available-image rows, third use)
| Task | Metric | Cosine B/32 | Adapter-Base | Cosine L/14 | Adapter-Large |
|---|---|---:|---:|---:|---:|
| All | Macro-F1 / AUROC | 0.542 / 0.666 | 0.525 / 0.661 | 0.511 / 0.716 | **0.581 / 0.719** |
| True vs out-of-context (457) | Macro-F1 / AUROC | 0.665 / 0.750 | 0.665 / 0.749 | 0.688 / 0.844 | **0.770 / 0.865** |
| True vs miscaptioned (452) | Macro-F1 / AUROC | 0.507 / 0.581 | 0.479 / 0.571 | 0.451 / 0.584 | 0.479 / 0.570 |

- **Out-of-context photos:** Adapter-Large beats Adapter-Base by 10.4 pp macro-F1 [+6.0, +14.5]. This is the first measurable cross-dataset gain in the project.
- **Miscaptioned photos: no improvement** (0.0 pp [−4.0, +4.4]). Adapter-Large finds 19% of them. The photo is right and only a claim is false, which needs external evidence.

### Fresh news photos (scored once; an indication only)
30 photos from CBC, ABC Australia and The Conversation, each with its own caption and a caption swapped with a similar photo (60 pairs). None of these outlets is in the training data.

| | Cosine B/32 | Adapter-Base | Cosine L/14 | Adapter-Large |
|---|---:|---:|---:|---:|
| Accuracy | 81.7% | 81.7% | 83.3% | **88.3%** |
| 95% interval | 71.7–90.0 | 73.3–90.0 | 73.3–91.7 | 80.0–95.0 |
| AUROC | 0.893 | 0.910 | 0.941 | **0.952** |

The intervals overlap, so this small set **does not prove** Adapter-Large is better than Adapter-Base. Adapter-Large flagged 29 of 30 swapped captions and wrongly flagged 6 of 30 real ones, mostly named politicians and athletes. Claude selected the photos and pairs before any scoring. The photos are copyrighted: keep them private.

### Limits to state in the report
- Test and VERITE were each used a third time. The Adapter-Large decision used validation only, but earlier test results were already known.
- Part of the gain may flatter ViT-L/14. ViT-B/32 rates strategy 0 fakes at least as similar as the real pairs, which suggests they were selected with ViT-B/32 similarity and are unusually hard for it. The other strategies improve too.
- ViT-L/14 was trained by OpenAI on web data that may include some of these photos. We cannot check this.

### Cost on this laptop (CPU)
| | Adapter-Base | Adapter-Large |
|---|---:|---:|
| CLIP download | 0.6 GB | 1.7 GB |
| Peak memory | 1.1 GB | 2.1 GB |
| Time per photo–caption pair | 0.15 s | 1.1 s |

## 11d. Right photo, false claim: why Adapter-Large fails and what would fix it

**The result.** On VERITE's "true vs miscaptioned" pairs, Adapter-Large gets 54.2% accuracy and 0.479 macro-F1, where guessing gives 50% accuracy. It finds only 19% of the false claims. Adapter-Large is final; this section explains the limit and the future work.

**The reason.** In these pairs the true and the false caption describe the **same photo**:

| | Caption |
|---|---|
| True | "An image of an anti-government protest in Brazil on March 13, 2016." |
| False | "An image of an anti-government protest in Brazil on November 13, 2022." |

Adapter-Large measures how well a photo fits a caption, and this photo fits both. In at least 94 of the 226 false claims, the year differs from the one in the true caption. The photo often cannot show which is right, so the answer must come from outside: when and where was it first published?

The training data has no such cases either, because NewsCLIPpings fakes always use a different photo. Published work shows the same limit: AITR, trained on NewsCLIPpings, gets 81.0% on true vs out-of-context but 51.8% on true vs miscaptioned ([AITR paper, table 5](https://arxiv.org/abs/2407.13488)). AITR even uses retrieved evidence, but only by comparing similarities. **Evidence must be read and reasoned about, not just compared.**

### Published solutions
Accuracy on VERITE true vs miscaptioned. The papers use up to 338 examples per class and we have 226, so the numbers are only roughly comparable. We have not run any of these systems.

| Approach | Accuracy | Would it work here? |
|---|---:|---|
| Adapter-Large (ours) | 54.2% | — |
| Train on captions with swapped names, dates or places (NESt data) | up to 61.2% [1] | Unlikely to be enough. Our similar trial (arm A3, §11b) learned to spot the edits without looking at the photo. |
| Train on false captions written by a vision-language model (LAMAR) | 66.0% [1] | Partly. Best trained model here without outside evidence. The data is available on request only; generating it took 18.3 hours on an RTX 4090. |
| Ask an open vision-language model (LLaVA 1.6, 7B) | 66.9% [1] | Partly. Drops to 62.0% on newer cases, and is heavy for a web server. |
| Ask GPT-4o with step-by-step reasoning | 76.5% [2] | Doubtful. It has probably seen many of these fact-checks. On claims published after its training data, a different and harder test, it gets 31.4%. |
| Vision-language model + web search + reverse image search (DEFAME) | **83.3%** [2] | Yes, as a separate system. About 4 minutes and $0.13 per claim, with paid services. |

[1] [LAMAR paper](https://arxiv.org/abs/2504.06010), tables 1, 2 and 5. [2] [DEFAME paper](https://arxiv.org/abs/2412.10510), tables 3 and 5.

### Proposed future design
1. **Adapter-Large first:** it is fast and flags photos that don't fit the caption.
2. **Evidence search second**, for pairs Adapter-Large does not flag: a reverse image search finds earlier uses of the photo, and a language model compares their date, place and people with the caption.
3. **A new labelled test set.** VERITE has been used three times and this design was motivated by its results, so it can't give a fair score. Fact-checking sites must be excluded from the search, or the system may simply find the answer.

## 12. Notebook 10 — web application handoff

> **Use Adapter-Large if the server has at least 3 GB of free memory and about 1 second per photo is acceptable; otherwise use Adapter-Base.** The web developer needs only the hand-off package below. The stored-embedding example and Notebook 10 further down document the first model (Relation) and are kept for reference.

[Open Notebook 10](../notebooks/10_Verified_Image_Caption_Inference.ipynb) · [Actual loader and architecture](../results/nb08/8f88409a69f0/bundle/newsclip_head.py)

### Wording for the app
Adapter-Large cannot confirm that names, dates or places are true (§11d). Under every "no mismatch" result, show:

> This tool only checks whether the photo fits the caption. It does not verify names, dates or places.

A link to a reverse image search is a cheap extra that lets users check the origin themselves.

### What to give the web developer

```bash
python scripts/build_handoff.py                 # Adapter-Large -> handoff/image-caption-checker.zip (about 1.7 GB)
python scripts/build_handoff.py --model base    # Adapter-Base  -> handoff/image-caption-checker-light.zip (about 0.6 GB)
```

The ZIP is self-contained: instructions, `predict.py`, `model/`, `clip/`, `requirements.txt` and a check that confirms the installation. Send it privately (for example by Google Drive). It is not stored in Git because the CLIP file is too large for GitHub. The instructions are also in [WEB_APP_HANDOFF.md](WEB_APP_HANDOFF.md).

### Runnable CPU check on the existing local data

From the repository root in the environment with PyTorch and NumPy, run this in a Python cell or interpreter. Use the team's trusted bundle. This is a forward pass only: no learning or test-set selection.

```python
from pathlib import Path
import sys
import numpy as np

bundle = Path('results/nb08/8f88409a69f0/bundle')
sys.path.insert(0, str(bundle.resolve()))
import newsclip_head as head

spec, models = head.load_bundle(bundle, device='cpu')
name = spec['primary']
cutoff = spec['thresholds'][name]
features = Path('data/newsclippings_prepared/features')
t = np.load(features / 'val_text.npy')[:6]
v = np.load(features / 'val_image.npy')[:6]
scores = head.score(models[name], t, v)
print(name, cutoff)
print(scores.round(4))
print((scores >= cutoff).astype(int))
```

The stored model was loaded locally on CPU and produced these values (allow for tiny numerical differences):

```text
relation 0.0
[-0.2730  1.4154  0.0525  3.7409 -0.5155  4.2436]
[0 1 1 1 0 1]
```

The corresponding manifest labels are `[0,1,0,1,0,1]`. The third row is an original image incorrectly flagged by a small positive logit. Its group's replacement receives a much higher score, so the ranking is still correct. This is a concrete demonstration of the difference between ranking and classification. These six examples are a wiring check, not a performance estimate.

### Backend contract (stored vectors only)

For photos and captions, use the package above. This section describes the lower-level interface of the Relation model.

1. **At startup:** load the trusted bundle once with `head.load_bundle`. Read `primary` and `thresholds` from `freeze.json`. The loader sets evaluation mode so dropout is disabled. Keep models in memory between requests.
2. **Embedding input:** supply two finite L2-normalized `float32` NumPy arrays with exactly the same shape `[N,512]`, text first and image second. For one request use `[1,512]`, not `[512]`. Each row must represent the same example in both arrays. The loader checks norms and shape but cannot detect swapped examples.
3. **Prediction:** `z = float(head.score(models[name], t, v)[0])` for one row. Flag if `z >= spec['thresholds'][name]`. Return the model name, score and flag. Use the loader's feature construction; do not build the proposed 2,049-vector manually.
4. **Display:** a score is evidence under this model, not a calibrated probability of misinformation. `sigmoid(z)` does not establish factual confidence. Show “Possible mismatch — check the original source” or “No mismatch flagged — context still needs verification.”

Example response for the second validation row, shown as a suggested web API contract:

```json
{
  "model": "relation",
  "run_id": "8f88409a69f0",
  "input_mode": "stored_embedding",
  "mismatch_logit": 1.4154,
  "threshold": 0.0,
  "flagged": true
}
```

### Raw uploads: available now (`scripts/predict.py`)

```bash
python scripts/predict.py data/external/queries/images/photo_3.jpg "Selleck can currently be seen in police drama Blue Bloods" --json
```

```python
from predict import MismatchDetector          # scripts/ on sys.path
detector = MismatchDetector()                 # load once at startup (CLIP + head, CPU)
detector.predict('photo.jpg', 'caption')      # -> model, run_id, mismatch_logit, threshold, flagged, clip_cosine, answer, message
```

NB10 demo (run `6d4f097ab510`): 6 recovered photos, each with its own caption and with another photo's caption. Results:
- All 6 swapped captions were flagged.
- 4 of 6 own captions were not flagged. The two false alarms had logits +0.07 and +0.47.
- For every photo, the swapped caption scored higher than the own caption.

Adapter-Base on the same 12 queries (`results/nb11/fa2a28937943/results/demo_queries.csv`): 5 of 6 swapped captions flagged and 5 of 6 own captions not flagged. Two photos (0 and 3) rank the pair the wrong way by a small margin.

**These six photos are training examples.** They show that the pipeline runs; they are not evidence of accuracy.

`predict.py` reproduces the NB10 logits when given `--bundle results/nb08/8f88409a69f0/bundle`. The encoder carries the approximate-verification caveat in §11.

### Adding verified uploads later

After the reference check, load the **same** offline CLIP model and processor as Notebook 10. Apply EXIF orientation, convert to RGB, use the processor's image transforms and tokenization, and truncate text at the model's context length. Run CLIP in evaluation/inference mode. Take the projected `text_embeds` and `image_embeds`, convert to float32, L2-normalize each row and call the head. Do not substitute the CLIP batch similarity matrix or hidden token states for embeddings. Test a known input against Notebook 10 before enabling uploads.

| Notebook 10 mode | Kaggle inputs | Output |
|---|---|---|
| Embedding demonstration | Full 08 + development data, **no `queries.csv`** | `results/embedding_demo.csv` on six validation examples. Available immediately. |
| Verified raw predictions | Full 08 + development + reference package + query photos and `queries.csv` | `configs/encoder_check.json`, `results/query_predictions.csv` after verification. |

The query CSV needs `example_id,image_path,caption`; use unique IDs and paths relative to the CSV. No ground-truth label is needed. The project has Notebook 10 source but no saved Notebook 10 run in `results/` at this review. The direct CPU check above is separate from a saved Kaggle execution.

**Deadline-safe demo:** let a user select a prepared validation example and see its stored caption, score, flag and known label. Explain that its image is represented by an existing vector. If the original photo is unavailable, do not illustrate it with an unrelated image. A live upload demo and VERITE both depend on encoder verification; neither requires retraining the classifier.

## 13. Deadline checklist

| Priority | Owner | Action | Completion criterion |
|---|---|---|---|
| 1 — now | Modeling | Build and send the hand-off package (§12). Preserve the full 08, 09, 11 and 13 runs. | The web developer runs `python check_install.py` and sees `ALL CHECKS PASSED`. |
| 2 — now | Web developer | Integrate the CPU embedding example and score display. | Same six decisions as section 12. No unverified upload claims. |
| 3 — now | Both | Draft methods, results and limitations; prepare slides using the official table. | Validation and test results are clearly distinguished; negative ranking result included. |
| 4 — **done** | Modeling | Recovered six training originals by streaming the archive. | CLIP package passes the revised rule (§11). |
| 5 — **done** | Modeling | Ran 09 external and 10 with queries (locally). | `results/nb09/e4cf0d29b357`, `results/nb10/6d4f097ab510`. |
| 6 — now | Web developer | Follow `README.md` in the package. Show the wording from §12. | The app shows the same answers as the package's `example_pairs.csv`. |

If time runs out, finish priorities 1–3 first. A working classifier, reproducible benchmark, honest embedding demonstration and documented raw-input limitation form a coherent submission. Do not delay the report while waiting for the archive.

### Suggested report structure

1. **Introduction:** show why a genuine photograph can mislead. State the two research questions and restrict the scope to image–caption consistency.
2. **Related work:** explain CLIP, NewsCLIPpings, similarity-based verification and VERITE. Distinguish systems that retrieve external evidence (DEFAME) from this two-input system.
3. **Data:** include the split table, one paired example, metadata provenance, class balance, exclusions and duplicate audit. Credit the data preparation and evaluation handoff.
4. **Methods:** diagram the encoders and both heads (Relation, 65,729 parameters; Adapter-Base, 329,733) and the change to CLIP ViT-L/14 in Adapter-Large (same adapter design, 460,805). Specify feature order, BCE, ranking ablation and frozen decision rules. Describe the actual implementation, not the initial proposal.
5. **Experimental design:** summarize seeds, checkpoint selection, controls, group bootstrap, standard slices and held-out folds. State that each model was selected on validation only, that Adapter-Large had a decision rule fixed in advance, and that test and VERITE were each used three times.
6. **Results:** separate validation model comparison from official test results. Include precision–recall trade-offs, the confusion table, the strategy gap and uncertainty on validation comparisons. Show Adapter-Large beside cosine L/14, so the reader can separate the encoder's gain from the head's, and split VERITE by type (§11c).
7. **Application:** show the backend input/output contract, a reproducible example and the verified scope of the demo.
8. **Limitations and next steps:** synthetic replacement patterns, pooled representations, metadata provenance, near-duplicates, partial VERITE coverage, repeated use of the test sets, and the failure on false claims about the right photo with its possible solutions (§11d).

### Suggested eight-slide presentation

Use the model names, not version numbers: first model → improved classifier → larger encoder.

| Slide | Main point | Visual |
|---|---|---|
| 1 | Real photographs can be used in misleading contexts. | One illustrative caption, two possible contexts. |
| 2 | Balanced groups let us measure classification and ranking separately. | One group and split counts from section 2. |
| 3 | CLIP turns the photo and caption into comparable vectors; a small network judges the match. | Pipeline from section 1, with 768 numbers for Adapter-Large. |
| 4 | Two improvements: a better classifier head, then a larger CLIP. | Relation → Adapter-Base → Adapter-Large, official accuracy: 68.1% → 72.1% → 84.1%. |
| 5 | The larger CLIP brings most of the gain; the trained head still adds 3.6 points. | Official macro-F1: Adapter-Base 0.720, cosine L/14 0.805, Adapter-Large 0.841. |
| 6 | Adapter-Large handles news sources it never trained on. | `results/nb13/eaf6dbe3a5e0/figures/withheld.png`; publishers withheld: 0.674 → 0.810 (validation). |
| 7 | On real-world VERITE, Adapter-Large finds wrong-context photos but not false claims. | Macro-F1 Adapter-Base → Adapter-Large: out-of-context 0.665 → 0.770; miscaptioned 0.479 → 0.479. The Brazil example from section 11d. |
| 8 | Demo, limits and next step: evidence search. | Live prediction, then the two-stage design from section 11d. |

### Report-ready summary

> We evaluated lightweight image–caption mismatch classifiers using frozen CLIP ViT-B/32 representations on NewsCLIPpings Merged/Balanced. A first model (Relation) combining coordinate-wise products, absolute differences and cosine similarity reached 0.6810 macro-F1 on 7,264 official test pairs, compared with 0.6528 for a train-fitted cosine baseline. Validation experiments then indicated that head design, rather than data volume or parameter count alone, limited Relation. A second model (Adapter-Base) that learns a projection of each modality before comparing them reached 0.7201 macro-F1 and 78.94% paired ranking accuracy. It was selected on validation data only, but this was the second use of the test split. Neither a pairwise margin loss nor altered-caption negatives helped; a text-only control showed that the latter taught an editing artefact. On 683 available VERITE examples, Adapter-Base did not measurably improve on Relation or cosine. Replacing the encoder with CLIP ViT-L/14 while keeping the same head (Adapter-Large) raised official macro-F1 to 0.8407, against 0.8048 for ViT-L/14 similarity alone; this was the third use of the test split. Adapter-Large also improved out-of-context detection on VERITE (0.770 versus 0.665 macro-F1) but not detection of miscaptioned photos (0.479 for both), where the photo fits the caption and only a date, name or place is false. The results support better mismatch detection within and across datasets for out-of-context photos; they do not establish factual verification, which would need external evidence.

### Questions to expect in the defense

**Why is the publisher rule more accurate than the model?** It exploits a benchmark construction pattern using metadata the web app cannot assume. Its purpose is to reveal a shortcut, not to compete as a content classifier.

**Why use a neural network when cosine already works?** Cosine reduces the whole comparison to one number. The trained head keeps the individual values and learns which ones matter. With the same ViT-L/14 features on the official test, it raises macro-F1 from 0.805 to 0.841 (+3.6 pp, 95% interval [+2.8, +4.4]).

**Why is 92.70% not the application's accuracy?** It measures which image receives the larger mismatch score when given a matched and mismatched version of the same caption. The application judges one pair at a time, which corresponds to Adapter-Large's 84.07% official accuracy.

**Why can the classifier run without CLIP?** It can run only if someone already calculated the vectors. CLIP is required to transform a new photo and caption into those inputs.

**Why does it fail on false claims about the right photo?** The photo fits both the true and the false caption; only a date, name or place differs. Nothing in the photo settles it, so Adapter-Large scores 54.2%, close to guessing. Published models of the same kind have the same limit (§11d).

**Why not just use GPT?** GPT-4o reaches 76.5% on VERITE's false claims, but it has probably seen many of those fact-checks during training. On claims published later, a different and harder test, it gets 31.4%. Adding web search raises that to 69.7%, at about 4 minutes and $0.13 per claim ([DEFAME](https://arxiv.org/abs/2412.10510)). Adapter-Large takes about 1 second on a laptop, costs nothing per photo and suits a first check.

**Did you tune on the test set?** No. Each version was chosen on validation. The test set and VERITE were scored three times, once per version, and we say so.

**What is the contribution?** A reproducible comparison of lightweight fusion methods, a matched ranking-loss experiment, a controlled test of a larger encoder, and robustness analysis with a frozen benchmark. Products, absolute differences, BCE and margin losses are established techniques. Avoid claiming a new mathematical operation or state-of-the-art performance.

## 14. Reproduction map and references

For exact Kaggle attachments, see the [Kaggle runbook](kaggle_modeling_runbook.md). A completed upstream stage means the full saved version, not only a `.pt` file or a CSV. Notebook 05 supplies shared code. Markers bind later runs to the expected inputs and parent versions. Do not mix full runs with smoke tests.

| Notebook | Local run ID | Main dependency |
|---|---|---|
| 04 | `20261215T121001142825Z` | Development data; exploratory baseline. |
| 05 | `52a0b0981ddb` | Development data. |
| 06 | `080cbc0bff57` | Development data + 05. |
| 07 | `d5e4de7df6f2` | Development data + 05 + 06. |
| 08 | `8f88409a69f0` | Development data + 05 + 06 + 07. |
| 09 official | `9fc3be149e69` | Full 08 + development + official test package. |
| 09 external | `e4cf0d29b357` | Full 08 + development + CLIP references (revised rule) + VERITE. Run locally with `scripts/run_notebook_local.py`. |
| 10 | `6d4f097ab510` | Full 08 + development + CLIP references + 12 demo queries (6 recovered photos × own/swapped caption). |
| 11 (Adapter-Base) | `fa2a28937943` | Development + verified CLIP text encoder + `src/train_adapter.py`, `src/compare_base.py`, `src/evaluate_base.py`; test and VERITE for the final evaluation. Runs locally. |
| 12 | Kaggle, 22 December 2026 | VisualNews photo archive; output in `data/external/large_clip/`. |
| 13 (Adapter-Large) | `eaf6dbe3a5e0` | Development + Notebook 12 features + `src/train_adapter.py`, `src/compare_large.py`, `src/evaluate_large.py`; test and VERITE for the final evaluation. Runs locally. |

The saved 08 environment records a Tesla T4, Python 3.13.16, PyTorch 2.11.0+cu130, NumPy 2.1.3, pandas 2.3.3 and scikit-learn 1.6.1. The CPU example does not require CUDA. For provenance retain each run's `configs/`, figures, results and completion marker. Keep private datasets, checkpoints and row-level outputs out of public Git history.

**Primary sources**

- [Team modeling handoff](MODELING_HANDOFF.md) — initial goals and proposed comparisons.
- [NewsCLIPpings: Automatic Generation of Out-of-Context Multimodal Media](https://aclanthology.org/2021.emnlp-main.545/) — benchmark construction.
- [Learning Transferable Visual Models From Natural Language Supervision](https://proceedings.mlr.press/v139/radford21a.html) — CLIP.
- [VisualNews](https://github.com/FuxiaoLiu/VisualNews) — underlying news data.
- [VERITE paper](https://link.springer.com/article/10.1007/s13735-023-00312-6) and [release](https://zenodo.org/records/10474450) — external benchmark and annotations.
- [Similarity over Factuality](https://arxiv.org/abs/2407.13488) (MUSE and AITR) — related work and the published failure on miscaptioned photos; its evidence-assisted settings are not directly comparable to our two-input protocol.
- [Latent Reconstruction from Generated Data (LAMAR)](https://arxiv.org/abs/2504.06010) — training on generated false captions.
- [DEFAME](https://arxiv.org/abs/2412.10510) — fact-checking with web and reverse image search.
- [Frozen specification](../results/nb08/8f88409a69f0/bundle/freeze.json), [robustness table](../results/nb08/8f88409a69f0/results/robustness_summary.csv) and [official measurements](../results/nb09/9fc3be149e69/results/official_test.csv) — sources for Relation. For Adapter-Large: [frozen specification](../results/nb13/eaf6dbe3a5e0/bundle/freeze.json) and [official measurements](../results/nb13/eaf6dbe3a5e0/results/official_test.csv).
