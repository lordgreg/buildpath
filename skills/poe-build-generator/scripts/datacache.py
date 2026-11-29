#!/usr/bin/env python3
"""datacache.py - shared fetching and caching for the poe-build-generator data scripts.

Every cached dataset records where it came from, when it was retrieved, the
game version it belongs to and a hash of the payload, so a later run can refuse
to mix data from different versions. A URL is fetched with a descriptive
User-Agent, a timeout, one retry and an ETag; a local path is read directly and
is never reported as "cached from the network".

Nothing here writes into a generated build: the callers decide where their
output goes.
"""

from __future__ import annotations

import hashlib
import json
import os
import time
import urllib.error
import urllib.request
from datetime import datetime, timezone

DEFAULT_TIMEOUT = 30
DEFAULT_USER_AGENT = "poe-build-generator/1.0 (+https://github.com/lordgreg/buildpath)"


def now_iso():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def sha256_text(text):
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def sha256_file(path):
    with open(path, "rb") as handle:
        return hashlib.sha256(handle.read()).hexdigest()


def read_json(path):
    with open(path, "r", encoding="utf-8") as handle:
        return json.load(handle)


def write_json(path, payload):
    directory = os.path.dirname(os.path.abspath(path))
    if directory:
        os.makedirs(directory, exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as handle:
        json.dump(payload, handle, indent=2)
        handle.write("\n")


def is_url(source):
    return str(source).startswith(("http://", "https://"))


def local_path(source):
    text = str(source)
    return text[len("file://"):] if text.startswith("file://") else text


def cache_path(cache_dir, name):
    safe = "".join(ch if ch.isalnum() or ch in "-_." else "-" for ch in name)
    return os.path.join(os.path.abspath(cache_dir), safe + ".cache.json")


def _http_get(url, timeout, user_agent, etag=None):
    headers = {"User-Agent": user_agent, "Accept": "application/json, text/html;q=0.9"}
    if etag:
        headers["If-None-Match"] = etag
    request = urllib.request.Request(url, headers=headers)
    with urllib.request.urlopen(request, timeout=timeout) as response:
        body = response.read().decode("utf-8", errors="replace")
        return body, response.headers.get("ETag"), response.status


def _fetch(url, cache_dir, name, timeout, user_agent):
    cached = None
    path = cache_path(cache_dir, name)
    if os.path.exists(path):
        try:
            cached = read_json(path)
        except (OSError, ValueError):
            cached = None

    body, etag, status = None, None, None
    last_error = None
    for attempt in (1, 2):
        try:
            body, etag, status = _http_get(
                url, timeout, user_agent, cached.get("etag") if cached else None)
            break
        except urllib.error.HTTPError as exc:
            if exc.code == 304 and cached:
                body, etag, status = cached.get("body"), cached.get("etag"), 304
                break
            last_error = exc
        except (urllib.error.URLError, TimeoutError, OSError) as exc:
            last_error = exc
        if attempt == 1:
            time.sleep(0.5)
    if body is None:
        raise SystemExit(f"could not fetch {url}: {last_error}")

    meta = {
        "source": url,
        "retrieved_at": cached.get("retrieved_at") if status == 304 and cached else now_iso(),
        "sha256": sha256_text(body),
        "cached": status == 304,
        "etag": etag,
    }
    if status != 304:
        write_json(path, {"meta": meta, "body": body})
    return body, meta


def load_json_source(source, cache_dir, name, timeout=DEFAULT_TIMEOUT,
                     user_agent=DEFAULT_USER_AGENT):
    """Load JSON from a URL (cached, ETag) or a local path; returns (payload, meta)."""
    if is_url(source):
        body, meta = _fetch(source, cache_dir, name, timeout, user_agent)
        try:
            payload = json.loads(body)
        except ValueError as exc:
            raise SystemExit(f"{source} did not return JSON ({exc})") from None
        return payload, meta

    path = local_path(source)
    if not os.path.exists(path):
        raise SystemExit(f"missing input: {path}")
    with open(path, "r", encoding="utf-8") as handle:
        text = handle.read()
    try:
        payload = json.loads(text)
    except ValueError as exc:
        raise SystemExit(f"{path} is not valid JSON ({exc})") from None
    return payload, {
        "source": os.path.abspath(path),
        "retrieved_at": datetime.fromtimestamp(
            os.path.getmtime(path), timezone.utc).isoformat(timespec="seconds"),
        "sha256": sha256_text(text),
        "cached": False,
        "etag": None,
    }


def load_text_source(source, cache_dir, name, timeout=DEFAULT_TIMEOUT,
                     user_agent=DEFAULT_USER_AGENT):
    """Load text/HTML from a URL (cached, ETag) or a local path."""
    if is_url(source):
        return _fetch(source, cache_dir, name, timeout, user_agent)
    path = local_path(source)
    if not os.path.exists(path):
        raise SystemExit(f"missing input: {path}")
    with open(path, "r", encoding="utf-8") as handle:
        text = handle.read()
    return text, {
        "source": os.path.abspath(path),
        "retrieved_at": datetime.fromtimestamp(
            os.path.getmtime(path), timezone.utc).isoformat(timespec="seconds"),
        "sha256": sha256_text(text),
        "cached": False,
        "etag": None,
    }


def version_check(meta, game_version):
    """True when a cached payload belongs to the requested game version."""
    recorded = meta.get("game_version")
    return recorded is None or str(recorded) == str(game_version)
