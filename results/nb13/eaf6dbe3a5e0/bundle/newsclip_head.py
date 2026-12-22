"""Portable Adapter-Large classifier for aligned, unit-length CLIP features. Only numpy and torch required.

The vector length is stored in the checkpoint (768 for CLIP ViT-L/14). Same interface as the Relation and Adapter-Base bundles: load_bundle(folder) and score(model, text, image).
"""
from pathlib import Path
import json
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F


class AdapterHead(nn.Module):
    """Learned projection per modality, then product, difference, new and original cosine."""
    def __init__(self, dim=768, width=256, hidden=128, dropout=0.5):
        super().__init__()
        self.dim = dim
        self.text, self.image = nn.Linear(dim, width), nn.Linear(dim, width)
        self.drop = nn.Dropout(dropout)
        self.layers = nn.Sequential(nn.BatchNorm1d(2*width+2), nn.Linear(2*width+2, hidden), nn.ReLU(),
                                    nn.Dropout(dropout), nn.Linear(hidden, 1))

    def forward(self, t, v):
        scale = self.dim**0.5                                # unit vectors -> coordinates of order 1
        a = F.normalize(self.text(self.drop(t)*scale), dim=-1)
        b = F.normalize(self.image(self.drop(v)*scale), dim=-1)
        x = torch.cat([a*b, (a-b).abs(), (a*b).sum(-1, keepdim=True), (t*v).sum(-1, keepdim=True)], -1)
        return self.layers(x).squeeze(-1)


ARCH = {'adapter': AdapterHead}


def load_model(path, device='cpu'):
    state = torch.load(path, map_location='cpu', weights_only=True)
    model = ARCH[state['architecture']](state['dim'])
    model.load_state_dict(state['weights'])
    return model.to(device).eval(), state


@torch.inference_mode()
def score(model, text, image):
    if text.ndim != 2 or text.shape != image.shape or not len(text) or (model is not None and text.shape[1] != model.dim):
        raise ValueError('Supply two aligned nonempty float32 arrays with the vector length this model expects.')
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
