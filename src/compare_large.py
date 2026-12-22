"""Validation comparison of feature sets with the same head (arm A2). No test or VERITE data.

Feature sets: stored (Adapter-Base), b32 (ViT-B/32 re-encoded from the archive photos), l14 (ViT-L/14).
"""
import numpy as np
import pandas as pd
from sklearn.metrics import f1_score, roc_auc_score

import compare_base as base
import large_clip_data as lc
import research_data as rd

FITS, SEEDS = base.FITS, base.SEEDS
HELD = [str(k) for k in range(4)] + [f'pub-{p}' for p in lc.PUBLISHERS]


def jobs():
    out = [f'A2:{s}:none:none:{f}' for f in ('l14', 'b32', 'stored') for s in SEEDS] + ['A2:42:image:none:l14']
    return out + [f'A2:{s}:none:{h}:{f}' for f in ('l14', 'stored') for s in SEEDS for h in HELD]


def load(features, seed, ablate='none', held='none'):
    return np.load(FITS/(lc.fit_name(f'A2:{seed}:{ablate}:{held}:{features}')+'.npz'))


def data():
    """Validation rows whose photo exists in the re-encoded set, so every model is scored on the same rows."""
    full, masks = base.data(); kept = lc.load('val', 'l14').manifest.pair_id
    keep = full.manifest.pair_id.isin(kept).to_numpy()
    val = rd.SplitData('val', np.asarray(full.text)[keep], np.asarray(full.image)[keep], full.manifest[keep].reset_index(drop=True))
    return val, {k: m[keep] for k, m in masks.items()}, keep


def scores(val, keep, features, seed, ablate='none', held='none'):
    f = load(features, seed, ablate, held); z = f['z']
    if features == 'stored':                                  # older fits have no pair_id; they use the full official row order
        rd.require(len(z) == len(keep), 'Unexpected Adapter-Base score length'); return z[keep]
    rd.require((f['pair_id'] == val.manifest.pair_id.to_numpy(dtype=str)).all(), 'Row order differs')
    return z


def compare(val, masks, keep, features=('stored', 'b32', 'l14')):
    return pd.concat([rd.evaluate_predictions(val, rd.prediction_frame(val, scores(val, keep, f, s)), 0.0, masks).assign(features=f, seed=s)
                      for f in features for s in SEEDS], ignore_index=True)


def interval(val, keep, a, b):
    za, zb = [np.stack([scores(val, keep, f, s) for s in SEEDS]) for f in (a, b)]
    return base.bootstrap_scores(val.pairs, za, zb, f'{b} minus {a}')


def held_out(val, keep, features=('stored', 'l14')):
    rows = []
    for f in features:
        for h in HELD:
            m = lc.withheld(val.manifest, h)[1]
            for s in SEEDS:
                z = scores(val, keep, f, s, held=h)[m]; y = val.labels[m]
                rows.append(dict(kind='publisher' if h.startswith('pub-') else 'strategy', withheld=h, features=f, seed=s, n=int(m.sum()),
                                 macro_f1=f1_score(y, z >= 0, average='macro'), roc_auc=roc_auc_score(y, z)))
    return pd.DataFrame(rows)


def decide(gain, held, photo_only_f1, limit=.56):
    """Rule fixed before any ViT-L/14 result existed. limit: Adapter-Base's photo-only control was 0.53."""
    means = held.groupby(['kind', 'features']).macro_f1.mean().unstack()
    checks = {'gain interval above zero': bool(gain.loc[gain.metric.eq('macro_f1'), 'low'].iloc[0] > 0),
              'withheld strategies no worse': bool(means.loc['strategy', 'l14'] >= means.loc['strategy', 'stored']),
              'withheld publishers no worse': bool(means.loc['publisher', 'l14'] >= means.loc['publisher', 'stored']),
              'photo-only near chance': bool(photo_only_f1 <= limit)}
    return all(checks.values()), checks
