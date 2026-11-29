"""Public recognition capability status.

This module deliberately reports an honest, disabled state until a versioned,
independently evaluated ISL model and consented dataset are available.
"""

def recognition_status() -> dict[str, object]:
    return {
        "enabled": False,
        "mode": "not_configured",
        "model": None,
        "dataset": None,
        "supported_glosses": [],
        "supported_input": "client-side user-calibrated static hand pose only",
        "unsupported": (
            "Trained server-side recognition, motion signs, two-handed signs, "
            "continuous signing, and full ISL sentence translation"
        ),
        "confidence": None,
        "limitation": (
            "No validated ISL model or dataset is shipped. "
            "Do not interpret this status as recognition capability."
        ),
    }
