"""Freeze Adapter-Base after the validation go/no-go, then score test and VERITE once each."""
from pathlib import Path
import hashlib
import importlib.util
import json
import re
import shutil
import sys

import numpy as np
import pandas as pd
from sklearn.metrics import accuracy_score, average_precision_score, balanced_accuracy_score, f1_score, recall_score, roc_auc_score

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT/'src'), str(ROOT/'scripts')]
import research_data as rd
RELATION = ROOT/'results/nb08/8f88409a69f0/bundle'
CUT_COSINE = json.loads((RELATION/'freeze.json').read_text())['thresholds']['cosine']


def module(path, name):
    spec = importlib.util.spec_from_file_location(name, path)
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


def freeze(out, arm, evidence, seed=42):
    """Bundle with the same four files and interface as the Relation model. Seed 42 is the predesignated export seed."""
    b = Path(out)/'bundle'; b.mkdir(parents=True)
    shutil.copyfile(ROOT/f'data/adapter_fits/{arm}_{seed}_none_none.pt', b/'neural.pt')
    shutil.copyfile(ROOT/'src/heads/adapter_base.py', b/'newsclip_head.py')
    shutil.copyfile(RELATION/'protocol_checks.py', b/'protocol_checks.py')
    old = json.loads((RELATION/'freeze.json').read_text())
    spec = {k: old[k] for k in ('decision', 'dimensions', 'inputs', 'label_mapping', 'preprocessing', 'score_direction')}
    spec.update(run_id=Path(out).name, status='frozen', version='Adapter-Base', primary='adapter', neural='adapter', arm=arm, export_seed=seed,
                thresholds={'adapter': 0.0, 'cosine': CUT_COSINE}, previous_run='8f88409a69f0', validation_evidence=evidence,
                neural_sha256=hashlib.sha256((b/'neural.pt').read_bytes()).hexdigest(),
                note='Test and VERITE were used once before by the Relation model; Adapter-Base results are a second use of both.')
    (b/'freeze.json').write_text(json.dumps(spec, indent=2))
    return b


def scorers(bundle):
    out = {'cosine': (lambda t, v: -np.clip((t*v).sum(1), -1, 1), CUT_COSINE)}
    for name, folder in (('Relation', RELATION), ('Adapter-Base', Path(bundle))):
        head = module(folder/'newsclip_head.py', 'head_'+name); spec, models = head.load_bundle(folder)
        out[name] = ((lambda h, m: lambda t, v: h.score(m, np.asarray(t), np.asarray(v)))(head, models[spec['primary']]), 0.0)
    return out


def interval(clusters, fn, n=1000):
    """Percentile interval resampling whole clusters (caption groups or VERITE articles)."""
    codes, k = pd.factorize(clusters); members = [np.flatnonzero(codes == i) for i in range(len(k))]
    rng, vals = np.random.default_rng(42), []
    for _ in range(n):
        vals.append(fn(np.concatenate([members[i] for i in rng.integers(0, len(k), len(k))])))
    return np.percentile(vals, [2.5, 97.5], axis=0)


def summary(y, z, cut):
    p = z >= cut
    return dict(accuracy=accuracy_score(y, p), balanced_accuracy=balanced_accuracy_score(y, p), macro_f1=f1_score(y, p, average='macro'),
                roc_auc=roc_auc_score(y, z), average_precision=average_precision_score(y, z),
                recall_falsified=recall_score(y, p), recall_pristine=recall_score(1-y, ~p))


def compare(y, z, cuts, clusters):
    """Adapter-Base minus each reference, with paired cluster intervals."""
    rows = []
    for ref in ('Relation', 'cosine'):
        def diff(i):
            f = [f1_score(y[i], z[m][i] >= cuts[m], average='macro') for m in ('Adapter-Base', ref)]
            a = [roc_auc_score(y[i], z[m][i]) for m in ('Adapter-Base', ref)]
            return np.array([f[0]-f[1], a[0]-a[1]])
        point, (lo, hi) = diff(np.arange(len(y))), interval(clusters, diff, 500)
        rows += [dict(comparison='Adapter-Base minus '+ref, metric=k, difference=point[j], low=lo[j], high=hi[j]) for j, k in enumerate(('macro_f1', 'roc_auc'))]
    return pd.DataFrame(rows)


def test(bundle):
    root = ROOT/'data/newsclippings_prepared'; d = rd.load_split(root, 'test')
    t = pd.read_csv(ROOT/'data/newsclippings_handoff/test_slice_membership.csv').set_index('pair_id').loc[d.manifest.pair_id]
    masks = {c: t[c].to_numpy() for c in t}
    s = scorers(bundle); z = {k: f(d.text, d.image) for k, (f, _) in s.items()}; cuts = {k: c for k, (_, c) in s.items()}
    table = pd.concat([rd.evaluate_predictions(d, rd.prediction_frame(d, z[k]), cuts[k], masks, final_test=True).assign(model=k) for k in z])
    return table, compare(d.labels, z, cuts, d.manifest.caption_id.to_numpy())


def verite(bundle):
    folder = ROOT/'data/external/verite_input'; q = pd.read_csv(folder/'verite_examples.csv'); cache = ROOT/'data/external/verite_embeddings.npz'
    if not cache.exists():
        from predict import MismatchDetector
        d = MismatchDetector(bundle=RELATION); parts = [d.embed([folder/p for p in q.image_path[i:i+16]], q.caption[i:i+16]) for i in range(0, len(q), 16)]
        np.savez(cache, text=np.concatenate([p[0] for p in parts]), image=np.concatenate([p[1] for p in parts]))
    e = np.load(cache); s = scorers(bundle); z = {k: f(e['text'], e['image']) for k, (f, _) in s.items()}; cuts = {k: c for k, (_, c) in s.items()}
    label = q.label.to_numpy(); article = q.image_path.map(lambda p: re.search(r'(\d+)\.\w+$', p)[1]).to_numpy()
    tables, diffs = [], []
    for task, keep in (('all', None), ('true vs out-of-context', 'out-of-context'), ('true vs miscaptioned', 'miscaptioned')):
        i = np.arange(len(q)) if keep is None else np.flatnonzero(np.isin(label, ['true', keep])); y = (label[i] != 'true').astype(int)
        zi = {k: x[i] for k, x in z.items()}
        tables += [dict(task=task, model=k, n=len(i), **summary(y, zi[k], cuts[k])) for k in z]
        diffs.append(compare(y, zi, cuts, article[i]).assign(task=task))
    return pd.DataFrame(tables), pd.concat(diffs)
