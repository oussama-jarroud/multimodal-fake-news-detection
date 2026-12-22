"""Build the two private Kaggle dataset ZIPs for Notebook 09's external task."""

import argparse
import csv
import hashlib
import io
import json
import shutil
import tempfile
import zipfile
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import requests
from PIL import Image, ImageOps


RELEASE = 'https://zenodo.org/records/10474450/files/VERITE.zip'
SHA256 = '22fa0203ba0d566051c3d732bb72820c2962ee88ff479410919637c27bbdab08'
LABELS = {'true': 0, 'miscaptioned': 1, 'out-of-context': 1}
# Revised before any external score was computed: text reproduces stored vectors to >=0.99999,
# while the archive's image files differ slightly from the versions NewsCLIPpings encoded
# (observed 0.974-0.999 with identical preprocessing), so images use 0.97 plus an identity check.
MIN_COSINE = {'text': 0.999, 'image': 0.97}


def write_csv(path, fields, rows):
    with path.open('w', encoding='utf-8', newline='') as f:
        writer = csv.DictWriter(f, fieldnames=fields, extrasaction='ignore')
        writer.writeheader()
        writer.writerows(rows)


def photo(path):
    with Image.open(path) as im:
        return ImageOps.exif_transpose(im).convert('RGB')


def pristine(features):
    with (features / 'train_manifest.csv').open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            if (row['label'] == '0' and row['text'].strip() and row['image_id']
                    and row['visualnews_image_path'].strip()):
                yield row


def select(args):
    rows, ids, texts = [], set(), set()
    root = args.visualnews.resolve() if args.command == 'clip' else None
    for row in pristine(args.dev / 'features'):
        if row['image_id'] in ids or row['text'] in texts:
            continue
        if root:
            path = (root / row['visualnews_image_path']).resolve()
            if not path.is_relative_to(root) or not path.is_file():
                continue
            row['source'] = path
        rows.append(row)
        ids.add(row['image_id'])
        texts.add(row['text'])
        if len(rows) == args.count:
            return rows
    raise ValueError(f'Found only {len(rows)} of {args.count} references. Check VisualNews paths against candidates.csv.')


def clip(args, stage):
    rows = select(args)
    for i, row in enumerate(rows):
        row['image_path'] = f'images/ref_{i}{row["source"].suffix}'
        shutil.copyfile(row['source'], stage / row['image_path'])
    write_csv(stage / 'clip_references.csv', ['pair_id', 'image_path'], rows)

    import numpy as np
    import torch
    from transformers import CLIPModel, CLIPProcessor

    local = stage / 'clip_local'
    processor = CLIPProcessor.from_pretrained(args.model, use_fast=False)
    processor.save_pretrained(local)
    CLIPModel.from_pretrained(args.model).save_pretrained(local, safe_serialization=True)
    # Verify the exported package offline with Notebook 09's preprocessing.
    processor = CLIPProcessor.from_pretrained(local, local_files_only=True, use_fast=False)
    model = CLIPModel.from_pretrained(local, local_files_only=True, use_safetensors=True).eval()
    inputs = processor(text=[r['text'] for r in rows], images=[photo(stage / r['image_path']) for r in rows],
                       padding=True, truncation=True, return_tensors='pt',
                       max_length=model.config.text_config.max_position_embeddings)
    with torch.inference_mode():
        encoded = model(**inputs, return_dict=True)
    passed = True
    for kind in ('text', 'image'):
        stored = np.load(args.dev / 'features' / f'train_{kind}.npy', mmap_mode='r')
        target = stored[[int(r['feature_row']) for r in rows]]
        fresh = getattr(encoded, kind + '_embeds').float().numpy()
        if fresh.shape != target.shape or fresh.shape[1] != 512:
            raise ValueError(f'Wrong {kind} embedding dimensions: {fresh.shape} vs {target.shape}')
        scores = (fresh * target).sum(1) / (np.linalg.norm(fresh, axis=1) * np.linalg.norm(target, axis=1))
        for r, score in zip(rows, scores):
            print(f'{r["pair_id"]} {kind} cosine: {score:.7f}')
        passed &= bool(np.isfinite(scores).all() and scores.min() >= MIN_COSINE[kind])
        if kind == 'image':
            # Identity: each fresh photo must be closest to its own stored vector among all train images.
            unit = fresh / np.linalg.norm(fresh, axis=1, keepdims=True)
            nearest = np.asarray(stored)[(unit @ np.asarray(stored).T).argmax(1)]
            identity = np.all(np.isclose(nearest, target, atol=1e-6), axis=1)
            print('image nearest-neighbour identity:', identity.tolist())
            passed &= bool(identity.all())
    if not passed:
        raise ValueError('Encoder check failed. Check original photos, model, captions and preprocessing.')


def release(out):
    path = out / 'VERITE.zip'
    if path.exists():
        data = path.read_bytes()
    else:
        response = requests.get(RELEASE, timeout=60)
        response.raise_for_status()
        data = response.content
    if hashlib.sha256(data).hexdigest() != SHA256:
        raise ValueError(f'Unexpected release checksum. Check {path} against {RELEASE}.')
    if not path.exists():
        path.write_bytes(data)
    with zipfile.ZipFile(path) as archive:
        def read(name):
            return list(csv.DictReader(io.StringIO(archive.read('VERITE/' + name).decode('utf-8-sig'))))

        rows = read('VERITE.csv')
        articles = {r['id']: r for r in read('VERITE_articles.csv')}
    urls = {}
    for row in rows:
        row['example_id'] = 'verite_' + row['']  # preserve the published row index across retries
        kind, article = Path(row['image_path']).stem.split('_')
        urls[row['image_path']] = articles[article][kind + '_url']
    return rows, urls


def verite(args, stage):
    rows, urls = release(args.out)
    cache = args.out / 'verite_cache'
    (cache / 'images').mkdir(parents=True, exist_ok=True)

    def obtain(name):
        path = cache / name
        try:
            if path.is_file():
                photo(path)
            elif args.download:
                with requests.get(urls[name], timeout=(8, 20), stream=True) as response:
                    response.raise_for_status()
                    data = bytearray()
                    for block in response.iter_content(65536):
                        data.extend(block)
                        if len(data) > 32 * 1024**2:
                            raise ValueError('Image exceeds 32 MiB')
                photo(io.BytesIO(data))
                path.write_bytes(data)
            else:
                return 'Missing locally; use --download'
            shutil.copyfile(path, stage / name)
        except (requests.RequestException, OSError, ValueError, Image.DecompressionBombError) as e:
            return str(e)

    print(f'{len(rows)} examples, {len(urls)} distinct image paths', flush=True)
    with ThreadPoolExecutor(max_workers=4) as pool:
        errors = dict(zip(urls, pool.map(obtain, urls)))
    included = [r for r in rows if not errors[r['image_path']]]
    counts = Counter(r['label'] for r in included)
    totals = Counter(r['label'] for r in rows)
    coverage = {k: dict(release=n, included=counts[k], missing=n-counts[k]) for k, n in totals.items()}
    print(json.dumps(coverage, indent=2))
    report = args.out / 'verite_coverage.json'
    report.write_text(json.dumps(coverage, indent=2))
    write_csv(args.out / 'missing_images.csv', ['image_path', 'url', 'error'],
              (dict(image_path=k, url=urls[k], error=v) for k, v in errors.items() if v))
    if len(included) != len(rows) and not args.allow_partial:
        raise ValueError('Incomplete coverage. See missing_images.csv. Retry --download or explicitly use --allow-partial.')
    if set(counts) != set(LABELS):
        raise ValueError('Need examples from all three release categories.')
    if len({r['example_id'] for r in included}) != len(included) or any(not r['caption'].strip() for r in included):
        raise ValueError('Duplicate example ID or blank caption.')
    write_csv(stage / 'verite_examples.csv', ['example_id', 'image_path', 'caption', 'label'], included)
    (stage / 'verite_labels.json').write_text(json.dumps(LABELS, indent=2))
    shutil.copyfile(report, stage / report.name)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=Path('data/external'))
    commands = parser.add_subparsers(dest='command', required=True)
    for name, count in [('candidates', 30), ('clip', 3)]:
        cmd = commands.add_parser(name)
        cmd.add_argument('--dev', type=Path, default=Path('data/newsclippings_prepared'))
        cmd.add_argument('--count', type=int, default=count)
    cmd.add_argument('--visualnews', type=Path, required=True, help='Root containing guardian/, bbc/, etc.')
    cmd.add_argument('--model', default='openai/clip-vit-base-patch32', help='Hugging Face ID or local directory')
    cmd = commands.add_parser('verite')
    cmd.add_argument('--download', action='store_true', help='Fetch missing images from release URLs')
    cmd.add_argument('--allow-partial', action='store_true', help='Package available examples with coverage report')
    args = parser.parse_args()
    args.out.mkdir(parents=True, exist_ok=True)
    if args.command != 'verite' and args.count < 3:
        parser.error('At least three references are required.')
    if args.command == 'candidates':
        path = args.out / 'candidates.csv'
        write_csv(path, ['pair_id', 'image_id', 'visualnews_image_path', 'text'], select(args))
        print(path)
        return
    if args.command == 'clip' and not args.visualnews.is_dir():
        parser.error('Provide an existing --visualnews directory.')
    with tempfile.TemporaryDirectory(dir=args.out) as tmp:
        stage = Path(tmp) / 'package'
        (stage / 'images').mkdir(parents=True)
        if args.command == 'clip':
            clip(args, stage)
        else:
            verite(args, stage)
        archive = Path(shutil.make_archive(str(stage), 'zip', stage))
        dest = args.out / f'{args.command}_input.zip'
        archive.replace(dest)
        print(f'Ready for Kaggle: {dest}')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError) as error:
        raise SystemExit(str(error)) from error
