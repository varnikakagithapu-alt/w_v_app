"""Configuration for the SignBridge Connect API."""

import os
from urllib.parse import urlsplit

APP_NAME = "SignBridge Connect API"
API_VERSION = "0.2.0"

DEFAULT_ALLOWED_ORIGINS = (
    "http://localhost:8000",
    "http://127.0.0.1:8000",
    "https://varnikakagithapu-alt.github.io",
)


def get_allowed_origins() -> tuple[str, ...]:
    """Return configured CORS origins, defaulting to the known frontends."""
    configured_origins = os.getenv("SIGNBRIDGE_ALLOWED_ORIGINS")
    if configured_origins is None:
        return DEFAULT_ALLOWED_ORIGINS

    origins = tuple(
        origin.strip()
        for origin in configured_origins.split(",")
        if origin.strip()
    )
    normalized: list[str] = []
    for origin in origins:
        try:
            parsed = urlsplit(origin)
            # Accessing .port validates that any supplied port is numeric and in range.
            parsed.port
        except ValueError as error:
            raise ValueError(f"Invalid CORS origin: {origin!r}.") from error

        if (
            parsed.scheme not in {"http", "https"}
            or not parsed.hostname
            or "*" in parsed.netloc
            or parsed.username is not None
            or parsed.password is not None
            or parsed.path not in {"", "/"}
            or parsed.query
            or parsed.fragment
        ):
            raise ValueError(f"Invalid CORS origin: {origin!r}.")

        normalized.append(f"{parsed.scheme.lower()}://{parsed.netloc.lower()}")

    return tuple(dict.fromkeys(normalized))
