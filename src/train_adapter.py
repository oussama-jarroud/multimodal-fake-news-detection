"""Fit the relation and adapter heads on training features; choose epochs on validation macro-F1. Never reads test data.

    python src/train_adapter.py OUT_DIR JOB [JOB ...]     JOB = arm:seed[:ablate[:heldout[:features]]]
    e.g. A2:42   A3:42:text (text-only control)   A0:42:none:3 (strategy 3 withheld)
         A2:42:none:pub-bbc (publisher withheld)   A2:42:none:none:l14 (CLIP ViT-L/14 vectors)
"""
from pathlib import Path
import json
import sys
import time

import numpy as np
import pandas as pd
import torch
from torch.nn import functional as F

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT/'src'), str(ROOT/'src/heads')]
import adapter_base as head
import large_clip_data as lc
import research_data as rd
from sklearn.metrics import f1_score

ARMS = {
    'A0': dict(architecture='relation', lr=1e-3, weight_decay=1e-4, epochs=15, noise=0.0, altered=0.0),
    'A1': dict(architecture='adapter',  lr=1e-3, weight_decay=0.05, epochs=12, noise=0.0, altered=0.0),
    'A2': dict(architecture='adapter',  lr=1e-3, weight_decay=0.05, epochs=12, noise=0.2, altered=0.0),
    'A3': dict(architecture='adapter',  lr=1e-3, weight_decay=0.05, epochs=12, noise=0.2, altered=0.5),
}


def altered(split, data):
    folder = ROOT/'data/altered_captions'
    t = pd.read_csv(folder/f'{split}.csv')
    rows = np.full(len(data.labels), -1); rows[t.pristine_row] = np.arange(len(t))
    return np.load(folder/f'{split}_text.npy'), rows


def parse(job):
    parts = job.split(':')
    return parts + ['none', 'none', 'stored'][len(parts)-2:]


def fit(train, val, job, out):
    arm, seed, ablate, held, features = parse(job)
    seed, cfg, start = int(seed), ARMS[arm], time.time()
    torch.manual_seed(seed)
    dim = train.text.shape[1]
    if features != 'stored' and (cfg['architecture'] != 'adapter' or cfg['altered']): raise ValueError('Only A1 and A2 support other features')
    net = head.ARCH[cfg['architecture']]() if features == 'stored' else lc.large_head().AdapterHead(dim)
    opt = torch.optim.AdamW(net.parameters(), lr=cfg['lr'], weight_decay=cfg['weight_decay'])
    T, V, y = np.asarray(train.text), np.asarray(train.image), train.labels
    allowed, _ = lc.withheld(train.manifest, held)
    const = torch.full((1, dim), dim**-0.5)                # stands in for a hidden modality
    see = lambda t, v: (const.expand_as(t) if ablate == 'image' else t, const.expand_as(v) if ablate == 'text' else v)
    if cfg['altered']:
        alt, alt_row = altered('train', train)
    vt, vv = see(torch.tensor(val.text), torch.tensor(val.image))
    vt, vv = vt.contiguous(), vv.contiguous()
    choose, _ = lc.withheld(val.manifest, held)              # epochs are chosen without the withheld part
    best, history = None, []
    for epoch in range(cfg['epochs']):
        net.train(); total = n = 0
        for idx in rd.paired_batches(train, 64, seed, epoch):
            if held != 'none':
                idx = idx[allowed[idx[:, 0]]]
                if len(idx) < 2: continue
            flat = idx.ravel()
            t, v, target = torch.from_numpy(T[flat]), torch.from_numpy(V[flat]), torch.from_numpy(y[flat]).float()
            weight = torch.ones(len(flat))
            if cfg['altered']:
                rows = idx[:, 0][alt_row[idx[:, 0]] >= 0]
                w = cfg['altered']
                weight = torch.where(target == 0, 1+w, 1.0)   # keep both classes at equal total weight
                t = torch.cat([t, torch.from_numpy(alt[alt_row[rows]])]); v = torch.cat([v, torch.from_numpy(V[rows])])
                target = torch.cat([target, torch.ones(len(rows))]); weight = torch.cat([weight, torch.full((len(rows),), w)])
            if cfg['noise']:                                  # cosine to the clean vector between 1.0 and about 0.98
                e = F.normalize(torch.randn_like(v), dim=1)*torch.rand(len(v), 1)*cfg['noise']
                v = F.normalize(v+e, dim=1)
            t, v = see(t, v)
            loss = (F.binary_cross_entropy_with_logits(net(t, v), target, reduction='none')*weight).sum()/weight.sum()
            opt.zero_grad(); loss.backward(); opt.step()
            total += loss.item(); n += 1
        net.eval()
        with torch.inference_mode(): z = net(vt, vv).numpy()
        yy = val.labels[choose]; zz = z[choose]
        f1 = f1_score(yy, zz >= 0, average='macro'); bce = float(np.logaddexp(0, (1-2*yy)*zz).mean())
        history.append(dict(epoch=epoch+1, train_loss=total/n, val_macro_f1=f1, val_bce=bce))
        if best is None or (f1, -bce) > best[0]:              # same rule as Notebook 05: F1, then BCE, then earliest
            best = ((f1, -bce), epoch+1, z, {k: x.detach().clone() for k, x in net.state_dict().items()})
    name = lc.fit_name(job)
    torch.save(dict(model='adapter' if arm != 'A0' else 'relation', arm=arm, architecture=cfg['architecture'], seed=seed, dim=dim, features=features,
                    epoch=best[1], weights=best[3]), out/f'{name}.pt')
    net.load_state_dict(best[3]); net.eval()
    extra = {}
    if features == 'stored':                                  # altered captions were only encoded with ViT-B/32
        at, arows = altered('val', val); r = np.flatnonzero(arows >= 0)
        with torch.inference_mode():
            a = net(*[x.contiguous() for x in see(torch.from_numpy(at[arows[r]]), torch.tensor(val.image[r]))]).numpy()
        extra = dict(altered_z=a, altered_rows=r)
    np.savez(out/f'{name}.npz', z=best[2], pair_id=val.manifest.pair_id.to_numpy(dtype=str), **extra)
    (out/f'{name}.json').write_text(json.dumps(dict(job=job, config=cfg, epoch=best[1], history=history), indent=1))
    print(f'{name:22s} epoch {best[1]:2d} selection macro-F1 {best[0][0]:.4f}  {time.time()-start:.0f}s', flush=True)


if __name__ == '__main__':
    torch.set_num_threads(2)
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    loaded = {}
    for job in sys.argv[2:]:
        features = parse(job)[4]
        if features not in loaded:
            loaded = {features: [lc.load(s, features) for s in ('train', 'val')]}
        fit(*loaded[features], job, out)
