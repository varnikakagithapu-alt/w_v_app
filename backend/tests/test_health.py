"""Tests for the SignBridge Connect API health endpoint."""

import json
import unittest

from backend.app.config import API_VERSION, APP_NAME
from backend.app.main import app


async def request_app(path: str, method: str = "GET", headers: list[tuple[bytes, bytes]] | None = None):
    messages: list[dict[str, object]] = []

    async def receive() -> dict[str, object]:
        return {"type": "http.request", "body": b"", "more_body": False}

    async def send(message: dict[str, object]) -> None:
        messages.append(message)

    await app(
        {
            "type": "http",
            "asgi": {"version": "3.0"},
            "http_version": "1.1",
            "method": method,
            "scheme": "http",
            "path": path,
            "raw_path": path.encode(),
            "query_string": b"",
            "headers": headers or [],
            "server": ("testserver", 80),
            "client": ("testclient", 12345),
        },
        receive,
        send,
    )
    return messages


class HealthEndpointTests(unittest.IsolatedAsyncioTestCase):
    async def test_legacy_and_versioned_health_endpoints_return_application_status(self) -> None:
        for path in ("/health", "/api/v1/health"):
            with self.subTest(path=path):
                messages = await request_app(path)
                response_start = next(message for message in messages if message["type"] == "http.response.start")
                response_body = next(message for message in messages if message["type"] == "http.response.body")

                self.assertEqual(response_start["status"], 200)
                self.assertEqual(
                    json.loads(response_body["body"]),
                    {
                        "application": APP_NAME,
                        "status": "ok",
                        "api_version": API_VERSION,
                    },
                )

    async def test_unknown_paths_return_not_found(self) -> None:
        messages = await request_app("/api/v1/unknown")
        response_start = next(message for message in messages if message["type"] == "http.response.start")
        self.assertEqual(response_start["status"], 404)

    async def test_cors_allows_the_configured_pages_origin(self) -> None:
        messages = await request_app(
            "/api/v1/health",
            method="OPTIONS",
            headers=[
                (b"origin", b"https://varnikakagithapu-alt.github.io"),
                (b"access-control-request-method", b"GET"),
            ],
        )
        response_start = next(message for message in messages if message["type"] == "http.response.start")
        response_headers = dict(response_start["headers"])

        self.assertEqual(response_start["status"], 200)
        self.assertEqual(response_headers[b"access-control-allow-origin"], b"https://varnikakagithapu-alt.github.io")

    async def test_cors_does_not_reflect_an_unconfigured_origin(self) -> None:
        messages = await request_app(
            "/api/v1/health",
            method="OPTIONS",
            headers=[
                (b"origin", b"https://untrusted.example"),
                (b"access-control-request-method", b"GET"),
            ],
        )
        response_start = next(message for message in messages if message["type"] == "http.response.start")
        response_headers = dict(response_start["headers"])

        self.assertEqual(response_start["status"], 400)
        self.assertNotIn(b"access-control-allow-origin", response_headers)


if __name__ == "__main__":
    unittest.main()
