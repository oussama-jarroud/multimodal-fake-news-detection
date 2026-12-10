# Data contract

Notebook 01 produces `data/newsclippings_prepared/`. Read `data_report.json` first. Expected output: all 85,360 pairs (0 = pristine, 1 = falsified). The manifests and arrays are aligned row-for-row; preserve this alignment during shuffling, batching and inference.

For each `s` in `train`, `val`, `test`:

- `features/{s}_text.npy`: float32, shape `(N, 512)`
- `features/{s}_image.npy`: float32, shape `(N, 512)`
- `features/{s}_manifest.csv`: `feature_row`, `pair_id`, `caption_id`, `image_id`, `label`, `split`, `group_id` plus metadata.

Use only text/image features as model inputs, and `label` as target. IDs, source, similarity_score, strategy and row order are diagnostic-only. Keep pairs grouped for subset selection. Train/validation may guide development; test must not guide any choices.

Notebook 02 writes audits and an evaluation protocol into `data/newsclippings_quality/`. Source-related conclusions are provisional while mirror equivalence is unverified. No actual image files are provided by the pooled embedding handoff.
