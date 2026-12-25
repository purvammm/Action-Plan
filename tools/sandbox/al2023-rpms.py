#!/usr/bin/env python3
"""Downloads Amazon Linux 2023 packages for the build sandbox (no root, no dnf).

    al2023-rpms.py --cache DIR PACKAGE [PACKAGE ...]

Prints the path of each downloaded .rpm, one per line. The packages come from the
official AL2023 repository (cdn.amazonlinux.com) for this machine's release, newest
version first, and every file is checked against the SHA-256 in the repository
metadata. The caller checks the RPM signatures (rpmkeys --checksig, against the
Amazon Linux key in the system's rpm database) and unpacks them (rpm2archive).
setup.sh uses it for `dig` (bind-utils) and for the Perl modules that the
PostgreSQL and OpenSSL builds need.
"""
import argparse
import gzip
import hashlib
import os
import platform
import subprocess
import sys
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET

CDN = "https://cdn.amazonlinux.com/al2023/core/mirrors/{release}/{arch}/mirror.list"
NS = {"c": "http://linux.duke.edu/metadata/common", "repo": "http://linux.duke.edu/metadata/repo"}


def fetch(url):
    req = urllib.request.Request(url, headers={"User-Agent": "sangam-sandbox-setup"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return r.read()


def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def download(url, path, digest):
    if os.path.exists(path) and sha256(path) == digest:
        return path
    tmp = path + ".part"
    with open(tmp, "wb") as f:
        f.write(fetch(url))
    got = sha256(tmp)
    if got != digest:
        os.unlink(tmp)
        sys.exit(f"al2023-rpms: checksum mismatch for {url}: expected {digest}, got {got}")
    os.replace(tmp, path)
    return path


def vercmp(a, b):
    """rpm's version comparison (rpmvercmp), enough for epoch, version and release."""
    if a == b:
        return 0
    i = j = 0
    while i < len(a) or j < len(b):
        while i < len(a) and not a[i].isalnum() and a[i] not in "~^":
            i += 1
        while j < len(b) and not b[j].isalnum() and b[j] not in "~^":
            j += 1
        ta, tb = a[i:i + 1], b[j:j + 1]
        if ta == "~" or tb == "~":
            if ta != "~":
                return 1
            if tb != "~":
                return -1
            i, j = i + 1, j + 1
            continue
        if ta == "^" or tb == "^":
            if not ta:
                return -1
            if not tb:
                return 1
            if ta != "^":
                return 1
            if tb != "^":
                return -1
            i, j = i + 1, j + 1
            continue
        if not ta or not tb:
            break
        numeric = ta.isdigit()
        test = str.isdigit if numeric else str.isalpha
        si, sj = i, j
        while i < len(a) and test(a[i]):
            i += 1
        while j < len(b) and test(b[j]):
            j += 1
        sa, sb = a[si:i], b[sj:j]
        if not sb:
            return 1 if numeric else -1
        if numeric:
            sa, sb = sa.lstrip("0"), sb.lstrip("0")
            if len(sa) != len(sb):
                return 1 if len(sa) > len(sb) else -1
        if sa != sb:
            return 1 if sa > sb else -1
    if i >= len(a) and j >= len(b):
        return 0
    return 1 if i < len(a) else -1


def evr_cmp(x, y):
    for k in ("epoch", "ver", "rel"):
        c = vercmp(x.get(k) or "0", y.get(k) or "0")
        if c:
            return c
    return 0


def release():
    try:
        out = subprocess.run(["rpm", "-q", "--qf", "%{VERSION}", "system-release"],
                             capture_output=True, text=True, check=True).stdout.strip()
        if out.startswith("2023."):
            return out
    except (OSError, subprocess.CalledProcessError):
        pass
    return "latest"


def base_url(arch):
    for rel in dict.fromkeys([release(), "latest"]):
        try:
            text = fetch(CDN.format(release=rel, arch=arch)).decode()
        except OSError:
            continue
        for line in text.splitlines():
            if line.strip().startswith("https://"):
                return line.strip().rstrip("/") + "/"
    sys.exit("al2023-rpms: cannot read the Amazon Linux 2023 mirror list")


def main():
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    ap.add_argument("--cache", required=True, help="download folder")
    ap.add_argument("packages", nargs="+")
    args = ap.parse_args()
    arch = platform.machine()
    os.makedirs(args.cache, exist_ok=True)
    base = base_url(arch)
    repomd = ET.fromstring(fetch(base + "repodata/repomd.xml"))
    primary = None
    for data in repomd.findall("repo:data", NS):
        if data.get("type") == "primary":
            primary = (data.find("repo:location", NS).get("href"), data.find("repo:checksum", NS).text)
    if not primary:
        sys.exit("al2023-rpms: repomd.xml has no primary metadata")
    meta = download(base + primary[0], os.path.join(args.cache, f"primary-{primary[1][:16]}.xml.gz"), primary[1])
    best = {}
    wanted = set(args.packages)
    for _, el in ET.iterparse(gzip.open(meta), events=("end",)):
        if el.tag != "{%s}package" % NS["c"]:
            continue
        name = el.find("c:name", NS).text
        if name in wanted and el.find("c:arch", NS).text in (arch, "noarch"):
            cand = dict(el.find("c:version", NS).attrib)
            cand["href"] = el.find("c:location", NS).get("href")
            cand["sha256"] = el.find("c:checksum", NS).text
            if name not in best or evr_cmp(cand, best[name]) > 0:
                best[name] = cand
        el.clear()
    missing = sorted(wanted - best.keys())
    if missing:
        sys.exit("al2023-rpms: not in the repository: " + ", ".join(missing))
    for name in args.packages:
        p = best[name]
        url = urllib.parse.urljoin(base, p["href"])
        print(download(url, os.path.join(args.cache, os.path.basename(p["href"])), p["sha256"]))


if __name__ == "__main__":
    main()
