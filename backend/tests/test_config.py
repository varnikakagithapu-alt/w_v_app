"""Tests for safe CORS origin configuration."""

import os
import unittest
from unittest.mock import patch

from backend.app.config import DEFAULT_ALLOWED_ORIGINS, get_allowed_origins


class AllowedOriginsTests(unittest.TestCase):
    def test_defaults_include_only_known_local_and_production_frontends(self) -> None:
        with patch.dict(os.environ, {}, clear=True):
            self.assertEqual(get_allowed_origins(), DEFAULT_ALLOWED_ORIGINS)

    def test_configured_origins_are_trimmed_normalized_and_deduplicated(self) -> None:
        with patch.dict(os.environ, {"SIGNBRIDGE_ALLOWED_ORIGINS": " https://example.test/ ,https://example.test "}, clear=True):
            self.assertEqual(get_allowed_origins(), ("https://example.test",))

    def test_empty_configuration_disables_cross_origin_access(self) -> None:
        with patch.dict(os.environ, {"SIGNBRIDGE_ALLOWED_ORIGINS": "  "}, clear=True):
            self.assertEqual(get_allowed_origins(), ())

    def test_wildcards_and_non_origin_urls_are_rejected(self) -> None:
        for value in (
            "*",
            "https://*.example.test",
            "https://example.test/path",
            "https://user@example.test",
            "file:///tmp/page.html",
        ):
            with self.subTest(value=value), patch.dict(os.environ, {"SIGNBRIDGE_ALLOWED_ORIGINS": value}, clear=True):
                with self.assertRaises(ValueError):
                    get_allowed_origins()


if __name__ == "__main__":
    unittest.main()
