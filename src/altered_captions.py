"""Altered-caption negatives: same photo, one name/place/date/number swapped.

The replacement comes from another caption of the SAME split and, where possible,
follows the same preceding word and has the same shape, so the edit reads naturally.

    python src/altered_captions.py val train      # writes data/altered_captions/
"""
from collections import defaultdict
from pathlib import Path
import re
import sys
import time

import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'data/altered_captions'
TIME = {'January','February','March','April','May','June','July','August','September','October','November','December',
        'Jan','Feb','Aug','Sept','Oct','Nov','Dec','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'}
FUNCTION = {'The','A','An','In','On','At','Mr','Mrs','Ms','Dr','Sir','It','He','She','They','I','This','That','His','Her',
            'But','And','For','From','With','Some','We','Many','One','There','These','Our','As','By','To','Of'}


def spans(caption):
    """Yield (start, end, key): key = (kind, token count or digit count, previous word)."""
    words, i, found = caption.split(), 0, []
    while i < len(words):
        w = words[i]
        before = words[i-1].lower() if i else '<s>'
        if re.fullmatch(r'\d{1,4}', w):
            found.append((i, i+1, ('number', len(w), before))); i += 1
        elif w in TIME:
            found.append((i, i+1, ('month' if w[:3] in 'JanFebMarAprMayJunJulAugSepOctNovDec' else 'day', 1, before))); i += 1
        elif re.fullmatch(r'[A-Z][A-Za-z]+', w) and w not in FUNCTION:
            j = i+1
            while j < len(words) and re.fullmatch(r'[A-Z][A-Za-z]+', words[j]) and words[j] not in TIME | FUNCTION:
                j += 1
            if i or j-i >= 2:           # a single capitalised first word may be an ordinary word
                found.append((i, j, ('name', j-i, before)))
            i = j
        else:
            i += 1
    return found


def alter(captions, seed):
    rng = np.random.default_rng(seed)
    pool = defaultdict(list)
    for c in dict.fromkeys(captions):
        w = c.split()
        for a, b, key in spans(c):
            pool[key].append(' '.join(w[a:b]))
    out, kinds = [], []
    for c in captions:
        w, options = c.split(), spans(c)
        result = None
        for k in rng.permutation(len(options)):
            a, b, key = options[k]
            original = ' '.join(w[a:b])
            for candidate in rng.choice(pool[key], size=8):
                if candidate != original and not set(candidate.split()) & set(w):
                    result = ' '.join(w[:a]+[str(candidate)]+w[b:]); break
            if result:
                kinds.append(key[0]); break
        out.append(result or '')
        if not result:
            kinds.append('')
    return out, kinds


def encode(captions, batch=64):
    import torch
    from transformers import CLIPModel, CLIPProcessor
    folder = ROOT/'data/external/clip_input/clip_local'
    model = CLIPModel.from_pretrained(folder, local_files_only=True).eval()
    tok = CLIPProcessor.from_pretrained(folder, local_files_only=True, use_fast=False).tokenizer
    order = np.argsort([len(c) for c in captions]); out = np.empty((len(captions), 512), np.float32); t0 = time.time()
    with torch.inference_mode():
        for s in range(0, len(order), batch):
            ix = order[s:s+batch]
            x = tok([captions[i] for i in ix], return_tensors='pt', padding=True, truncation=True, max_length=77)
            z = model.text_projection(model.text_model(**x).pooler_output)
            out[ix] = torch.nn.functional.normalize(z, dim=1).numpy()
            if s//batch % 50 == 0: print(f'  {s}/{len(order)} {time.time()-t0:.0f}s', flush=True)
    return out


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for split in sys.argv[1:]:
        m = pd.read_csv(ROOT/f'data/newsclippings_prepared/features/{split}_manifest.csv')
        m = m[m.label.eq(0)].reset_index(drop=True)
        text, kinds = alter(m.text.tolist(), {'train':101, 'val':202}[split])
        t = pd.DataFrame(dict(caption_id=m.caption_id, pristine_row=m.feature_row, kind=kinds, original=m.text, altered=text))
        t = t[t.altered.ne('')].reset_index(drop=True)
        print(split, 'altered', len(t), 'of', len(m), t.kind.value_counts().to_dict())
        # Sanity: originals re-encoded by the same code must reproduce the stored vectors.
        stored = np.load(ROOT/f'data/newsclippings_prepared/features/{split}_text.npy', mmap_mode='r')
        check = t.iloc[:64]; c = (encode(check.original.tolist())*stored[check.pristine_row]).sum(1)
        assert c.min() > .999, c.min()
        np.save(OUT/f'{split}_text.npy', encode(t.altered.tolist())); t.to_csv(OUT/f'{split}.csv', index=False)
        print(split, 'saved; encoder check min cosine', c.min())
