import unittest
from pathlib import Path

from fastapi import FastAPI
from fastapi.testclient import TestClient

from backend.main import app, mount_frontend


class StaticFrontendTest(unittest.TestCase):
    def test_static_frontend_is_served_without_intercepting_api_routes(self) -> None:
        client = TestClient(app)
        try:
            root_response = client.get("/")
            asset_response = client.get("/student.html")
            health_response = client.get("/api/health")
        finally:
            client.close()

        self.assertEqual(root_response.status_code, 200)
        self.assertIn("text/html", root_response.headers["content-type"])
        self.assertEqual(asset_response.status_code, 200)
        self.assertEqual(health_response.json(), {"status": "ok"})

    def test_missing_frontend_directory_does_not_prevent_app_startup(self) -> None:
        test_app = FastAPI()
        missing_directory = Path(__file__).resolve().parent / "__missing_frontend_test_directory__"

        mount_frontend(test_app, missing_directory)

        with TestClient(test_app) as client:
            response = client.get("/")

        self.assertEqual(response.status_code, 404)


if __name__ == "__main__":
    unittest.main()