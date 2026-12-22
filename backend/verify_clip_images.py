"""Verify three pristine training photographs from VisualNews without extracting the archive."""
import csv, io, json, os, tarfile
from pathlib import Path
import requests
import numpy as np
from PIL import Image, ImageOps
from clip_api import load_encoder

ROOT = Path(__file__).resolve().parents[1]
folders = [p.parent for p in ROOT.rglob('train_manifest.csv') if p.with_name('train_image.npy').is_file()]
if len(folders)!=1:
    raise SystemExit(f'Expected one training feature folder. Found {folders}')
folder=folders[0]
vectors=np.load(folder/'train_image.npy', mmap_mode='r', allow_pickle=False)
wanted={'1462417','1464033','1463084'}
with (folder/'train_manifest.csv').open(encoding='utf-8-sig',newline='') as f:
    rows={'origin/'+r['visualnews_image_path'].removeprefix('./'):r for r in csv.DictReader(f)
          if r['label']=='0' and r['image_id'] in wanted and r['caption_id']==r['image_id']}
if len(rows)!=3:
    raise SystemExit('Check the training manifest version.')
size=12*1024**2
url='https://www.cs.rice.edu/~vo9/visualnews/origin.tar'
print('Reading the first 12 MiB of VisualNews...')
with requests.get(url,headers={'Range':f'bytes=0-{size-1}','Accept-Encoding':'identity'},stream=True,timeout=90) as resp:
    if resp.status_code!=206 or not resp.headers.get('Content-Range','').startswith(f'bytes 0-{size-1}/'):
        raise SystemExit('Partial download unavailable. Stopped to avoid the full archive.')
    buf=io.BytesIO(resp.raw.read(size))
pictures=[]
refs=[]
with tarfile.open(fileobj=buf,mode='r:') as archive:
    for item in archive:
        if item.name in rows and item.isfile():
            row=rows.pop(item.name)
            with Image.open(io.BytesIO(archive.extractfile(item).read())) as im:
                pictures.append(ImageOps.exif_transpose(im).convert('RGB'))
            refs.append(row)
        if not rows: break
if rows: raise SystemExit('Missing reference photos.')
torch,processor,model=load_encoder()
with torch.inference_mode():
    inputs=processor(images=pictures,return_tensors='pt')
    fresh=model.get_image_features(**inputs).float()
    old=torch.tensor(vectors[[int(r['feature_row']) for r in refs]],dtype=torch.float32)
    scores=torch.nn.functional.cosine_similarity(fresh,old).tolist()
print(json.dumps(dict(image_cosine={r['image_id']:v for r,v in zip(refs,scores)},
    minimum=min(scores),threshold=0.999,image_sample_passed=all(v>=0.999 for v in scores)),indent=2))
