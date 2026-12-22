"""Freeze Adapter-Large (CLIP ViT-L/14 + adapter) after the validation decision, then score test, VERITE and the fresh photos once each."""
from pathlib import Path
import hashlib
import json
import re
import shutil

import numpy as np
import pandas as pd
from sklearn.metrics import f1_score, roc_auc_score, roc_curve

import compare_large as an
import evaluate_base as base
import large_clip_data as lc
import research_data as rd

ROOT = base.ROOT
BASE = ROOT/'results/nb11/fa2a28937943/bundle'
CLIP_SOURCE, CLIP_FOLDER = 'openai/clip-vit-large-patch14', 'data/external/clip_large'


def cosine_cutoff(train):
    """Same rule as the ViT-B/32 baseline: negative-cosine cutoff with the best balanced accuracy on training data."""
    z = -rd.cosine_rows(train); fpr, tpr, cut = roc_curve(train.labels, z); ok = np.isfinite(cut)
    return float(cut[ok][np.argmax((tpr-fpr)[ok])])


def uncertain_zone(val, z, target=.845):
    """Smallest half-width (steps of 0.1) that reaches Adapter-Base's validation accuracy on the answered rows."""
    right = (z >= 0) == val.labels
    for w in np.arange(0, 5, .1):
        inside = abs(z) >= w
        if inside.any() and right[inside].mean() >= target:
            return dict(uncertain_below=round(float(w), 1), answered=float(inside.mean()), accuracy_when_answered=float(right[inside].mean()))
    raise ValueError('No zone reaches the target accuracy')


def freeze(out, val, evidence, cosine_cut, seed=42):
    b = Path(out)/'bundle'; b.mkdir(parents=True); name = lc.fit_name(f'A2:{seed}:none:none:l14')
    shutil.copyfile(an.FITS/f'{name}.pt', b/'neural.pt')
    shutil.copyfile(ROOT/'src/heads/adapter_large.py', b/'newsclip_head.py')
    shutil.copyfile(BASE/'protocol_checks.py', b/'protocol_checks.py')
    zone = uncertain_zone(val, an.load('l14', seed)['z'])
    spec = dict(run_id=Path(out).name, status='frozen', version='Adapter-Large', primary='adapter', neural='adapter', arm='A2', export_seed=seed, dimensions=768,
                decision='score >= threshold', score_direction='higher means falsified', label_mapping={'0': 'pristine', '1': 'falsified'},
                preprocessing='EXIF transpose, RGB, CLIP processor, L2-normalized float32 projected embeddings',
                clip_source=CLIP_SOURCE, clip_folder=CLIP_FOLDER, thresholds={'adapter': 0.0, 'cosine': cosine_cut},
                uncertain_below=zone['uncertain_below'], uncertain_validation=zone, previous_run='fa2a28937943', validation_evidence=evidence,
                neural_sha256=hashlib.sha256((b/'neural.pt').read_bytes()).hexdigest(),
                note='Test and VERITE were already used by the Relation and Adapter-Base models; Adapter-Large results are a third use of both.')
    (b/'freeze.json').write_text(json.dumps(spec, indent=2))
    return b


def score_all(small, large, bundle=None):
    """small, large: (text, image) for the same rows in ViT-B/32 and ViT-L/14. Returns scores and fixed cutoffs per model."""
    cosine = lambda t, v: -np.clip((np.asarray(t)*np.asarray(v)).sum(1), -1, 1)
    z, cuts = {'cosine B/32': cosine(*small)}, {'cosine B/32': base.CUT_COSINE}
    for name, folder, x in (('Adapter-Base', BASE, small), ('Adapter-Large', bundle, large)):
        if folder is None:
            continue
        head = base.module(Path(folder)/'newsclip_head.py', 'head_'+name); spec, models = head.load_bundle(folder)
        z[name], cuts[name] = head.score(models['adapter'], np.asarray(x[0]), np.asarray(x[1])), 0.0
        if name == 'Adapter-Large':
            z['cosine L/14'], cuts['cosine L/14'] = cosine(*x), spec['thresholds']['cosine']
    return z, cuts


def compare(y, z, cuts, clusters, main='Adapter-Large', n=500):
    """main minus every other model, with paired intervals that resample whole clusters."""
    others = [m for m in z if m != main]
    def scores(i):
        one = lambda m: (f1_score(y[i], z[m][i] >= cuts[m], average='macro'), roc_auc_score(y[i], z[m][i]))
        a = one(main); return np.array([[a[0]-b[0], a[1]-b[1]] for b in map(one, others)])
    point, (lo, hi) = scores(np.arange(len(y))), base.interval(clusters, scores, n)
    return pd.DataFrame([dict(comparison=f'{main} minus {m}', metric=k, difference=point[i, j], low=lo[i, j], high=hi[i, j])
                         for i, m in enumerate(others) for j, k in enumerate(('macro_f1', 'roc_auc'))])


def test(bundle):
    large, small = lc.load('test', 'l14'), lc.load('test')
    keep = small.manifest.pair_id.isin(large.manifest.pair_id).to_numpy()
    small = rd.SplitData('test', np.asarray(small.text)[keep], np.asarray(small.image)[keep], small.manifest[keep].reset_index(drop=True))
    rd.require(small.manifest.pair_id.equals(large.manifest.pair_id), 'Rows differ between feature sets')
    t = pd.read_csv(ROOT/'data/newsclippings_handoff/test_slice_membership.csv').set_index('pair_id').loc[small.manifest.pair_id]
    masks = {c: t[c].to_numpy() for c in t}
    z, cuts = score_all((small.text, small.image), (large.text, large.image), bundle)
    table = pd.concat([rd.evaluate_predictions(small, rd.prediction_frame(small, z[k]), cuts[k], masks, final_test=True).assign(model=k) for k in z])
    return table, compare(small.labels, z, cuts, small.manifest.caption_id.to_numpy())


def verite(bundle):
    q = pd.read_csv(ROOT/'data/external/verite_input/verite_examples.csv'); a = np.load(ROOT/'data/external/verite_embeddings.npz')
    b = np.load(lc.LARGE/'verite_l14.npz'); rd.require((b['example_id'] == q.example_id.to_numpy(dtype=str)).all(), 'VERITE rows differ')
    z, cuts = score_all((a['text'], a['image']), (b['text'], b['image']), bundle)
    label = q.label.to_numpy(); article = q.image_path.map(lambda p: re.search(r'(\d+)\.\w+$', p)[1]).to_numpy(); tables, diffs = [], []
    for task, keep in (('all', None), ('true vs out-of-context', 'out-of-context'), ('true vs miscaptioned', 'miscaptioned')):
        i = np.arange(len(q)) if keep is None else np.flatnonzero(np.isin(label, ['true', keep])); y = (label[i] != 'true').astype(int)
        zi = {k: x[i] for k, x in z.items()}
        tables += [dict(task=task, model=k, n=len(i), **base.summary(y, zi[k], cuts[k])) for k in z]
        diffs.append(compare(y, zi, cuts, article[i]).assign(task=task))
    return pd.DataFrame(tables), pd.concat(diffs)


def load_fresh(folder=ROOT/'data/external/fresh_test'):
    """Check the hand-collected file before anything is scored."""
    q = pd.read_csv(folder/'fresh_test.csv', keep_default_na=False); problems = []
    if q.example_id.duplicated().any(): problems.append('repeated example_id')
    if q.caption.str.strip().eq('').any() or q.caption.str.contains('Paste the').any(): problems.append('empty or placeholder captions')
    missing = sorted({p for p in q.image_path if not (folder/p).is_file()})
    if missing: problems.append(f'missing photos: {missing[:5]}')
    if any(sorted(g) != [0, 1] for _, g in q.groupby('image_path').label): problems.append('each photo needs one row with label 0 and one with label 1')
    if problems: raise ValueError('fresh_test.csv: ' + '; '.join(problems))
    return q


def fresh(bundle=None, folder=ROOT/'data/external/fresh_test'):
    """One-time score on the hand-collected photos. Small sample: an indication only."""
    from predict import MismatchDetector
    q = load_fresh(folder); x = []
    for b in (BASE, bundle):
        if b is None: x.append(None); continue
        d = MismatchDetector(b); parts = [d.embed([folder/p for p in q.image_path[i:i+4]], q.caption[i:i+4]) for i in range(0, len(q), 4)]
        x.append([np.concatenate([p[k] for p in parts]) for k in (0, 1)]); del d
    z, cuts = score_all(x[0], x[1], bundle); y = q.label.to_numpy()
    # Photos that swap captions are one unit; sources.csv records which photos belong together.
    unit = q.image_path.map(pd.read_csv(folder/'sources.csv').set_index('image_path').topic_pair).to_numpy(); rd.require(not pd.isna(unit).any(), 'Photo missing from sources.csv')
    def interval(k): return base.interval(unit, lambda i: np.array([((z[k][i] >= cuts[k]) == y[i]).mean()]), 1000)[:, 0]
    rows = [dict(model=k, n=len(y), **base.summary(y, z[k], cuts[k]), accuracy_low=interval(k)[0], accuracy_high=interval(k)[1]) for k in z]
    return pd.DataFrame(rows), q.assign(**{k: z[k] for k in z})
