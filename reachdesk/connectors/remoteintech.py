"""Remote In Tech (github.com/remoteintech/remote-jobs): a community directory of remote-friendly tech companies.

One request downloads the repository archive; each `src/companies/<slug>.md` profile has YAML front matter
(title, website, careers_url, region, remote_policy, company_size, technologies) and sections such as
"Remote status" and "Region". Profiles are leads: the website becomes a candidate domain that the crawler
confirms on the employer's homepage before anything on that domain is trusted.
"""
from __future__ import annotations

import io
import re
import tarfile

from ..util.text import sha256_hex

ARCHIVE_URL = "https://codeload.github.com/remoteintech/remote-jobs/tar.gz/refs/heads/main"
ENTRY_URL = "https://github.com/remoteintech/remote-jobs/blob/main/src/companies/{slug}.md"
MAX_PROFILES = 5000
MAX_PROFILE_BYTES = 200_000
REGIONS = {"worldwide", "americas", "europe", "americas-europe", "asia-pacific", "other"}
POLICIES = {"fully-remote", "remote-first", "hybrid", "remote-friendly"}


def parse_front_matter(text: str) -> tuple[dict, str]:
    """A small, strict parser for the directory's front matter: `key: value` and `- item` lists only."""
    if not text.startswith("---"):
        return {}, text
    end = text.find("\n---", 3)
    if end < 0:
        return {}, text
    head, body = text[3:end], text[end + 4:]
    meta: dict = {}
    key = None
    for raw in head.splitlines():
        line = raw.rstrip()
        if not line.strip() or line.strip().startswith("#"):
            continue
        m = re.match(r"^([A-Za-z_][\w\-]*):\s*(.*)$", line)
        if m:
            key, val = m.group(1), m.group(2).strip()
            if val == "":
                meta[key] = []
            else:
                meta[key] = val.strip("'\"")
            continue
        m = re.match(r"^\s*-\s*(.+)$", line)
        if m and key is not None:
            if not isinstance(meta.get(key), list):
                meta[key] = []
            meta[key].append(m.group(1).strip().strip("'\""))
    return meta, body


def sections(body: str) -> dict:
    out: dict = {}
    cur = None
    buf: list[str] = []
    for line in body.splitlines():
        m = re.match(r"^##\s+(.+?)\s*$", line)
        if m:
            if cur:
                out[cur] = "\n".join(buf).strip()
            cur, buf = m.group(1).strip().lower(), []
        elif cur:
            buf.append(line)
    if cur:
        out[cur] = "\n".join(buf).strip()
    return out


def _plain(md: str, limit: int = 1500) -> str:
    md = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md or "")
    md = re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", md)
    md = re.sub(r"[*_`>#]", "", md)
    return " ".join(md.split())[:limit]


def parse_profile(text: str, path: str = "") -> dict | None:
    meta, body = parse_front_matter(text)
    slug = meta.get("slug") or re.sub(r"\.md$", "", path.rsplit("/", 1)[-1])
    title = (meta.get("title") or "").strip()
    if not title or not slug:
        return None
    sec = sections(body)
    region = (meta.get("region") or "").strip().lower()
    policy = (meta.get("remote_policy") or "").strip().lower()
    techs = meta.get("technologies") if isinstance(meta.get("technologies"), list) else []
    return {
        "slug": slug, "name": title[:120], "website": (meta.get("website") or "").strip() or None,
        "careers_url": (meta.get("careers_url") or "").strip() or None,
        "region": region if region in REGIONS else None, "remote_policy": policy if policy in POLICIES else None,
        "company_size": (meta.get("company_size") or "").strip() or None,
        "technologies": [str(t).strip().lower() for t in techs][:40],
        "remote_status": _plain(sec.get("remote status", "")), "region_text": _plain(sec.get("region", "")),
        "blurb": _plain(sec.get("company blurb", ""), 600), "how_to_apply": _plain(sec.get("how to apply", ""), 600),
        "updated_at": meta.get("updatedAt") or meta.get("addedAt"), "entry_url": ENTRY_URL.format(slug=slug),
        "content_sha256": sha256_hex(text),
    }


def parse_archive(data: bytes) -> list[dict]:
    """Read profile files straight from the gzip'd tar in memory. Nothing is extracted to disk."""
    out: list[dict] = []
    with tarfile.open(fileobj=io.BytesIO(data), mode="r:gz") as tf:
        for m in tf:
            if len(out) >= MAX_PROFILES:
                break
            if not m.isfile() or m.size > MAX_PROFILE_BYTES:
                continue
            if not re.search(r"/src/companies/[^/]+\.md$", m.name):
                continue
            fh = tf.extractfile(m)
            if fh is None:
                continue
            prof = parse_profile(fh.read().decode("utf-8", errors="replace"), m.name)
            if prof:
                out.append(prof)
    return out


def fetch(fetcher, max_bytes: int = 25_000_000) -> tuple[list[dict], str, str]:
    from ..net.fetch import FetchError

    resp = fetcher.get(ARCHIVE_URL, max_bytes=max_bytes, accept="application/x-gzip,application/gzip,*/*")
    if resp.status >= 400:
        raise FetchError(f"HTTP {resp.status}", status=resp.status, transient=resp.status >= 500)
    try:
        profiles = parse_archive(resp.body)
    except (tarfile.TarError, OSError, EOFError) as exc:
        raise FetchError(f"archive unreadable: {exc}")
    return profiles, resp.final_url, sha256_hex(resp.body)
