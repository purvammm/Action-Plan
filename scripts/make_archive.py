"""Build the shareable code archive from git-tracked files only (private data folders are never tracked).

Usage: python scripts/make_archive.py [OUTPUT.zip]
"""
from __future__ import annotations

import subprocess
import sys
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from reachdesk import __version__  # noqa: E402

FORBIDDEN = (".sqlite3", "google_oauth_client.json", "client_secret", ".key", "login-url.txt")


def main() -> None:
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "dist" / f"reachdesk-{__version__}.zip"
    out.parent.mkdir(parents=True, exist_ok=True)
    files = subprocess.run(["git", "ls-files"], cwd=ROOT, capture_output=True, text=True, check=True).stdout.split()
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        for f in files:
            if any(f.endswith(x) or x in f for x in FORBIDDEN):
                raise SystemExit(f"refusing to package a private file: {f}")
            info = zipfile.ZipInfo.from_file(ROOT / f, arcname=f"reachdesk-{__version__}/{f}")
            if f.endswith((".sh", ".command")):
                info.external_attr = 0o755 << 16
            with open(ROOT / f, "rb") as fh:
                z.writestr(info, fh.read(), compress_type=zipfile.ZIP_DEFLATED)
    print(f"{out} ({len(files)} files, {out.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
