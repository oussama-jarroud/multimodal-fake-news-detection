"""Confirm that this installation reproduces the expected scores. Run inside the hand-off package."""
from pathlib import Path
import csv
import sys

from predict import MismatchDetector

HERE = Path(__file__).resolve().parent
TOLERANCE = 0.05        # scores can differ slightly between machines


def main():
    detector = MismatchDetector()
    print(f"Model loaded: {detector.spec['version']}")
    failed = 0
    with open(HERE/'examples/example_pairs.csv', newline='', encoding='utf-8') as f:
        for row in csv.DictReader(f):
            result = detector.predict(HERE/'examples'/row['image'], row['caption'])
            ok = abs(result['mismatch_logit']-float(row['expected_score'])) <= TOLERANCE and result['answer'] == row['expected_answer']
            failed += not ok
            print(f"{'ok  ' if ok else 'FAIL'} {row['image']}  {result['answer']:<12} score {result['mismatch_logit']:+.3f} (expected {row['expected_score']})  {row['caption'][:50]}")
    print('ALL CHECKS PASSED' if not failed else f'{failed} CHECK(S) FAILED: compare your package versions with requirements.txt')
    return int(failed > 0)


if __name__ == '__main__':
    sys.exit(main())
