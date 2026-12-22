from pathlib import Path
from fastapi.testclient import TestClient
from clip_api import app

photo = Path(__file__).resolve().parents[1] / 'frontend/src/assets/photos/flood-street.jpg'
with TestClient(app) as client:
    with photo.open('rb') as f:
        result = client.post('/api/clip/inspect', files={'image':(photo.name,f,'image/jpeg')},
                             data={'caption':'People wade through a flooded street.'})
    result.raise_for_status()
    row = result.json()
    print(row)
    assert row['text_dimension']==row['image_dimension']==512
    assert -1 <= row['cosine_similarity'] <= 1 and row['prediction'] is None
