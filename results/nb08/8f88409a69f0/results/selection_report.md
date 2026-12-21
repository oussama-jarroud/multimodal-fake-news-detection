# Notebook 08 — frozen

Run: 8f88409a69f0. Seeds: [42, 123, 2024].

Primary: **relation**. Neural candidate: **relation** (export seed 42).

Rule: mean validation macro-F1 at prespecified thresholds; ties in candidate order. Thresholds: {'relation': 0.0, 'cosine': -0.3000221252441406}.

## Validation results

- relation: macro-F1 0.6764, recall 0.6831, ROC-AUC 0.7536, paired ranking 0.7060.

- cosine: macro-F1 0.6438, recall 0.6933, ROC-AUC 0.7128, paired ranking 0.5940.

- Neural minus cosine macro_f1: +3.26 pp (paired 95% interval +2.42, +4.12).

- Neural minus cosine paired_ranking_accuracy: +11.20 pp (paired 95% interval +9.95, +12.45).

## Diagnostics

Same-publisher neural macro-F1: 0.6825.

Held-out strategy neural macro-F1: strategy_0: 0.4913, strategy_1: 0.8200, strategy_2: 0.6724, strategy_3: 0.6023

Validation-only comparisons, conditional on this dataset. Review before any final evaluation.
