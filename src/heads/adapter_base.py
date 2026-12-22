"""Portable Adapter-Base classifier for aligned, unit-length CLIP features. Only numpy and torch required.

Same interface as the Relation bundle: load_bundle(folder) and score(model, text, image).
"""
from pathlib import Path
import json
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


class RelationHead(nn.Module):
    """Relation model (Notebook 05): [t*v, |t-v|, cosine] -> 64 -> 1."""
    def __init__(self):
        super().__init__()
        self.layers = nn.Sequential(nn.Linear(1025, 64), nn.ReLU(), nn.Dropout(0.3), nn.Linear(64, 1))

    def forward(self, t, v):
        cosine = F.cosine_similarity(t, v, dim=-1).unsqueeze(-1)
        return self.layers(torch.cat([t*v, (t-v).abs(), cosine], -1)).squeeze(-1)


class AdapterHead(nn.Module):
    """Learned projection per modality, then product, difference, new and original cosine."""
    def __init__(self, width=256, hidden=128, dropout=0.5):
        super().__init__()
        self.text, self.image = nn.Linear(512, width), nn.Linear(512, width)
        self.drop = nn.Dropout(dropout)
        self.layers = nn.Sequential(nn.BatchNorm1d(2*width+2), nn.Linear(2*width+2, hidden), nn.ReLU(),
                                    nn.Dropout(dropout), nn.Linear(hidden, 1))

    def forward(self, t, v):
        scale = 512**0.5                                  # unit vectors -> coordinates of order 1
        a = F.normalize(self.text(self.drop(t)*scale), dim=-1)
        b = F.normalize(self.image(self.drop(v)*scale), dim=-1)
        x = torch.cat([a*b, (a-b).abs(), (a*b).sum(-1, keepdim=True), (t*v).sum(-1, keepdim=True)], -1)
        return self.layers(x).squeeze(-1)


ARCH = {'relation': RelationHead, 'adapter': AdapterHead}


def load_model(path, device='cpu'):
    state = torch.load(path, map_location='cpu', weights_only=True)
    model = ARCH[state['architecture']]()
    model.load_state_dict(state['weights'])
    return model.to(device).eval(), state


@torch.inference_mode()
def score(model, text, image):
    if text.ndim != 2 or text.shape != image.shape or text.shape[1] != 512 or not len(text):
        raise ValueError('Supply two aligned nonempty float32 [N,512] arrays.')
    for x in (text, image):
        if x.dtype != np.float32 or not np.allclose(np.linalg.norm(x, axis=1), 1, atol=1e-4):
            raise ValueError('Expected finite, L2-normalized float32 CLIP features.')
    if model is None:
        return -np.clip((text*image).sum(1) / (np.linalg.norm(text, axis=1)*np.linalg.norm(image, axis=1)), -1, 1)
    device = next(model.parameters()).device
    z = model(torch.tensor(text, device=device), torch.tensor(image, device=device))
    if not torch.isfinite(z).all():
        raise ValueError('Non-finite logits')
    return z.cpu().numpy()


def load_bundle(folder, device='cpu'):
    folder = Path(folder)
    spec = json.loads((folder/'freeze.json').read_text())
    model, state = load_model(folder/'neural.pt', device)
    if state['model'] != spec['neural'] or state['seed'] != spec['export_seed']:
        raise ValueError('Checkpoint does not match frozen spec.')
    return spec, {'cosine': None, spec['neural']: model}
