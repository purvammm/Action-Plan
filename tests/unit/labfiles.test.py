"""Unit tests for the deduplicated lock files in the embedded lab files (tools/build.py: pack_lockfiles, lock_text;
src/app/01-labfiles.js: GA.lockfiles).

The build stores each uv.lock as its head plus indices into one shared list of [[package]] blocks. These tests pack
small hand-made lock files with edge cases, and every uv.lock under labs/, then rebuild each one twice, with the
build's Python rule and with the app's JavaScript (run in Node), and require the result to be byte-identical to the
original. They also check that identical blocks are stored once and that a mismatch stops the build.

    /root/.cache/venvs/course/bin/python tests/unit/labfiles.test.py      (exit code 1 on any failure; needs node)
"""
import hashlib
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "tools"))
import build  # noqa: E402

failures: list[str] = []


def check(cond, msg):
    if not cond:
        failures.append(msg)


PKG = lambda name, ver, extra="": (f'[[package]]\nname = "{name}"\nversion = "{ver}"\n'
                                    f'source = {{ registry = "https://pypi.org/simple" }}\n{extra}')
HEAD = 'version = 1\nrevision = 3\nrequires-python = ">=3.13, <3.15"\n\n'
A, B, C = PKG("anyio", "4.12.0"), PKG("httpx2", "2.5.0", 'dependencies = [\n    { name = "anyio" },\n]\n'), PKG("pydantic", "2.13.1")
CASES = {
    # name: (text, expect_packed)
    "a lock whose last block is shared with another lock's middle block": (HEAD + A + "\n" + B + "\n" + C, True),
    "the same blocks in another order": (HEAD + C + "\n" + A + "\n" + B, True),
    "no blank line between two blocks": (HEAD + A + B + "\n" + C, True),
    "no newline at the end": (HEAD + A + "\n" + C.rstrip("\n"), True),
    "extra blank lines and non-ASCII text": (HEAD + "# ₹ and हिंदी\n" + A + "\n\n\n" + B, True),
    "a file that starts with a block": (A + "\n" + B, True),
    "a lock with sub-tables": (HEAD + B + '\n[package.optional-dependencies]\nhttp2 = [\n    { name = "h2" },\n]\n\n' + A, True),
    "CRLF line ends are left as text": (HEAD.replace("\n", "\r\n") + A.replace("\n", "\r\n"), False),
    "no [[package]] block is left as text": (HEAD, False),
}


def node_rebuild(entries, blocks):
    """Rebuild entries with the app's own code (src/app/01-labfiles.js) in Node; also exercise the lazy `text`."""
    script = r"""
const fs = require('fs'), vm = require('vm');
const src = fs.readFileSync(process.argv[1], 'utf8');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
// 1. the pure function
const w1 = {}; vm.runInNewContext(src, { window: w1 });
const direct = input.entries.map((e) => w1.GA.lockfiles.rebuild(e, input.blocks));
// 2. install() at start-up: the entries get a lazy `text`, which also survives JSON.stringify
const data = { labfiles: { lab: input.entries.map((e) => Object.assign({}, e)) }, lockblocks: input.blocks };
const w2 = { GA: { data } }; vm.runInNewContext(src, { window: w2 });
const lazy = data.labfiles.lab.map((f) => f.text);
const json = JSON.parse(JSON.stringify(data.labfiles)).lab.map((f) => f.text);
process.stdout.write(JSON.stringify({ direct, lazy, json }));
"""
    node = shutil.which("node")
    if not node:
        failures.append("node not found: the app's rebuild could not be checked (source /root/.cache/tools/env.sh)")
        return None
    r = subprocess.run([node, "-e", script, str(ROOT / "src/app/01-labfiles.js")], input=json.dumps({"entries": entries, "blocks": blocks}),
                       capture_output=True, text=True, encoding="utf-8")
    if r.returncode:
        failures.append(f"node failed: {r.stderr.strip()[:400]}")
        return None
    return json.loads(r.stdout)


def run_case_set(labfiles, originals, label):
    """Pack labfiles, then compare the Python and JavaScript rebuilds with the originals (bytes)."""
    blocks, stats = build.pack_lockfiles(labfiles)
    entries = [f for files in labfiles.values() for f in files]
    for f in entries:
        f.pop("_file", None)
    check(len(blocks) == len(set(blocks)), f"{label}: the shared block list has duplicates")
    py = [build.lock_text(f["lock"], blocks) if "lock" in f else f["text"] for f in entries]
    js = node_rebuild(entries, blocks)
    for i, f in enumerate(entries):
        want = originals[f["path"]]
        check(py[i].encode("utf-8") == want, f"{label}: {f['path']}: the Python rebuild differs from the original")
        if js:
            for kind in ("direct", "lazy", "json"):
                got = js[kind][i]
                check(got is not None and got.encode("utf-8") == want, f"{label}: {f['path']}: the app's rebuild ({kind}) differs from the original")
    return blocks, stats, entries


# ------------------------------------------------------------------ hand-made edge cases
tmp = Path(tempfile.mkdtemp(prefix="labfiles-test-"))
try:
    labfiles, originals, expect = {}, {}, {}
    for n, (name, (text, packed)) in enumerate(CASES.items()):
        p = tmp / f"lab{n}" / "uv.lock"
        p.parent.mkdir(parents=True)
        p.write_bytes(text.encode("utf-8"))
        path = f"lab{n}/uv.lock"
        labfiles[f"lab{n}"] = [{"path": path, "text": p.read_bytes().decode("utf-8"), "_file": p},
                               {"path": f"lab{n}/README.md", "text": "not a lock file\n", "_file": None}]
        originals[path], originals[f"lab{n}/README.md"] = text.encode("utf-8"), b"not a lock file\n"
        expect[path] = (name, packed)
    blocks, stats, entries = run_case_set(labfiles, originals, "edge cases")
    for f in entries:
        if f["path"] in expect:
            name, packed = expect[f["path"]]
            check(("lock" in f) == packed and ("text" in f) == (not packed), f"{name}: expected {'packed' if packed else 'text'}, got {sorted(f)}")
        else:
            check("text" in f and "lock" not in f, f"{f['path']}: only uv.lock files are packed")
    by = {f["path"]: f for f in entries}
    first, second = by["lab0/uv.lock"]["lock"]["blocks"], by["lab1/uv.lock"]["lock"]["blocks"]
    check(sorted(first) == sorted(second), f"the same three packages in another order share their blocks ({first} vs {second})")
    check(blocks[first[-1]] == C, "a block that ends its file is stored like any other block")

    # a lock file that changed on disk after it was read stops the build
    p = tmp / "changed" / "uv.lock"
    p.parent.mkdir()
    p.write_bytes((HEAD + A).encode("utf-8"))
    bad = {"changed": [{"path": "changed/uv.lock", "text": HEAD + A.replace("4.12.0", "4.13.0"), "_file": p}]}
    try:
        build.pack_lockfiles(bad)
        failures.append("a rebuilt lock file that differs from the file on disk did not stop the build")
    except SystemExit as e:
        check("not byte-identical" in str(e), f"unexpected message: {e}")
finally:
    shutil.rmtree(tmp, ignore_errors=True)

# ------------------------------------------------------------------ every uv.lock in labs/
labfiles, originals = {}, {}
for p in sorted((ROOT / "labs").rglob("uv.lock")):
    rel = p.relative_to(ROOT / "labs")
    if any(part in build.SKIP_DIRS for part in rel.parts):
        continue
    try:
        data = p.read_bytes()
        text = data.decode("utf-8")
    except (OSError, UnicodeDecodeError):
        continue
    labfiles[str(rel.parent)] = [{"path": rel.as_posix(), "text": text, "_file": p}]
    originals[rel.as_posix()] = data
if labfiles:
    blocks, stats, entries = run_case_set(labfiles, originals, "labs/")
    packed = [f for f in entries if "lock" in f]
    check(len(packed) == len(entries), f"{len(entries) - len(packed)} lab lock file(s) were not packed")
    check(stats["blocks"] < stats["refs"], "no block is shared between the labs' lock files")
    digest = hashlib.sha256(b"".join(originals[k] for k in sorted(originals))).hexdigest()[:12]
    print(f"labfiles: {stats['files']} lab lock files ({stats['raw'] / 1e6:.2f} MB, sha256 {digest}) as {stats['refs']} "
          f"references to {stats['blocks']} blocks ({stats['unique'] / 1e6:.2f} MB)")

print(f"labfiles: {len(CASES)} edge cases and the labs' lock files, {len(failures)} failure(s)")
for f in failures:
    print("  FAIL", f)
sys.exit(1 if failures else 0)
