"""Score one or more image + caption pairs with a frozen model (Adapter-Large by default).

For the web application. Requires torch, numpy, transformers and Pillow; CPU is fine.

    python scripts/predict.py photo.jpg "Caption text"
    python scripts/predict.py photo.jpg "Caption text" --json

From Python:
    from predict import MismatchDetector
    detector = MismatchDetector()           # load once at startup
    detector.predict('photo.jpg', 'caption')

Models: Adapter-Large (best, CLIP ViT-L/14) and Adapter-Base (lighter, CLIP ViT-B/32).
In the hand-off package this file sits next to `model/` and `clip/` and uses them automatically.
The score is a mismatch logit, not a probability that the news is fake.
Show `answer` in the app: 'mismatch', 'no_mismatch' or 'uncertain' (score too close to the threshold).
`flagged` is the plain yes/no decision used in all reported results.
"""

import argparse
import importlib.util
import json
from pathlib import Path

import numpy as np
import torch
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parents[1]
PACKAGE = Path(__file__).resolve().parent                # hand-off layout: predict.py, model/, clip/
BUNDLES = {'large': ROOT/'results/nb13/eaf6dbe3a5e0/bundle',      # Adapter-Large
           'base': ROOT/'results/nb11/fa2a28937943/bundle',       # Adapter-Base
           'relation': ROOT/'results/nb08/8f88409a69f0/bundle'}   # first model, for comparison
PACKAGED = (PACKAGE/'model/freeze.json').is_file()
BUNDLE = PACKAGE/'model' if PACKAGED else BUNDLES['large']
CLIP = ROOT / 'data/external/clip_input/clip_local'      # ViT-B/32; Adapter-Large names its own folder
UNCERTAIN = {'fa2a28937943': 1.0}      # half-width around the threshold, chosen on validation; newer bundles store their own

MESSAGES = {'mismatch': 'Possible mismatch - check the original source',
            'no_mismatch': 'No mismatch flagged - context still needs verification',
            'uncertain': 'Uncertain - check the original source'}


class MismatchDetector:
    def __init__(self, bundle=BUNDLE, clip=None, device='cpu'):
        from transformers import CLIPModel, CLIPProcessor
        bundle = Path(bundle)
        # Load this bundle's own code, so several models can be used side by side.
        module = importlib.util.spec_from_file_location(f'newsclip_head_{bundle.resolve().parent.name}', bundle/'newsclip_head.py')
        head = importlib.util.module_from_spec(module)
        module.loader.exec_module(head)
        self.head = head
        self.spec, models = head.load_bundle(bundle, device)
        self.name = self.spec['primary']
        self.model = models[self.name]
        self.threshold = float(self.spec['thresholds'][self.name])
        self.uncertain = float(self.spec.get('uncertain_below', UNCERTAIN.get(self.spec['run_id'], 0.0)))
        self.device = device
        if clip is None:
            packaged = PACKAGED and bundle.resolve() == (PACKAGE/'model').resolve()
            clip = PACKAGE/'clip' if packaged else ROOT/self.spec['clip_folder'] if 'clip_folder' in self.spec else CLIP
        self.processor = CLIPProcessor.from_pretrained(str(clip), local_files_only=True, use_fast=False)
        self.clip = CLIPModel.from_pretrained(str(clip), local_files_only=True, use_safetensors=True).to(device).eval()

    @torch.inference_mode()
    def embed(self, images, captions):
        """Same preprocessing as Notebooks 09/10: EXIF transpose, RGB, CLIP processor, L2 norm."""
        pictures = []
        for image in images:
            if not isinstance(image, Image.Image):
                with Image.open(image) as im:
                    image = ImageOps.exif_transpose(im).convert('RGB')
            else:
                image = ImageOps.exif_transpose(image).convert('RGB')
            pictures.append(image)
        inputs = self.processor(text=list(captions), images=pictures, return_tensors='pt', padding=True,
                                truncation=True, max_length=self.clip.config.text_config.max_position_embeddings)
        out = self.clip(**inputs.to(self.device), return_dict=True)
        norm = torch.nn.functional.normalize
        return (norm(out.text_embeds.float(), dim=1).cpu().numpy(),
                norm(out.image_embeds.float(), dim=1).cpu().numpy())

    def predict_many(self, images, captions):
        text, image = self.embed(images, captions)
        logits = self.head.score(self.model, text, image)
        cosine = (text * image).sum(1)
        return [dict(model=self.name, run_id=self.spec['run_id'], input_mode='raw_image_caption',
                     mismatch_logit=float(z), threshold=self.threshold, flagged=bool(z >= self.threshold),
                     clip_cosine=float(c), answer=self.answer(z), message=MESSAGES[self.answer(z)])
                for z, c in zip(logits, cosine)]

    def answer(self, z):
        if abs(z - self.threshold) < self.uncertain:
            return 'uncertain'
        return 'mismatch' if z >= self.threshold else 'no_mismatch'

    def predict(self, image, caption):
        return self.predict_many([image], [caption])[0]


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('image', type=Path)
    parser.add_argument('caption')
    parser.add_argument('--clip', type=Path, help='CLIP folder; default: the one that matches the bundle')
    parser.add_argument('--bundle', type=Path, default=BUNDLE, help='Model folder; default: Adapter-Large')
    parser.add_argument('--json', action='store_true')
    args = parser.parse_args()
    result = MismatchDetector(args.bundle, args.clip).predict(args.image, args.caption)
    if args.json:
        print(json.dumps(result, indent=2))
    else:
        print(f"{result['message']}  (logit {result['mismatch_logit']:+.4f}, threshold {result['threshold']})")


if __name__ == '__main__':
    main()
