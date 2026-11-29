"""Read the curated JavaScript sign library without changing its source data."""

from __future__ import annotations

import ast
import re
from dataclasses import asdict, dataclass
from pathlib import Path
from urllib.parse import quote, urlparse


REPOSITORY_ROOT = Path(__file__).resolve().parents[3]
LIBRARY_PATH = REPOSITORY_ROOT / "assets" / "scripts" / "sign-library.js"
ENTRY_PATTERN = re.compile(
    r"\{\s*aliases:\s*\{(?P<aliases>.*?)\}\s*,\s*"
    r"gloss:\s*(?P<gloss>\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')\s*,\s*"
    r"category:\s*(?P<category>\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')\s*,\s*"
    r"driveVideoId:\s*(?P<video_id>\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')\s*,\s*"
    r"driveSource:\s*(?P<source>\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')\s*\}",
    re.DOTALL,
)
ENGLISH_ALIASES_PATTERN = re.compile(r"(?:^|,)\s*en:\s*\[(?P<values>[^\]]*)\]")
JS_STRING_PATTERN = re.compile(r"(\"(?:\\.|[^\"\\])*\"|'(?:\\.|[^'\\])*')")
VIDEO_ID_PATTERN = re.compile(r"^[A-Za-z0-9_-]{10,}$")


@dataclass(frozen=True)
class SignEntry:
    gloss: str
    category: str
    video_id: str
    source: str
    english_aliases: tuple[str, ...]
    preview_url: str
    source_url: str

    def as_dict(self) -> dict[str, object]:
        return asdict(self)


def _decode_js_string(value: str) -> str:
    """Decode the small JS string-literal subset used in this data file."""
    return ast.literal_eval(value)


def _extract_aliases(alias_source: str) -> tuple[str, ...]:
    match = ENGLISH_ALIASES_PATTERN.search(alias_source)
    if not match:
        return ()
    return tuple(_decode_js_string(item) for item in JS_STRING_PATTERN.findall(match.group("values")))


def _entry_from_match(match: re.Match[str]) -> SignEntry:
    gloss = _decode_js_string(match.group("gloss"))
    category = _decode_js_string(match.group("category"))
    video_id = _decode_js_string(match.group("video_id"))
    source = _decode_js_string(match.group("source"))
    quoted_id = quote(video_id, safe="")
    return SignEntry(
        gloss=gloss,
        category=category,
        video_id=video_id,
        source=source,
        english_aliases=_extract_aliases(match.group("aliases")),
        preview_url=f"https://drive.google.com/file/d/{quoted_id}/preview",
        source_url=f"https://drive.google.com/file/d/{quoted_id}/view",
    )


def validate_sign_library(entries: list[SignEntry]) -> list[str]:
    """Return structural issues; this never assesses source access or semantics."""
    issues: list[str] = []
    if not entries:
        return ["No sign entries were parsed"]

    ids: set[str] = set()
    glosses: set[str] = set()
    for position, entry in enumerate(entries, start=1):
        label = f"entry {position} ({entry.gloss or 'missing gloss'})"
        if not entry.gloss.strip():
            issues.append(f"{label}: missing gloss")
        if entry.gloss in glosses:
            issues.append(f"{label}: duplicate gloss")
        glosses.add(entry.gloss)
        if not entry.category.strip():
            issues.append(f"{label}: missing category")
        if not entry.english_aliases or any(not alias.strip() for alias in entry.english_aliases):
            issues.append(f"{label}: missing English search alias")
        if not VIDEO_ID_PATTERN.fullmatch(entry.video_id):
            issues.append(f"{label}: malformed Drive video ID")
        if entry.video_id in ids:
            issues.append(f"{label}: duplicate Drive video ID")
        ids.add(entry.video_id)
        for label_url, url in (("preview", entry.preview_url), ("source", entry.source_url)):
            parsed = urlparse(url)
            if parsed.scheme != "https" or parsed.hostname != "drive.google.com":
                issues.append(f"{label}: malformed {label_url} URL")
        if entry.source not in {"islrtc", "community"}:
            issues.append(f"{label}: unknown source attribution")
    return issues


def load_sign_library(path: Path | str = LIBRARY_PATH) -> list[SignEntry]:
    """Parse every record directly from assets/scripts/sign-library.js."""
    source = Path(path).read_text(encoding="utf-8")
    entries = [_entry_from_match(match) for match in ENTRY_PATTERN.finditer(source)]
    if not entries:
        raise ValueError(f"No sign-library entries could be parsed from {path}")
    return entries
