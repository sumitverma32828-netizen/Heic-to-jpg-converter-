"""Integration tests for FastAPI endpoints."""

import unittest
from fastapi.testclient import TestClient
from web.server import app

class TestServerEndpoints(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.client = TestClient(app)

    def test_root_page(self):
        r = self.client.get("/")
        self.assertEqual(r.status_code, 200)
        self.assertIn("HEIC to JPG Converter", r.text)

    def test_health_check(self):
        r = self.client.get("/api/health")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["status"], "ok")

    def test_convert_single_exact_mb(self):
        with open("tests/fixtures/sample.heic", "rb") as f:
            files = {"file": ("sample.heic", f, "image/heic")}
            data = {"mode": "target_size", "target_mb": "0.5", "exact_bytes": "true"}
            res = self.client.post("/api/convert", files=files, data=data)
            self.assertEqual(res.status_code, 200)
            res_json = res.json()
            self.assertTrue(res_json["success"])
            self.assertTrue(res_json["is_exact_match"])
            expected_bytes = int(0.5 * 1024 * 1024)
            self.assertEqual(res_json["final_bytes"], expected_bytes)

            file_id = res_json["file_id"]
            # Test download endpoint
            down = self.client.get(f"/api/download/{file_id}")
            self.assertEqual(down.status_code, 200)
            self.assertEqual(len(down.content), expected_bytes)

    def test_convert_lossless(self):
        with open("tests/fixtures/sample.heic", "rb") as f:
            files = {"file": ("sample.heic", f, "image/heic")}
            data = {"mode": "lossless"}
            res = self.client.post("/api/convert", files=files, data=data)
            self.assertEqual(res.status_code, 200)
            res_json = res.json()
            self.assertTrue(res_json["success"])
            self.assertEqual(res_json["quality_used"], 98)

if __name__ == "__main__":
    unittest.main()

