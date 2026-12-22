"""Validation analysis for the Adapter-Base candidates (no test or VERITE data)."""
from pathlib import Path
import json
import sys

import numpy as np
import pandas as pd
from sklearn.metrics import f1_score, roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT/'src')]
import research_data as rd
FITS = ROOT/'data/adapter_fits'
SEEDS = (42, 123, 2024)


def load(arm, seed, ablate='none', held='none'):
    return np.load(FITS/f'{arm}_{seed}_{ablate}_{held}.npz')


def altered_auc(fit, y):
    """Altered caption vs the original caption, both with the original photo."""
    rows = fit['altered_rows']; own, alt = fit['z'][rows], fit['altered_z']
    return dict(altered_auroc=roc_auc_score(np.r_[np.zeros(len(own)), np.ones(len(alt))], np.r_[own, alt]),
                altered_ranking=((alt > own)+.5*(alt == own)).mean(), altered_recall=(alt >= 0).mean())


def compare(val, masks, arms):
    out = []
    for arm in arms:
        for s in SEEDS:
            f = load(arm, s)
            r = rd.evaluate_predictions(val, rd.prediction_frame(val, f['z']), 0.0, masks)
            out.append(r.assign(arm=arm, seed=s, **altered_auc(f, val.labels)))
    return pd.concat(out, ignore_index=True)


def bootstrap(val, a, b, n=1000):
    """Paired caption-group interval for mean-over-seeds macro-F1 and ranking, arm b minus arm a."""
    za, zb = [np.stack([load(x, s)['z'] for s in SEEDS]) for x in (a, b)]
    return bootstrap_scores(val.pairs, za, zb, f'{b} minus {a}', n)


def bootstrap_scores(p, za, zb, comparison, n=1000):
    """p: row positions [group, 2]; za, zb: scores [seed, row]. Difference is zb minus za."""
    rng, out = np.random.default_rng(42), []
    def stats(z, q):
        neg, pos = z[:, q[:, 0]], z[:, q[:, 1]]; k = q.shape[0]
        tn, tp = (neg < 0).sum(1), (pos >= 0).sum(1)
        f = (2*tp/(2*tp+(k-tn)+(k-tp)) + 2*tn/(2*tn+(k-tn)+(k-tp)))/2
        return np.array([f.mean(), (pos > neg).mean()])
    point = stats(zb, p)-stats(za, p)
    for _ in range(n):
        q = p[rng.integers(0, len(p), len(p))]; out.append(stats(zb, q)-stats(za, q))
    lo, hi = np.percentile(out, [2.5, 97.5], axis=0)
    return pd.DataFrame(dict(metric=['macro_f1', 'paired_ranking'], comparison=comparison, difference=point, low=lo, high=hi))


def held_out(val, arms, seeds=SEEDS):
    strategy, rows = val.manifest.source_dataset.to_numpy(), []
    for arm in arms:
        for k in range(4):
            for s in seeds:
                z = load(arm, s, 'none', k)['z']; m = strategy == k
                rows.append(dict(arm=arm, held_out_strategy=k, seed=s, macro_f1=f1_score(val.labels[m], z[m] >= 0, average='macro'),
                                 roc_auc=roc_auc_score(val.labels[m], z[m])))
    return pd.DataFrame(rows)


def controls(val, arms):
    rows = []
    for arm in arms:
        for ablate in ('image', 'text'):
            for path in sorted(FITS.glob(f'{arm}_*_{ablate}_none.npz')):
                f = np.load(path)
                rows.append(dict(arm=arm, sees_only=ablate, seed=int(path.stem.split('_')[1]), macro_f1=f1_score(val.labels, f['z'] >= 0, average='macro'),
                                 roc_auc=roc_auc_score(val.labels, f['z']), **altered_auc(f, val.labels)))
    return pd.DataFrame(rows)


def data():
    val = rd.load_split(ROOT/'data/newsclippings_prepared', 'val')
    t = pd.read_csv(ROOT/'data/newsclippings_handoff/val_slice_membership.csv').set_index('pair_id').loc[val.manifest.pair_id]
    return val, {c: t[c].to_numpy() for c in t}
