# Notebook 03: Data handoff and evaluation

## Installation
Extract this update **into the existing repository root** (the folder containing `requirements.txt` and `notebooks/`). Do not replace Notebooks 01 or 02. Use the existing Python environment; no extra dependencies. Run Notebook 03 after 01 and 02. Run unit tests from the root with `python -m unittest discover -s tests -v`.

## Model integration
From the repository root:

```python
from pathlib import Path
from src.research_data import load_split, paired_batches, prediction_frame, evaluate_predictions

root = Path('data/newsclippings_prepared')
train = load_split(root, 'train')
val = load_split(root, 'val')
for idx in paired_batches(train, groups_per_batch=64, seed=42, epoch=0):
    t, v, y = train.text[idx], train.image[idx], train.labels[idx]
    # t, v: [groups, 2, 512]; y: [groups, 2]
    # Use only t and v as predictive inputs. Column 0 is pristine, 1 falsified.
```

### Proposed objective (PyTorch integration sketch; not executed by Notebook 03)
Use a model that returns **one raw logit per independent row**. It must not receive the group position, label, IDs or metadata. Do not apply sigmoid before BCEWithLogitsLoss. For a fair BCE comparison, use the same architecture and batch schedule, changing only the ranking weight.

```python
import torch
import torch.nn.functional as F

# In the training loop, after optimizer.zero_grad():
# model and device are supplied by the modeling teammate.
t = torch.from_numpy(train.text[idx].copy()).to(device)
v = torch.from_numpy(train.image[idx].copy()).to(device)
y = torch.from_numpy(train.labels[idx].copy()).float().to(device)
z = model(t.reshape(-1, 512), v.reshape(-1, 512)).reshape(-1, 2)
bce = F.binary_cross_entropy_with_logits(z, y)
margin = 1.0          # candidate logit margin; validate before freezing
ranking_weight = 0.1  # candidate; 0.0 gives the BCE-only control
rank = F.relu(margin - (z[:, 1] - z[:, 0])).mean()
loss = bce + ranking_weight * rank
loss.backward()
optimizer.step()
```

The ranking term and its application are a hypothesis, not an established novel algorithm or a demonstrated improvement. Compare on validation first, with several seeds and identical data, optimization budget and model selection rules. Suggested primary comparison: concat MLP + BCE versus identical concat MLP + BCE/ranking. Consider gated fusion second. Report negative results too.

### Evaluation
Higher continuous scores must indicate falsified pairs. For logits the default cutoff is 0; for probabilities 0.5. If a threshold is tuned, tune on validation only and record it. Attach predictions to `pair_id` in the correct order; `evaluate_predictions` joins by ID. For custom inference order, collect actual pair IDs alongside scores rather than calling `prediction_frame` on shuffled scores.

```python
# val_logits must be one finite logit per row in manifest order.
import pandas as pd
membership = pd.read_csv('data/newsclippings_handoff/val_slice_membership.csv')
membership = membership.set_index('pair_id').loc[val.manifest.pair_id]
val_masks = {name: membership[name].to_numpy(dtype=bool) for name in membership.columns}
metrics = evaluate_predictions(val, prediction_frame(val, val_logits), 0.0, val_masks)
```

No final test scoring during experimentation. After model and threshold selection are frozen, load test, use its saved slice memberships and explicitly set `final_test=True`. The test guard is an intentional workflow safeguard, not security. Preserve full benchmark results; exact-duplicate-excluded results are supplementary. Train/validation are the reference for test duplicate screening. Do not select models using test outcomes. Compare paired ranking as well as accuracy, macro-F1, ROC-AUC and average precision. Use matched seeds and group-aware uncertainty estimates; repeated images/events can introduce extra dependence.

## Files produced
- `handoff_report.json` (ready status written last)
- `dataset_fingerprints.json` (compare actual artifact SHA-256 hashes on both machines)
- `handoff_integrity.csv`
- `evaluation_slice_counts.csv`
- `validation_baseline_check.csv`
- `train_slice_membership.csv`, `val_slice_membership.csv`, `test_slice_membership.csv` (local only)

Share source code, documentation and approved aggregate results, not source datasets, row-level manifests, membership files, vectors or secrets. Existing `.gitignore` excludes the entire `data/` directory. Clear notebook outputs before committing.

## Scope and limitations
The dataset uses synthetic mismatches, not fact-check labels. The metadata mirror has not been independently verified. Exact vector equality is not necessarily raw image equality; near-duplicates, shared events and pretrained encoder overlap remain untested. Pooled 512D vectors cannot provide token/patch attention maps or end-to-end encoder training. No model has been trained in Notebook 03. The PyTorch integration sketch is not an executable standalone training pipeline; the teammate supplies the model, device, optimizer and training loop.
