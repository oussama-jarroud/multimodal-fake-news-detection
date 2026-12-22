# Results

One folder per notebook, one subfolder per saved run. The run ID is recorded in the files and used by later notebooks, so don't rename these folders.

| Folder | Content | Start with |
|---|---|---|
| `nb04/` | First neural baselines | `results/model_comparison.csv` |
| `nb05/` | Compact and Relation heads, overfitting | `results/checkpoint_comparison.csv` |
| `nb06/` | Ranking-loss experiment | `figures/ranking_deltas.png` |
| `nb07/` | Shortcut and withheld-strategy tests | `figures/held_out_deltas.png` |
| `nb08/` | **Relation**, first frozen model | `results/selection_report.md` |
| `nb09/9fc3be149e69` | Relation on the official test | `results/official_test.csv` |
| `nb09/e4cf0d29b357` | Relation on VERITE | `results/verite_metrics.csv` |
| `nb10/` | Relation on raw photos (demo) | `results/query_predictions.csv` |
| `nb11/` | **Adapter-Base**, improved head | `results/official_test.csv`, `results/verite_metrics.csv` |
| `nb13/` | **Adapter-Large**, final model | `results/official_test.csv`, `results/verite_metrics.csv`, `results/fresh_test.csv`, `figures/withheld.png` |

Notebook 12 ran on Kaggle and only produces CLIP features, so it has no folder here.

- `bundle/` holds a frozen model: its settings (`freeze.json`), code and weights.
- Weights (`*.pt`) stay on the local machine and are not in Git.
- Model names in the saved tables, settings, notes and figure legends were updated on 22 December 2026. The numbers and weights are unchanged.
