"""Tests for the optional static frontend API endpoint injection."""

import tempfile
import unittest
from pathlib import Path

from tools.configure_api_base import PLACEHOLDER, configure_api_base, validate_api_base_url


class ApiBaseConfigurationTests(unittest.TestCase):
    def test_blank_api_url_keeps_the_frontend_only_placeholder(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            index_path = Path(directory) / "index.html"
            index_path.write_text(PLACEHOLDER, encoding="utf-8")
            self.assertFalse(configure_api_base(index_path, ""))
            self.assertEqual(index_path.read_text(encoding="utf-8"), PLACEHOLDER)

    def test_public_https_origin_is_injected(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            index_path = Path(directory) / "index.html"
            index_path.write_text(PLACEHOLDER, encoding="utf-8")
            self.assertTrue(configure_api_base(index_path, "https://api.example.test/"))
            self.assertEqual(
                index_path.read_text(encoding="utf-8"),
                '<meta name="signbridge-api-base-url" content="https://api.example.test">',
            )

    def test_localhost_and_non_https_origins_are_rejected_for_production(self) -> None:
        for value in (
            "http://localhost:8001",
            "http://127.0.0.1:8001",
            "https://127.0.0.1:8001",
            "https://192.168.1.10",
            "https://api.local",
            "https://api.localhost",
            "https://api.example.test/path",
            "https://user@api.example.test",
        ):
            with self.subTest(value=value), self.assertRaises(ValueError):
                validate_api_base_url(value)

    def test_placeholder_must_be_unique_before_injection(self) -> None:
        with tempfile.TemporaryDirectory() as directory:
            index_path = Path(directory) / "index.html"
            index_path.write_text(f"{PLACEHOLDER}{PLACEHOLDER}", encoding="utf-8")
            with self.assertRaisesRegex(ValueError, "exactly one"):
                configure_api_base(index_path, "https://api.example.test")


if __name__ == "__main__":
    unittest.main()
