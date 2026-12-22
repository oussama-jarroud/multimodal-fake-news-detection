"""Build the self-contained package for the web developer.

    python scripts/build_handoff.py                 # Adapter-Large -> handoff/image-caption-checker.zip
    python scripts/build_handoff.py --model base    # Adapter-Base  -> handoff/image-caption-checker-light.zip

The package holds a CLIP model and copyrighted example photos: send it privately, never commit it.
"""
from pathlib import Path
import argparse
import csv
import os
import shutil
import subprocess
import sys
import zipfile

from predict import BUNDLES, CLIP, MismatchDetector, ROOT

NAMES = {'large': 'image-caption-checker', 'base': 'image-caption-checker-light'}
CLIPS = {'large': ROOT/'data/external/clip_large', 'base': CLIP}
QUERIES = ROOT/'data/external/queries'
EXAMPLES = ('photo1_own_caption', 'photo1_swapped_caption', 'photo3_own_caption', 'photo3_swapped_caption', 'photo5_own_caption', 'photo5_swapped_caption')
REQUIREMENTS = """# Python 3.11 or newer. CPU is enough.
torch>=2.6
transformers>=4.50,<5
safetensors>=0.4
numpy>=2.1,<3
Pillow>=10,<13
"""


def place(source, target):
    """Hard link when possible, so the CLIP file does not take disk space twice."""
    target.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.link(source, target)
    except OSError:
        shutil.copy2(source, target)


def build(model):
    out = ROOT/'handoff'/NAMES[model]
    if out.exists():
        shutil.rmtree(out)
    for name in ('freeze.json', 'newsclip_head.py', 'neural.pt'):
        (out/'model').mkdir(parents=True, exist_ok=True)
        shutil.copyfile(BUNDLES[model]/name, out/'model'/name)
    for path in CLIPS[model].iterdir():
        if path.is_file():
            place(path, out/'clip'/path.name)
    shutil.copyfile(ROOT/'scripts/predict.py', out/'predict.py')
    shutil.copyfile(ROOT/'scripts/check_install.py', out/'check_install.py')
    shutil.copyfile(ROOT/'docs/WEB_APP_HANDOFF.md', out/'README.md')
    (out/'requirements.txt').write_text(REQUIREMENTS)

    # Expected scores come from the frozen model in the repository, not from the package itself.
    with open(QUERIES/'queries.csv', newline='', encoding='utf-8') as f:
        rows = [r for r in csv.DictReader(f) if r['example_id'] in EXAMPLES]
    detector = MismatchDetector(BUNDLES[model])
    (out/'examples').mkdir()
    with open(out/'examples/example_pairs.csv', 'w', newline='', encoding='utf-8') as f:
        w = csv.writer(f); w.writerow(['image', 'caption', 'expected_answer', 'expected_score'])
        for r in rows:
            source = QUERIES/r['image_path']; shutil.copyfile(source, out/'examples'/source.name)
            result = detector.predict(source, r['caption'])
            w.writerow([source.name, r['caption'], result['answer'], f"{result['mismatch_logit']:.4f}"])
    del detector

    subprocess.run([sys.executable, 'check_install.py'], cwd=out, check=True)
    for cache in out.rglob('__pycache__'):
        shutil.rmtree(cache)
    archive = out.parent/(out.name+'.zip')
    with zipfile.ZipFile(archive, 'w', zipfile.ZIP_STORED) as z:      # weights do not compress
        for path in sorted(out.rglob('*')):
            if path.is_file():
                z.write(path, Path(out.name)/path.relative_to(out))
    shutil.rmtree(out)                                                  # the ZIP is the deliverable
    print(f'Package: {archive.relative_to(ROOT)} ({archive.stat().st_size/1e9:.2f} GB)')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('--model', choices=NAMES, default='large')
    build(parser.parse_args().model)
