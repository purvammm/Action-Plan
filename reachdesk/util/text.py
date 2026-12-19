"""Small text helpers shared across modules. Everything here treats input as untrusted data."""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import unicodedata

_WS = re.compile(r"[ \t\u00a0]+")
_MULTI_NL = re.compile(r"\n{3,}")


def sha256_hex(data: bytes | str) -> str:
    if isinstance(data, str):
        data = data.encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def stable_id(prefix: str, *parts: str) -> str:
    joined = "\u241f".join(p or "" for p in parts)
    return f"{prefix}_{sha256_hex(joined)[:20]}"


def random_id(prefix: str) -> str:
    return f"{prefix}_{secrets.token_hex(10)}"


def canonical_json(obj) -> str:
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def normalize_space(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = _WS.sub(" ", text)
    text = "\n".join(line.strip() for line in text.split("\n"))
    return _MULTI_NL.sub("\n\n", text).strip()


def fold(text: str) -> str:
    """Lowercase + strip accents, for keyword matching only (never for stored addresses)."""
    text = text or ""
    if text.isascii():
        return text.lower()
    nfkd = unicodedata.normalize("NFKD", text)
    return "".join(c for c in nfkd if not unicodedata.combining(c)).lower()


def truncate_words(text: str, max_words: int) -> str:
    words = text.split()
    if len(words) <= max_words:
        return text
    return " ".join(words[:max_words])


def word_count(text: str) -> int:
    return len(re.findall(r"[A-Za-z0-9][A-Za-z0-9'’\-]*", text or ""))


def jloads(value, default=None):
    if value is None or value == "":
        return default
    try:
        return json.loads(value)
    except (TypeError, ValueError):
        return default


def jdumps(value) -> str:
    return json.dumps(value, ensure_ascii=False, sort_keys=True)


def shingles(text: str, k: int = 3) -> set[str]:
    toks = re.findall(r"[a-z0-9']+", fold(text))
    return {" ".join(toks[i:i + k]) for i in range(max(0, len(toks) - k + 1))}


def jaccard(a: set[str], b: set[str]) -> float:
    if not a or not b:
        return 0.0
    return len(a & b) / len(a | b)


def first_name(full_name: str | None) -> str | None:
    if not full_name:
        return None
    cleaned = re.sub(r"\(.*?\)", "", full_name).strip()
    cleaned = cleaned.split(",")[0].strip()
    parts = [p for p in cleaned.split() if p]
    if not parts:
        return None
    honorifics = {"mr", "mrs", "ms", "dr", "prof", "mr.", "mrs.", "ms.", "dr.", "prof."}
    while parts and parts[0].lower() in honorifics:
        parts.pop(0)
    if not parts:
        return None
    name = parts[0]
    if not re.fullmatch(r"[^\W\d_][^\W\d_'\-]*", name):
        return None
    return name
