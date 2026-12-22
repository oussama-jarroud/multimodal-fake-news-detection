"""Read-only CLIP text compatibility check on pristine training captions."""
import csv
import json
import random
import sys
from pathlib import Path

import numpy as np
from clip_api import load_encoder


def main():
    root = Path(__file__).resolve().parents[1]
    if len(sys.argv) > 1:
        folder = Path(sys.argv[1])
    else:
        folders = [p.parent for p in root.rglob('train_manifest.csv')
                   if p.with_name('train_text.npy').is_file()]
        if len(folders) != 1:
            raise SystemExit(f'Found {len(folders)} matching folders. Pass the features folder as an argument. {folders}')
        folder = folders[0]
    saved = np.load(folder / 'train_text.npy', mmap_mode='r', allow_pickle=False)
    captions = {}
    with (folder / 'train_manifest.csv').open(encoding='utf-8-sig', newline='') as f:
        rows = csv.DictReader(f)
        for pos, row in enumerate(rows):
            idx = int(row['feature_row'])
            if idx != pos:
                raise ValueError('Check manifest row alignment with Notebook 03.')
            if row['label'] == '0' and row['text'].strip():
                captions.setdefault(row['text'], idx)
    if saved.shape != (pos+1, 512) or len(captions)<32:
        raise ValueError('Expected aligned 512-dimensional training features and 32 distinct captions.')
    sample = random.Random(42).sample(list(captions), 32)
    torch, processor, model = load_encoder()
    scores = []
    with torch.inference_mode():
        for start in range(0,32,8):
            texts = sample[start:start+8]
            batch = processor(text=texts, padding=True, truncation=True,
                              max_length=model.config.text_config.max_position_embeddings,
                              return_tensors='pt')
            local = model.get_text_features(**batch).float()
            original = torch.tensor(saved[[captions[t] for t in texts]], dtype=torch.float32)
            scores.extend(torch.nn.functional.cosine_similarity(local, original).tolist())
    if not np.isfinite(scores).all():
        raise ValueError('Non-finite scores')
    print(json.dumps(dict(sample_size=len(scores), minimum=min(scores), mean=float(np.mean(scores)),
                          passed=sum(v>=.999 for v in scores), threshold=.999,
                          text_sample_passed=min(scores)>=.999, image_checked=False), indent=2))


if __name__ == '__main__':
    main()
