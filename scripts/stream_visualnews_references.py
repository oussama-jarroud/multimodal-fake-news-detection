"""Recover a few original VisualNews photos for the CLIP reference check.

The VisualNews archive is one sequential ~98 GB tar. Instead of looking for
specific images (which may lie tens of GB deep), this script streams the
archive from the start and keeps the first images that belong to distinct
pristine NewsCLIPpings training rows. A few hundred MB is usually enough.

    python scripts/stream_visualnews_references.py --count 6
"""

import argparse
import csv
import io
import tarfile
from pathlib import Path, PurePosixPath

import requests
from PIL import Image

URL = 'https://www.cs.rice.edu/~vo9/visualnews/origin.tar'


def normalize(path):
    path = path.replace('\\', '/')
    while path.startswith('./'):
        path = path[2:]
    return path


def pristine_paths(manifest):
    rows = {}
    with manifest.open(encoding='utf-8-sig', newline='') as f:
        for row in csv.DictReader(f):
            path = normalize(row.get('visualnews_image_path') or '')
            if row['label'] == '0' and path and row['text'].strip():
                rows.setdefault(path, row)
    return rows


def safe_relative(path):
    pure = PurePosixPath(path)
    return not pure.is_absolute() and '..' not in pure.parts and len(pure.parts) >= 2


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--manifest', type=Path, default=Path('data/newsclippings_prepared/features/train_manifest.csv'))
    parser.add_argument('--out', type=Path, default=Path('data/visualnews'))
    parser.add_argument('--count', type=int, default=6)
    parser.add_argument('--max-mb', type=float, default=500)
    parser.add_argument('--url', default=URL)
    args = parser.parse_args()

    wanted = pristine_paths(args.manifest)
    print(f'{len(wanted):,} pristine training image paths to match', flush=True)
    out = args.out.resolve()
    ids, texts, found = set(), set(), []
    scanned = entries = 0

    with requests.get(args.url, stream=True, timeout=(30, 300)) as response:
        response.raise_for_status()
        response.raw.decode_content = True
        archive = tarfile.open(fileobj=response.raw, mode='r|')
        try:
            for member in archive:
                if not member.isfile():
                    continue
                entries += 1
                scanned += member.size
                if scanned > args.max_mb * 1024**2:
                    print(f'Stopped at the --max-mb limit ({args.max_mb} MB).')
                    break
                if entries % 500 == 0:
                    print(f'  {entries:,} entries, {scanned / 1024**2:.0f} MB, {len(found)} found', flush=True)
                path = normalize(member.name)
                path = path.removeprefix('origin/')
                row = wanted.get(path)
                if row is None or row['image_id'] in ids or row['text'] in texts or not safe_relative(path):
                    continue
                data = archive.extractfile(member).read()
                if not data.startswith(b'\xff\xd8'):
                    print(f'  skip (not JPEG): {path}')
                    continue
                try:
                    with Image.open(io.BytesIO(data)) as im:
                        im.verify()
                except Exception as exc:  # unreadable image
                    print(f'  skip (unreadable {exc}): {path}')
                    continue
                destination = (out / path).resolve()
                if not destination.is_relative_to(out):
                    continue
                destination.parent.mkdir(parents=True, exist_ok=True)
                destination.write_bytes(data)
                ids.add(row['image_id'])
                texts.add(row['text'])
                found.append((row['pair_id'], path))
                print(f'FOUND {row["pair_id"]:>12}  {path}  ({len(data):,} bytes)', flush=True)
                if len(found) >= args.count:
                    break
        finally:
            archive.close()

    print(f'\nScanned {entries:,} entries / {scanned / 1024**2:.0f} MB; recovered {len(found)} references into {args.out}')
    if len(found) < 3:
        raise SystemExit('Fewer than 3 references found. Increase --max-mb.')


if __name__ == '__main__':
    main()
