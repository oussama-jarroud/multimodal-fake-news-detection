import unittest
from io import BytesIO
from fastapi.testclient import TestClient
from main import app, Image

client = TestClient(app)
buf = BytesIO()
Image.new("RGB", (20, 30)).save(buf, "PNG")
files = {"image": ("test.png", buf.getvalue(), "image/png")}


class TestContext(unittest.TestCase):
    def test_routes(self):
        for route in ["health", "models", "research/results", "research/examples",
                      "research/training-history", "challenge/examples"]:
            self.assertEqual(client.get("/api/" + route).status_code, 200)
        self.assertFalse(client.get("/api/health").json()["model_loaded"])
        self.assertEqual(client.get("/api/research/results").json()["dataset"]["total"], 85360)

    def test_upload(self):
        self.assertEqual(client.post("/api/inspect-image", files=files).json()["height"], 30)
        self.assertEqual(client.post("/api/inspect-image", files={"image": ("a.png", b"bad")}).status_code, 415)

    def test_prediction_guard(self):
        for route, data, code in [
            ("analyze", {"caption":" "}, 422),
            ("analyze", {"caption":"Rain"}, 503),
            ("compare-captions", {"captions":["Rain", "Sun"]}, 503),
            ("compare-captions", {"captions":["Rain"]}, 422)]:
            self.assertEqual(client.post("/api/"+route, files=files, data=data).status_code, code)

    def test_browser(self):
        origin = "http://localhost:5173"
        self.assertEqual(client.get("/api/health", headers={"Origin":origin}).headers["access-control-allow-origin"], origin)
