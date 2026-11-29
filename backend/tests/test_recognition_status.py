import unittest

from backend.app.recognition.status import recognition_status


class RecognitionStatusTests(unittest.TestCase):
    def test_status_is_explicitly_disabled_and_not_misleading(self) -> None:
        status = recognition_status()
        self.assertFalse(status["enabled"])
        self.assertEqual(status["mode"], "not_configured")
        self.assertIsNone(status["model"])
        self.assertIsNone(status["dataset"])
        self.assertEqual(status["supported_glosses"], [])
        self.assertIsNone(status["confidence"])
        self.assertIn("No validated ISL model", status["limitation"])
