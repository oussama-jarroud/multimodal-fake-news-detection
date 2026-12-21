"""Portable classifier for aligned, unit-length CLIP features. Only numpy and torch required."""
from pathlib import Path
import json
import numpy as np
import torch
from torch import nn
from torch.nn import functional as F

ARCH = {
    'concat04':    ('concat',   [512, 128], [0.3, 0.2]),
    'compact':     ('concat',   [64],       [0.3]),
    'compact_rank':('concat',   [64],       [0.3]),
    'relation':    ('relation', [64],       [0.3]),
    'image':       ('image',    [256, 64],  [0.3, 0.0]),
}

class Head(nn.Module):
    def __init__(self, name):
        super().__init__()
        self.kind, hidden, dropout = ARCH[name]
        width = {'image':512, 'concat':1024, 'relation':1025}[self.kind]
        layers = []
        for size, rate in zip(hidden, dropout):
            layers += [nn.Linear(width, size), nn.ReLU(), nn.Dropout(rate)]
            width = size
        self.layers = nn.Sequential(*layers, nn.Linear(width, 1))

    def forward(self, t, v):
        if self.kind == 'image':
            x = v
        elif self.kind == 'relation':
            cosine = F.cosine_similarity(t, v, dim=-1).unsqueeze(-1)
            x = torch.cat([t * v, (t - v).abs(), cosine], dim=-1)
        else:
            x = torch.cat([t, v], dim=-1)
        return self.layers(x).squeeze(-1)

def load_model(path, device='cpu'):
    state = torch.load(path, map_location='cpu', weights_only=True)
    model = Head(state['model'])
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
