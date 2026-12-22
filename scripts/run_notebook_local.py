"""Run Notebook 09 or 10 on this machine instead of Kaggle.

Builds a Kaggle-like input folder (one copy of every file, linked rather than
copied), sets TASK, executes the notebook and copies its run folder into
results/nbXX/<run_id>/ together with the executed notebook.

    python scripts/run_notebook_local.py 09 --task external \
        --extra data/external/clip_input data/external/verite_input
    python scripts/run_notebook_local.py 10 --extra data/external/clip_input data/external/queries
"""

import argparse
import json
import os
import shutil
from pathlib import Path

import nbformat
from nbconvert.preprocessors import ExecutePreprocessor

ROOT = Path(__file__).resolve().parents[1]
NOTEBOOKS = {'09': 'notebooks/09_Frozen_Test_and_External_Evaluation.ipynb',
             '10': 'notebooks/10_Verified_Image_Caption_Inference.ipynb'}
NB08 = 'results/nb08/8f88409a69f0'
DEVELOPMENT = [
    'src/research_data.py',
    'data/newsclippings_prepared/train_annotations.csv',
    'data/newsclippings_prepared/val_annotations.csv',
    *[f'data/newsclippings_prepared/features/{s}_{k}' for s in ('train', 'val')
      for k in ('text.npy', 'image.npy', 'manifest.csv')],
    'data/newsclippings_quality/evaluation_protocol.json',
    'data/newsclippings_handoff/dataset_fingerprints.json',
    'data/newsclippings_handoff/val_slice_membership.csv',
    'data/newsclippings_handoff/validation_baseline_check.csv',
]
TEST = ['data/newsclippings_prepared/test_annotations.csv',
        *[f'data/newsclippings_prepared/features/test_{k}' for k in ('text.npy', 'image.npy', 'manifest.csv')],
        'data/newsclippings_handoff/test_slice_membership.csv']


def link(source, dest):
    """Hard link (no extra disk space; paths resolve inside the input folder like on Kaggle)."""
    dest.parent.mkdir(parents=True, exist_ok=True)
    try:
        os.link(source.resolve(), dest)
    except OSError:
        shutil.copy2(source, dest)


def link_tree(source, target):
    """Mirror a directory file by file."""
    for path in source.rglob('*'):
        if path.is_file() and '__pycache__' not in path.parts:
            link(path, target / path.relative_to(source))


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('notebook', choices=NOTEBOOKS)
    parser.add_argument('--task', help="Notebook 09 TASK: 'check', 'official' or 'external'")
    parser.add_argument('--extra', type=Path, nargs='*', default=[], help='Extracted package folders to attach')
    parser.add_argument('--stage', type=Path, default=ROOT / 'data/local_runs')
    args = parser.parse_args()

    stage = args.stage.resolve()
    inputs, work = stage / f'input_{args.notebook}', stage / f'work_{args.notebook}'
    shutil.rmtree(inputs, ignore_errors=True)
    link_tree(ROOT / NB08, inputs / 'nb08')
    files = DEVELOPMENT + (TEST if args.task == 'official' else [])
    for name in files:
        link(ROOT / name, inputs / 'development' / Path(name).name)
    for i, folder in enumerate(args.extra):
        link_tree(folder.resolve(), inputs / f'extra_{i}_{folder.name}')

    notebook = nbformat.read(ROOT / NOTEBOOKS[args.notebook], as_version=4)
    if args.task:
        cell = next(c for c in notebook.cells if c.cell_type == 'code' and c.source.lstrip().startswith('TASK ='))
        cell.source = f'TASK = {args.task!r}'
    before = set((work / f'nb{args.notebook}').glob('*')) if (work / f'nb{args.notebook}').exists() else set()
    os.environ.update(NC_INPUT=str(inputs), NC_WORK=str(work))
    work.mkdir(parents=True, exist_ok=True)
    try:
        ExecutePreprocessor(timeout=3600, kernel_name='python3').preprocess(notebook, {'metadata': {'path': str(ROOT)}})
    finally:
        runs = sorted(set((work / f'nb{args.notebook}').glob('*')) - before)
        for run in runs:
            dest = ROOT / 'results' / f'nb{args.notebook}' / run.name
            shutil.copytree(run, dest)
            nbformat.write(notebook, dest / f'executed_{Path(NOTEBOOKS[args.notebook]).name}')
            marker = dest / f'nb{args.notebook}_complete.json'
            status = json.loads(marker.read_text())['mode'] if marker.exists() else 'INCOMPLETE'
            print(f'Saved {dest} ({status})')


if __name__ == '__main__':
    main()
