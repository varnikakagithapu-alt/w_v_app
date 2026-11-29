"""Inject a validated optional HTTPS API URL into the static Pages artifact."""

from html import escape
import ipaddress
import os
from pathlib import Path
from urllib.parse import urlsplit

PLACEHOLDER = '<meta name="signbridge-api-base-url" content="">'


def validate_api_base_url(value: str) -> str:
    parsed = urlsplit(value.strip())
    try:
        parsed.port
    except ValueError as error:
        raise ValueError("API URL has an invalid port.") from error

    host = parsed.hostname or ""
    try:
        ip = ipaddress.ip_address(host)
        is_public_host = ip.is_global
    except ValueError:
        is_public_host = "." in host and not host.endswith((".local", ".localhost"))
    if (
        parsed.scheme != "https"
        or not parsed.netloc
        or not host
        or not is_public_host
        or parsed.username is not None
        or parsed.password is not None
        or parsed.path not in {"", "/"}
        or parsed.query
        or parsed.fragment
        or "*" in parsed.netloc
    ):
        raise ValueError("SIGNBRIDGE_API_BASE_URL must be a public HTTPS origin without credentials or a path.")

    return f"https://{parsed.netloc.lower()}"


def configure_api_base(index_path: Path, api_base_url: str) -> bool:
    """Patch exactly one placeholder; return whether a URL was injected."""
    contents = index_path.read_text(encoding="utf-8")
    if api_base_url.strip():
        if contents.count(PLACEHOLDER) != 1:
            raise ValueError("Expected exactly one API URL placeholder in index.html.")
        api_base = validate_api_base_url(api_base_url)
        replacement = f'<meta name="signbridge-api-base-url" content="{escape(api_base, quote=True)}">'
        index_path.write_text(contents.replace(PLACEHOLDER, replacement, 1), encoding="utf-8")
        return True

    if contents.count(PLACEHOLDER) != 1:
        raise ValueError("Expected exactly one API URL placeholder in index.html.")
    return False


if __name__ == "__main__":
    configured = configure_api_base(Path("index.html"), os.getenv("SIGNBRIDGE_API_BASE_URL", ""))
    if configured:
        print("Configured the HTTPS backend URL for the Pages artifact.")
    else:
        print("No production API URL configured; the site remains frontend-only.")
