# Kaggle runbook · NewsCLIPpings 05–10

**Start with 05.** Import each `.ipynb` as a separate private Kaggle notebook. Use **Add Input** for the exact attachments below. For 05–08 leave the defaults, use **Run All** and **Save Version** with outputs; GPU recommended, Internet off. Select the completed upstream versions, not live sessions. The 04 output is not needed.

| Notebook | Attach | Main outputs under `results/` |
|---|---|---|
| [05 Compact fusion](../notebooks/05_Compact_Fusion_and_Overfitting.ipynb) | D | `checkpoint_comparison.csv`, `overfitting.csv`, `validation_metrics.csv` |
| [06 Ranking](../notebooks/06_Paired_Ranking_Ablation.ipynb) | D + 05 | `ranking_delta_pp.csv`, `validation_metrics.csv` |
| [07 Shortcut tests](../notebooks/07_Shortcut_and_Held_Out_Strategy_Tests.ipynb) | D + 05 + 06 | `standard_slices.csv`, `held_out.csv`, `strategy_deltas.csv`, `fold_history.csv` |
| [08 Freeze](../notebooks/08_Model_Comparison_and_Freeze.ipynb) | D + 05 + 06 + 07 | `model_comparison.csv`, `paired_intervals.csv`, `robustness_summary.csv`, `selection_report.md` |
| [09 Final evaluation](../notebooks/09_Frozen_Test_and_External_Evaluation.ipynb) | **Check:** full 08 only. **Official:** full 08 + D + T. **External:** full 08 + D + R + V. | `official_test.csv` or `verite_metrics.csv` and `verite_by_label.csv` |
| [10 Inference](../notebooks/10_Verified_Image_Caption_Inference.ipynb) | full 08 + D; add R + Q for raw predictions | `embedding_demo.csv` or `query_predictions.csv` |

**Each number means the entire saved output** under `/kaggle/working/nbNN/<run_id>/`, including `nbNN_complete.json`, `configs/`, checkpoints, and any Python files. Keep the directory layout. The marker is written last and records input hashes, upstream run IDs and artifact checksums. 05 supplies the shared modules. Use only your own trusted versions. If a file is missing, duplicated or has changed, check the attachments and rerun from the first affected stage in a fresh session. Each version should contain one completed run.

## Development

**D** = the existing `newsclippings-modeling-v1` upload. Flat or nested, one copy of each:

```text
src/research_data.py
data/newsclippings_prepared/{train,val}_annotations.csv
data/newsclippings_prepared/features/{train,val}_{text.npy,image.npy,manifest.csv}
data/newsclippings_quality/evaluation_protocol.json
data/newsclippings_handoff/{dataset_fingerprints.json,val_slice_membership.csv,validation_baseline_check.csv}
```

- **Full (default):** seeds 42, 123, 2024; 15 fixed epochs per fit, 64 caption groups/batch. 05 trains 12 heads; 06 trains 6 with matched initialization and batches; 07 trains 60 across four held-out strategies. Each fold selects epochs on the three seen validation strategies and fits the cosine cutoff only on seen training strategies.
- **Optional smoke:** set `NC_MODE` to `smoke` in the first 05 code cell in a fresh session. 06–08 inherit one seed, one epoch and 64 training groups per strategy. 08 produces only `smoke_preview/`. Start again at 05 with `full` for actual results. Never mix chains.
- **Selection:** primary checkpoint = highest validation macro-F1, then lower BCE, then earlier epoch. Lowest-BCE weights are diagnostic. 06 supplies both compact arms. 08 selects by mean validation macro-F1 at fixed thresholds; ties favor cosine, compact, relation, compact+ranking, then large concat. It exports the best neural architecture's seed-42 weights alongside the cosine reference in `bundle/`, even if cosine wins. `paired_intervals.csv` uses 2,000 paired caption-group resamples in full mode. Scores indicate image–caption mismatch, not factual truth.
- **Stop after 08 for review.** Download the 05–08 `results/`, `figures/` and `configs/` folders, retaining the notebook and run IDs. Keep weights, raw inputs and row-level outputs private. Review `selection_report.md` and the robustness results before using 09.

## Final and raw inputs

**09** defaults to `TASK = 'check'` (no evaluation). Set `'official'` once after freezing, or `'external'` in a separate run. These tasks use the same thresholds and never refit. **T** = `test_annotations.csv`, `test_text.npy`, `test_image.npy`, `test_manifest.csv`, `test_slice_membership.csv` from the same preparation. D is used for utilities, checksums and duplicate screening against train + validation.

**R** = offline Hugging Face `CLIPModel` folder `clip_local/` (matching safetensors weights, config, processor and tokenizer) next to `clip_references.csv` with columns `pair_id,image_path`. Include the original images for at least three distinct pristine **train** rows. The notebook takes captions from the train manifest, applies EXIF orientation and RGB conversion, runs the local processor and checks every image and text embedding against its stored row (cosine ≥ 0.999). If verification fails, check the checkpoint, photos, caption preprocessing and tokenizer. A 512-D output alone does not certify compatibility. Raw runs require Transformers with CLIP support and Pillow.

**V** = `verite_examples.csv` with `example_id,image_path,caption,label`, all intended VERITE rows and images, plus `verite_labels.json` mapping the exact observed label strings to 0 (aligned) or 1 (mismatch). Verify the release's label definitions; for example, if the labels are those strings, `{"true":0,"miscaptioned":1,"out-of-context":1}`. Both classes are required. External evaluation reports binary and original-category metrics separately.

**Q** = `queries.csv` with `example_id,image_path,caption` and the corresponding photos. Use unique example IDs and image paths relative to each CSV's folder for R, V and Q. Keep these subfolders intact on upload. Without Q, 10 runs only an embedding demonstration. With Q, it requires R and stops if reference matching fails.
