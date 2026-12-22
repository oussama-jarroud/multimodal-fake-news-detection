import sys, unittest
from pathlib import Path
import numpy as np
import pandas as pd
sys.path.insert(0, str(Path(__file__).resolve().parents[1]/'src'))
import large_clip_data as lc
import research_data as rd


def data():
    # three caption groups; label 1 rows use another photo
    m = pd.DataFrame(dict(caption_id=[1, 1, 2, 2, 3, 3], image_id=[1, 7, 8, 2, 3, 9], label=[0, 1, 1, 0, 0, 1], pair_id=list('abcdef'),
                          source_dataset=[0, 0, 1, 1, 2, 2], caption_source=['bbc', 'bbc', 'guardian', 'guardian', 'guardian', 'guardian'],
                          image_source=['bbc', 'guardian', 'bbc', 'guardian', 'guardian', 'usa_today']))
    x = np.zeros((6, 2), np.float32); x[:, 0] = 1
    return rd.SplitData('val', x, x, m)


def coded(ids):                                               # vector direction encodes the ID
    a = np.asarray(ids)/10; return np.stack([np.cos(a), np.sin(a)], 1).astype(np.float16)


class LargeClipDataTest(unittest.TestCase):
    def test_vectors_follow_ids(self):
        images, captions = np.array([9, 2, 7, 3, 1, 8]), np.array([3, 1, 2])
        d = lc.replace_vectors(data(), images, coded(images), captions, coded(captions))
        np.testing.assert_allclose(np.arctan2(d.image[:, 1], d.image[:, 0])*10, d.manifest.image_id, atol=.01)
        np.testing.assert_allclose(np.arctan2(d.text[:, 1], d.text[:, 0])*10, d.manifest.caption_id, atol=.01)
        np.testing.assert_allclose(np.linalg.norm(d.image, axis=1), 1, atol=1e-6); self.assertEqual(d.image.dtype, np.float32)

    def test_missing_photo_drops_whole_group(self):
        images, captions = np.array([2, 7, 3, 1, 9]), np.array([1, 2, 3])     # photo 8 is missing
        d = lc.replace_vectors(data(), images, coded(images), captions, coded(captions))
        self.assertEqual(d.manifest.pair_id.tolist(), list('abef')); self.assertEqual(d.pairs.shape, (2, 2))

    def test_repeated_id_is_rejected(self):
        with self.assertRaises(ValueError): lc.replace_vectors(data(), np.array([1, 1]), coded([1, 1]), np.array([1]), coded([1]))

    def test_withheld(self):
        m = data().manifest
        allowed, evaluate = lc.withheld(m, 'pub-bbc')
        self.assertEqual(allowed.tolist(), [False]*4+[True]*2)                 # group 2 only has a bbc replacement photo
        self.assertEqual(evaluate.tolist(), [True]*2+[False]*4)
        allowed, evaluate = lc.withheld(m, '1')
        self.assertEqual(evaluate.tolist(), [False]*2+[True]*2+[False]*2); self.assertTrue((allowed == ~evaluate).all())
        with self.assertRaises(ValueError): lc.withheld(m, 'pub-cnn')

    def test_fit_names(self):
        self.assertEqual(lc.fit_name('A2:42'), 'A2_42_none_none')
        self.assertEqual(lc.fit_name('A2:42:none:pub-bbc:l14'), 'A2_42_none_pub-bbc_l14')


if __name__ == '__main__': unittest.main()
