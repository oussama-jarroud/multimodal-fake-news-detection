"""Load the official splits with vectors re-encoded on Kaggle (Notebook 12) instead of the stored ones.

features: 'stored' = original ViT-B/32 vectors, 'l14' = CLIP ViT-L/14, 'b32' = ViT-B/32 from the same photo files as l14.
"""
from pathlib import Path
import importlib.util
import os

import numpy as np

import research_data as rd

ROOT = Path(__file__).resolve().parents[1]
PREPARED, LARGE = ROOT/'data/newsclippings_prepared', ROOT/'data/external/large_clip'
PUBLISHERS = ('bbc', 'guardian', 'usa_today', 'washington_post')


def large_head():
    spec = importlib.util.spec_from_file_location('adapter_large', ROOT/'src/heads/adapter_large.py')
    m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
    return m


def fit_name(job):
    """File name of a finished fit; names without a suffix use the stored vectors."""
    parts = job.split(':'); parts += ['none', 'none', 'stored'][len(parts)-2:]
    return '_'.join(parts[:4] + ([] if parts[4] == 'stored' else [parts[4]]))


def positions(wanted, available):
    """Row of each wanted ID in available, or -1."""
    order = np.argsort(available, kind='stable'); at = np.searchsorted(available[order], wanted)
    at = np.minimum(at, len(order)-1); found = available[order][at] == wanted
    return np.where(found, order[at], -1)


def replace_vectors(data, image_id, image, caption_id, text):
    """Swap in new vectors by ID. A caption group missing any vector is dropped as a whole."""
    for ids in (image_id, caption_id):
        rd.require(len(np.unique(ids)) == len(ids), 'Repeated ID in new vectors')
    v, t = positions(data.manifest.image_id.to_numpy(), image_id), positions(data.manifest.caption_id.to_numpy(), caption_id)
    keep = rd.complete_group_mask(data, (v >= 0) & (t >= 0))
    def unit(x):
        x = np.asarray(x, dtype=np.float32); norm = np.linalg.norm(x, axis=1, keepdims=True)
        rd.require(np.isfinite(x).all() and (abs(norm-1) < .01).all(), 'New vectors must be finite and close to unit length')
        return x/norm
    return rd.SplitData(data.name, unit(text[t[keep]]), unit(image[v[keep]]), data.manifest[keep].reset_index(drop=True))


def load(split, features='stored', folder=LARGE):
    base = rd.load_split(PREPARED, split)
    if features == 'stored':
        return base
    folder = Path(folder); cache = folder/'cache'; cache.mkdir(exist_ok=True)
    sources = [folder/f'{k}_{features}.npz' for k in ('image', 'text')]
    names = {k: cache/f'{features}_{split}_{k}.npy' for k in ('text', 'image', 'pair_id')}
    if not all(p.exists() and p.stat().st_mtime > max(s.stat().st_mtime for s in sources) for p in names.values()):
        i, t = (np.load(s) for s in sources)
        new = replace_vectors(base, i['image_id'], i['vector'], t['caption_id'], t['vector'])
        for k, x in (('text', new.text), ('image', new.image), ('pair_id', new.manifest.pair_id.to_numpy(dtype=str))):
            tmp = cache/f'{names[k].stem}.{os.getpid()}.tmp.npy'; np.save(tmp, x); tmp.replace(names[k])
    kept = np.load(names['pair_id'])                          # memory-mapped vectors keep parallel fits within RAM
    manifest = base.manifest.set_index('pair_id', drop=False).loc[kept].reset_index(drop=True)
    return rd.SplitData(split, np.load(names['text'], mmap_mode='r'), np.load(names['image'], mmap_mode='r'), manifest)


def withheld(manifest, held):
    """(rows allowed in development, rows to evaluate). held: 'none', a strategy number, or 'pub-<publisher>'."""
    if held == 'none':
        return np.ones(len(manifest), bool), np.ones(len(manifest), bool)
    if not held.startswith('pub-'):
        inside = manifest.source_dataset.eq(int(held)).to_numpy()
        return ~inside, inside
    name = held[4:]
    if name not in PUBLISHERS:
        raise ValueError(f'Unknown publisher {name}')
    touches = manifest.caption_source.eq(name) | manifest.image_source.eq(name)
    touches = touches.groupby(manifest.caption_id).transform('any').to_numpy()     # caption or either photo
    return ~touches, manifest.caption_source.eq(name).to_numpy()
