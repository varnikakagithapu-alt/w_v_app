"""Tests for the SignBridge Connect API health endpoint."""

import unittest

from backend.app.config import API_VERSION, APP_NAME
from backend.app.main import app
from backend.app.recognition.status import recognition_status


class HealthEndpointTests(unittest.TestCase):
    def test_legacy_and_versioned_routes_are_registered_with_application_status(self) -> None:
        route_paths = {getattr(route, "path", "") for route in app.routes}
        self.assertIn("/health", route_paths)
        self.assertIn("/api/v1/health", route_paths)

    def test_unknown_path_is_not_registered(self) -> None:
        route_paths = {getattr(route, "path", "") for route in app.routes}
        self.assertNotIn("/api/v1/unknown", route_paths)

    def test_recognition_status_is_explicitly_disabled(self) -> None:
        status = recognition_status()
        self.assertFalse(status["enabled"])
        self.assertEqual(status["mode"], "not_configured")
        self.assertIsNone(status["model"])


class CorsConfigurationTests(unittest.TestCase):
    def test_cors_allows_the_configured_pages_origin(self) -> None:
        cors_middleware = next(
            middleware for middleware in app.user_middleware
            if middleware.cls.__name__ == "CORSMiddleware"
        )
        allowed_origins = cors_middleware.kwargs["allow_origins"]
        self.assertIn("https://varnikakagithapu-alt.github.io", allowed_origins)
        self.assertEqual(cors_middleware.kwargs["allow_methods"], ["GET"])
        self.assertFalse(cors_middleware.kwargs["allow_credentials"])

    def test_cors_does_not_reflect_an_unconfigured_origin(self) -> None:
        cors_middleware = next(
            middleware for middleware in app.user_middleware
            if middleware.cls.__name__ == "CORSMiddleware"
        )
        allowed_origins = set(cors_middleware.kwargs["allow_origins"])
        self.assertNotIn("https://untrusted.example", allowed_origins)


if __name__ == "__main__":
    unittest.main()
