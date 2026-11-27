import re
from urllib.parse import urlparse

SCHEME_RE = re.compile(r"^[a-z][a-z0-9+.-]*://", re.IGNORECASE)


def normalize_url(url: str) -> str:
    """Return a normalized absolute http(s) URL, or empty string if invalid.

    Accepts input without a scheme (e.g. `example.com/a`) by prepending
    https://. Returns "" for empty input or input with a non-http scheme.
    """
    url = (url or "").strip()
    if not url:
        return ""
    if not SCHEME_RE.match(url):
        url = "https://" + url
    try:
        parsed = urlparse(url)
    except ValueError:
        return ""
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        return ""
    if " " in parsed.netloc:  # "bukan url" is not a valid host
        return ""
    return url


def domain_of(url: str) -> str:
    try:
        return urlparse(url).netloc.replace("www.", "")
    except Exception:
        return url


def extract_first_url(text: str) -> str:
    """Extract the first http(s) URL from a shared text blob, else ''."""
    text = (text or "").strip()
    if not text:
        return ""
    matches = re.findall(r"https?://\S+", text)
    return matches[0].rstrip(")\",.;<>") if matches else ""
