import unittest
import numpy as np
import pandas as pd
from src.research_data import (SplitData, pair_indices, paired_batches,
    complete_group_mask, evaluation_slices, prediction_frame, evaluate_predictions,
    vector_fingerprints)


def fixture(name='train'):
    m=pd.DataFrame({'caption_id':[10,20,10,20], 'image_id':[30,20,10,40],
        'label':[1,0,0,1], 'pair_id':['a','b','c','d'], 'source_dataset':[0,1,0,1],
        'caption_source':['A','B','A','B'], 'image_source':['A','B','A','C']})
    t=np.array([[1,0],[0,1],[1,0],[0,1]],dtype=np.float32)
    v=np.array([[0,1],[0,1],[1,0],[1,0]],dtype=np.float32)
    return SplitData(name,t,v,m)


class TestResearchData(unittest.TestCase):
    def test_pairs_and_batches(self):
        d=fixture(); np.testing.assert_array_equal(pair_indices(d.manifest),[[2,0],[1,3]])
        batches=list(paired_batches(d,1,42,0))
        np.testing.assert_array_equal(np.sort(np.concatenate(batches).ravel()),np.arange(4))
        for batch in batches:
            np.testing.assert_array_equal(d.labels[batch],[[0,1]])
        with self.assertRaises(ValueError): list(paired_batches(fixture('val')))
        with self.assertRaises(ValueError): pair_indices(d.manifest.iloc[:3])
    def test_group_slices(self):
        d=fixture(); np.testing.assert_array_equal(complete_group_mask(d,[True,True,True,False]),[True,False,True,False])
        s=evaluation_slices(d); np.testing.assert_array_equal(s['same_publisher_complete_pairs'],[True,False,True,False])
        fp={k:vector_fingerprints(d,k) for k in ('text','image')}
        s=evaluation_slices(d,{'text':{fp['text'][0]},'image':set()},fp)
        np.testing.assert_array_equal(s['exact_duplicate_excluded'],[False,True,False,True])
    def test_metrics_and_test_guard(self):
        d=fixture(); p=prediction_frame(d,[2,-2,-1,1]).iloc[::-1]
        r=evaluate_predictions(d,p,0).set_index('slice')
        self.assertEqual(r.loc['all','accuracy'],1)
        self.assertEqual(r.loc['all','paired_ranking_accuracy'],1)
        r=evaluate_predictions(d,prediction_frame(d,[0,0,0,0]),0).set_index('slice')
        self.assertEqual(r.loc['all','paired_ranking_accuracy'],.5)
        with self.assertRaises(ValueError): evaluate_predictions(d,p.iloc[:3],0)
        with self.assertRaises(ValueError): evaluate_predictions(fixture('test'),p,0)

if __name__=='__main__': unittest.main()
