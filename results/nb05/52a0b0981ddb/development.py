from pathlib import Path
import tempfile, json
import numpy as np
import pandas as pd
import research_data as rd
from sklearn.metrics import precision_score, recall_score, roc_curve

def settings(mode):
    short = mode == 'smoke'
    return dict(mode=mode, seeds=[42] if short else [42,123,2024], epochs=1 if short else 15,
        groups_per_batch=64, groups_per_strategy=64 if short else None, optimizer='AdamW',
        lr=0.001, weight_decay=0.0001, threshold=0.0, margin=1.0, rank_weight=0.1,
        primary='max validation macro-F1, then lower BCE, then earliest',
        secondary='min validation BCE, then earliest', bootstrap=30 if short else 2000,
        candidates=['cosine','compact','relation','compact_rank','concat04'],
        export_seed=42, preprocessing='unit float32 CLIP features as stored',
        selection='mean validation macro-F1 at prespecified thresholds; ties in candidate order')

def read_split(locate, hashes, split):
    names = [split+'_annotations.csv'] + [f'features/{split}_{k}' for k in ('text.npy','image.npy','manifest.csv')]
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        (root/'features').mkdir()
        for key in names:
            source = locate(Path(key).name)
            rd.require(rd.sha256_file(source)==hashes[key], f'Checksum mismatch: {key}. Attach original unmodified files.')
            (root/key).symlink_to(source.resolve())
        # On Linux the read-only maps remain open after removing the temporary links.
        data = rd.load_split(root, split)
    for x in (data.text, data.image):
        rd.require(np.allclose(np.linalg.norm(x,axis=1), 1, atol=1e-4), 'Check CLIP normalization')
    return data

def checked_masks(data, membership_path, prior):
    table = pd.read_csv(membership_path).set_index('pair_id', verify_integrity=True)
    rd.require(set(table.index)==set(data.manifest.pair_id) and all(table.dtypes==bool), 'Bad slice IDs or masks')
    table = table.loc[data.manifest.pair_id]
    kinds = ('text','image')
    seen = {k:set().union(*(set(rd.vector_fingerprints(d,k)) for d in prior)) for k in kinds}
    current = {k:rd.vector_fingerprints(data,k) for k in kinds}
    masks = rd.evaluation_slices(data,seen,current)
    rd.require(set(table)==set(masks), 'Missing or extra slice columns')
    for name, mask in masks.items():
        np.testing.assert_array_equal(mask,table[name].to_numpy(),err_msg=name)
    return masks

def load_inputs(locate, rd):
    files = ['dataset_fingerprints.json','evaluation_protocol.json','val_slice_membership.csv',
             'validation_baseline_check.csv','research_data.py']
    hashes = json.loads(locate(files[0]).read_text())
    verified = {key:rd.sha256_file(locate(key)) for key in files}
    rd.require(verified[files[1]] == hashes[files[1]], 'Evaluation protocol mismatch')
    protocol = json.loads(locate(files[1]).read_text())
    rd.require(protocol['official_splits_preserved'] and not protocol['test_performance_evaluated']
               and protocol['label_mapping']=={'0':'Pristine','1':'Falsified'},'Unexpected protocol or labels')
    train, val = [read_split(locate,hashes,s) for s in ('train','val')]
    verified.update({k:v for k,v in hashes.items() if Path(k).name.startswith(('train_', 'val_'))})
    def ids(d): return set(d.manifest.caption_id) | set(d.manifest.image_id)
    rd.require(ids(train).isdisjoint(ids(val)), 'Train/validation IDs overlap')
    masks = checked_masks(val,locate(files[2]),[train])
    cut = float(protocol['train_threshold_negative_cosine'])
    actual = rd.evaluate_predictions(val,rd.prediction_frame(val,-rd.cosine_rows(val)),cut,masks)
    expected = pd.read_csv(locate(files[3]))
    pd.testing.assert_frame_equal(actual.set_index('slice').sort_index(),expected.set_index('slice').sort_index(),
                                  check_exact=False,rtol=1e-6,atol=1e-7)
    return train,val,masks,verified,cut

def subset(d, mask):
    rd.require(mask.any() and np.array_equal(rd.complete_group_mask(d,mask),mask),'Subset splits a group')
    return rd.SplitData(d.name,d.text[mask],d.image[mask],d.manifest.loc[mask].reset_index(drop=True))

def training_sample(d, cfg):
    count = cfg['groups_per_strategy']
    if count is None:
        return d
    p = d.pairs
    strategies = d.manifest.source_dataset.to_numpy()[p[:,0]]
    rng = np.random.default_rng(42)
    keep = np.zeros(len(d.labels),dtype=bool)
    for k in range(4):
        keep[p[rng.choice(np.flatnonzero(strategies==k),count,replace=False)]] = True
    return subset(d,keep)

def fit_cosine(data):
    fpr,tpr,thresholds = roc_curve(data.labels,-rd.cosine_rows(data))
    ok = np.flatnonzero(np.isfinite(thresholds))
    return float(thresholds[ok[np.argmax((tpr-fpr)[ok])]])

def metrics(data,name,seed,z,cut,masks,final=False):
    result = rd.evaluate_predictions(data,rd.prediction_frame(data,z),cut,masks,final_test=final)
    y = data.labels
    for index, key in enumerate(result['slice']):
        m = masks[key]
        target, pred = y[m], z[m]>=cut
        result.loc[index,'precision_falsified'] = precision_score(target,pred,zero_division=0)
        result.loc[index,'recall_falsified'] = recall_score(target,pred,zero_division=0)
        if name!='cosine':
            result.loc[index,'bce'] = np.logaddexp(0,(1-2*target)*z[m]).mean()
    return result.assign(model=name,seed=seed,threshold=cut)
