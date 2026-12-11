"""NewsCLIPpings pooled-feature loading, paired batching and evaluation.

Only text/image vectors are predictive inputs. Metadata is for grouping/auditing.
All scores passed to evaluation must increase with falsified (label 1).
"""
from dataclasses import dataclass
from pathlib import Path
import hashlib
import json
import itertools
import numpy as np
import pandas as pd
from sklearn.metrics import (accuracy_score, balanced_accuracy_score, f1_score,
                             roc_auc_score, average_precision_score)

SPLITS = ('train', 'val', 'test')
EXPECTED = {'train': 71072, 'val': 7024, 'test': 7264}


def require(condition, message):
    if not condition:
        raise ValueError(message)


def sha256_file(path):
    h = hashlib.sha256()
    with Path(path).open('rb') as f:
        for block in iter(lambda: f.read(1024 * 1024), b''):
            h.update(block)
    return h.hexdigest()


@dataclass
class SplitData:
    name: str
    text: np.ndarray
    image: np.ndarray
    manifest: pd.DataFrame

    @property
    def labels(self):
        return self.manifest['label'].to_numpy(dtype=np.int64)

    @property
    def pairs(self):
        return pair_indices(self.manifest)


def pair_indices(manifest):
    """Return [group, label] row positions; column 0 pristine, column 1 falsified."""
    require(manifest['caption_id'].notna().all(), 'Missing caption ID')
    require(manifest['label'].isin([0, 1]).all(), 'Invalid label')
    frame = manifest[['caption_id', 'label']].copy()
    frame['position'] = np.arange(len(frame), dtype=np.int64)
    counts = frame.groupby('caption_id')['label'].agg(['size', 'nunique'])
    require(len(counts) > 0 and ((counts['size']==2)&(counts['nunique']==2)).all(),
            'Expected complete two-label caption groups')
    return frame.pivot(index='caption_id', columns='label', values='position')[[0,1]].to_numpy(dtype=np.int64)


def _validate_vectors(array, ids, split, kind):
    require(array.shape == (len(ids), 512), f'{split}/{kind}: incorrect shape')
    require(array.dtype == np.float32, f'{split}/{kind}: expected float32')
    for start in range(0, len(ids), 4096):
        chunk = array[start:start+4096]
        norms = np.linalg.norm(chunk, axis=1)
        require(np.isfinite(chunk).all() and np.isfinite(norms).all() and (norms>0).all(),
                f'{split}/{kind}: invalid vector')
    order = np.argsort(ids, kind='stable')
    repeated = np.flatnonzero(ids[order[1:]] == ids[order[:-1]])
    for start in range(0,len(repeated),2048):
        k = repeated[start:start+2048]
        require(np.array_equal(array[order[k]], array[order[k+1]]),
                f'{split}/{kind}: inconsistent repeated ID')


def load_split(root, split):
    """Read only the requested official split; memory-map arrays read-only."""
    require(split in SPLITS, 'Unknown split')
    root = Path(root)
    m = pd.read_csv(root/'features'/f'{split}_manifest.csv')
    a = pd.read_csv(root/f'{split}_annotations.csv')
    cols = ['pair_id','caption_id','image_id','label','split','group_id','feature_row',
            'source_dataset','caption_source','image_source']
    require(set(cols).issubset(m.columns), 'Manifest schema mismatch')
    require(m[cols[:7]].notna().all().all(), 'Missing required manifest fields')
    require(len(m)==EXPECTED[split] and len(a)==len(m), 'Unexpected official row count')
    require(m.pair_id.is_unique and a.pair_id.is_unique, 'Duplicate pair ID')
    require(np.array_equal(m.feature_row.to_numpy(),np.arange(len(m))), 'Feature row order mismatch')
    require(m.split.eq(split).all() and set(m.label)=={0,1}, 'Split or label mismatch')
    require(m.caption_id.astype(str).eq(m.group_id.astype(str)).all(), 'Group ID mismatch')
    require(((m.caption_id!=m.image_id).astype(int)==m.label).all(), 'Constructed label mismatch')
    require(m.source_dataset.isin([0,1,2,3]).all(), 'Unexpected strategy')
    p = pair_indices(m)
    require(np.array_equal(m.source_dataset.to_numpy()[p[:,0]],m.source_dataset.to_numpy()[p[:,1]]),
            'Strategy differs within caption group')
    # Compare every annotation column, including the metadata used for slicing.
    require(set(a.columns).issubset(m.columns), 'Annotation/manifest schema mismatch')
    matched = a.set_index('pair_id').loc[m.pair_id].reset_index()
    pd.testing.assert_frame_equal(m[a.columns].reset_index(drop=True), matched[a.columns],check_dtype=False)
    t = np.load(root/'features'/f'{split}_text.npy',mmap_mode='r',allow_pickle=False)
    v = np.load(root/'features'/f'{split}_image.npy',mmap_mode='r',allow_pickle=False)
    _validate_vectors(t,m.caption_id.to_numpy(),split,'text')
    _validate_vectors(v,m.image_id.to_numpy(),split,'image')
    return SplitData(split,t,v,m)


def load_bundle(root, protocol_path):
    """Validate upstream report and all official splits, without scoring test data."""
    root = Path(root)
    report = json.loads((root/'data_report.json').read_text(encoding='utf-8'))
    protocol = json.loads(Path(protocol_path).read_text(encoding='utf-8'))
    require(report['dataset']==protocol['dataset']=='NewsCLIPpings merged_balanced','Dataset mismatch')
    require(report['rows']==EXPECTED and report['feature_ready_all_splits'] is True
            and report['id_leakage'] is False,'Notebook 01 not ready')
    require(report['labels']==protocol['label_mapping']=={'0':'Pristine','1':'Falsified'},'Label mapping mismatch')
    require(protocol['input_data_report_sha256']==sha256_file(root/'data_report.json'),
            'Notebook 02 refers to another Notebook 01 report')
    require(protocol['official_splits_preserved'] is True and protocol['test_performance_evaluated'] is False,
            'Unexpected upstream evaluation protocol')
    data = {s:load_split(root,s) for s in SPLITS}
    ids = {s:set(d.manifest.caption_id)|set(d.manifest.image_id) for s,d in data.items()}
    for a,b in itertools.combinations(SPLITS,2):
        require(not (ids[a]&ids[b]),f'Cross-split ID overlap: {a}/{b}')
    return data, protocol


def paired_batches(data, groups_per_batch=64, seed=42, epoch=0):
    """Yield training row indices of shape [G,2], shuffled by complete group.

    Every group is visited once per epoch; final smaller batch is retained.
    Label order is for loss bookkeeping only, never a predictive feature.
    """
    require(data.name=='train','Paired training batches must use train split')
    require(isinstance(groups_per_batch,int) and groups_per_batch>0,'Invalid batch size')
    p = data.pairs
    order = np.random.default_rng(np.random.SeedSequence([seed,epoch])).permutation(len(p))
    for start in range(0,len(p),groups_per_batch):
        yield p[order[start:start+groups_per_batch]]


def vector_fingerprints(data, kind):
    """One canonical SHA-256 per unique ID, mapped back to all row positions."""
    require(kind in ('text','image'),'Unknown modality')
    col = 'caption_id' if kind=='text' else 'image_id'
    ids = data.manifest[col].to_numpy()
    x = getattr(data,kind)
    unique, first, inverse = np.unique(ids,return_index=True,return_inverse=True)
    hashes = []
    for i in first:
        vec = np.array(x[i],dtype='<f4',copy=True)
        vec[vec==0] = 0.0  # canonical signed zero
        hashes.append(hashlib.sha256(vec.tobytes()).hexdigest())
    return np.asarray(hashes,dtype='U64')[inverse]


def complete_group_mask(data, eligible):
    eligible = np.asarray(eligible,dtype=bool)
    require(eligible.shape==(len(data.manifest),),'Mask shape mismatch')
    p = data.pairs
    out = np.zeros(len(eligible),dtype=bool)
    out[p[eligible[p].all(axis=1)].ravel()] = True
    return out


def evaluation_slices(data, prior_fingerprints=None, fingerprints=None):
    """Complete-group evaluation masks; no scores or labels used to choose difficulty.

    Prior reference: train for val, train+val for final test. This sensitivity
    subset removes entire groups if either modality exactly repeats prior vectors.
    """
    m = data.manifest
    same = (m.caption_source.notna() & m.image_source.notna() &
            m.caption_source.eq(m.image_source)).to_numpy()
    slices = {'all':np.ones(len(m),dtype=bool),
              'same_publisher_complete_pairs':complete_group_mask(data,same)}
    for k in range(4):
        slices[f'strategy_{k}'] = complete_group_mask(data,m.source_dataset.eq(k).to_numpy())
    if prior_fingerprints is not None:
        require(fingerprints is not None,'Current fingerprints required')
        seen = np.zeros(len(m),dtype=bool)
        for kind in ('text','image'):
            seen |= np.isin(fingerprints[kind],list(prior_fingerprints[kind]))
        slices['exact_duplicate_excluded'] = complete_group_mask(data,~seen)
    return slices


def cosine_rows(data):
    out = np.empty(len(data.manifest),dtype=np.float32)
    for start in range(0,len(out),4096):
        a,b = data.text[start:start+4096],data.image[start:start+4096]
        out[start:start+len(a)] = np.sum(a*b,axis=1)/(np.linalg.norm(a,axis=1)*np.linalg.norm(b,axis=1))
    return np.clip(out,-1,1)


def prediction_frame(data, scores):
    """Attach row-aligned scores to pair IDs before any reordering or saving."""
    scores = np.asarray(scores)
    require(scores.shape==(len(data.manifest),) and np.isfinite(scores).all(),'Invalid score vector')
    return pd.DataFrame({'pair_id':data.manifest.pair_id.to_numpy(),'score':scores})


def evaluate_predictions(data, predictions, threshold, slices=None, *, final_test=False):
    """Evaluate continuous label-1 scores; threshold is fixed by caller.

    Join by pair_id, never by prediction file order. No fitting occurs here.
    Test guard is a workflow reminder, not an access-control mechanism.
    """
    require(data.name!='test' or final_test,'Test reserved: freeze model/protocol first')
    require(np.isfinite(threshold),'Threshold must be finite')
    require({'pair_id','score'}.issubset(predictions.columns),'Missing prediction columns')
    require(predictions.pair_id.is_unique and set(predictions.pair_id)==set(data.manifest.pair_id),
            'Prediction IDs must match manifest exactly')
    score = predictions.set_index('pair_id').loc[data.manifest.pair_id,'score'].to_numpy(dtype=float)
    require(np.isfinite(score).all(),'Nonfinite score')
    pred = (score>=threshold).astype(int)
    y = data.labels
    p = data.pairs
    if slices is None:
        slices = evaluation_slices(data)
    rows=[]
    for name,mask in slices.items():
        mask = np.asarray(mask,dtype=bool)
        require(np.array_equal(mask,complete_group_mask(data,mask)),f'{name}: incomplete group mask')
        q = p[mask[p].all(axis=1)]
        row={'split':data.name,'slice':name,'n':int(mask.sum()),'caption_groups':len(q)}
        if len(q):
            delta = score[q[:,1]]-score[q[:,0]]
            row.update(accuracy=accuracy_score(y[mask],pred[mask]),
                macro_f1=f1_score(y[mask],pred[mask],labels=[0,1],average='macro',zero_division=0),
                balanced_accuracy=balanced_accuracy_score(y[mask],pred[mask]),
                roc_auc=roc_auc_score(y[mask],score[mask]),
                average_precision=average_precision_score(y[mask],score[mask]),
                paired_ranking_accuracy=float(((delta>0)+0.5*(delta==0)).mean()))
        rows.append(row)
    return pd.DataFrame(rows)


def fingerprint_bundle(root, protocol_path):
    """Hash exact prepared artifacts for cross-computer comparison."""
    root=Path(root)
    names=['data_report.json','label_mapping.json']
    for s in SPLITS:
        names += [f'{s}_annotations.csv',f'features/{s}_manifest.csv',
                  f'features/{s}_text.npy',f'features/{s}_image.npy']
    result={n:sha256_file(root/n) for n in names}
    result['evaluation_protocol.json']=sha256_file(protocol_path)
    return result
