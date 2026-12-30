"""Shared loader and helpers for the course content (YAML under src/content).

Used by tools/validate.py, tools/run_examples.py and tools/build.py.
"""
from __future__ import annotations

import re
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parent.parent
CONTENT = ROOT / "src" / "content"
OUTPUTS = ROOT / "research" / "example-outputs"
RECORDINGS = ROOT / "research" / "recordings"
LABS = ROOT / "labs"

TOKEN_RE = re.compile(r"\{\{\s*([a-z]+)\s*:\s*([^{}]+?)\s*\}\}")
TOKEN_KINDS = {"model", "modelname", "price", "ctx", "fact", "changed", "owasp", "usd", "diagram", "widget"}
WIDGET_IDS = {"tokeniser", "sampling", "embedmap", "chunking", "ragstep", "injection", "tracer",
              "scorecard", "costcalc", "gpucalc"}
KNOWN_MODEL_KEYS = {
    "openai.frontier", "openai.balanced", "openai.low", "anthropic.frontier", "anthropic.default",
    "anthropic.balanced", "anthropic.low", "google.frontier", "google.balanced", "google.low", "openai.embed",
    "local.small", "local.tiny", "local.medium", "local.oss",
    "local.embed", "hf.small", "hf.rerank", "hf.guard",
    "hf.ref.qwen35-4b", "hf.ref.qwen25-7b", "hf.ref.gpt-oss-20b", "local.tiny-bf16",
}
CHANGED_IDS = {"openai-assistants", "openai-evals", "openai-agent-builder", "openai-prompt-objects",
               "openai-finetuning", "openai-gpt4o-shutdown", "github-models", "hf-docker-spaces",
               "langfuse-v3"}

# Modules whose closing session is the phase checkpoint (A5/A6).
CHECKPOINT_MODULES = {"m03", "m06", "m09", "m12", "m15"}
# Number of lessons and labs per module (A6).
SYLLABUS = {
    "m01": (5, 1), "m02": (6, 1), "m03": (6, 1), "m04": (5, 1), "m05": (6, 1),
    "m06": (5, 1), "m07": (5, 1), "m08": (4, 1), "m09": (5, 1), "m10": (5, 1),
    "m11": (6, 1), "m12": (7, 2), "m13": (5, 1), "m14": (4, 1), "m15": (4, 2),
}


class Dup(yaml.SafeLoader):
    """SafeLoader that rejects duplicate mapping keys (a common YAML authoring bug)."""


def _construct_mapping(loader, node, deep=False):
    seen = set()
    for key_node, _ in node.value:
        key = loader.construct_object(key_node, deep=deep)
        if key in seen:
            raise yaml.constructor.ConstructorError(
                None, None, f"duplicate key {key!r}", key_node.start_mark)
        seen.add(key)
    return yaml.SafeLoader.construct_mapping(loader, node, deep=deep)


Dup.add_constructor(yaml.resolver.BaseResolver.DEFAULT_MAPPING_TAG, _construct_mapping)
# Keep dates as strings (YAML would turn 2026-12-23 into a date object).
Dup.yaml_implicit_resolvers = {
    k: [(tag, rx) for tag, rx in v if tag != "tag:yaml.org,2002:timestamp"]
    for k, v in yaml.SafeLoader.yaml_implicit_resolvers.items()
}


def load_yaml(path: Path):
    with open(path, encoding="utf-8") as fh:
        return yaml.load(fh, Loader=Dup)


def _lesson_sort_key(p: Path):
    m = re.match(r"([a-z]+)(\d+)", p.stem)
    return (m.group(1), int(m.group(2))) if m else (p.stem, 0)


def load_content(root: Path = CONTENT, errors: list | None = None):
    """Load every YAML file. Parse errors are appended to `errors` (if given) instead of raising."""
    errs = errors if errors is not None else []
    data = {"course": None, "matrix": None, "changed": None, "facts": {}, "fact_files": {},
            "modules": {}, "interview": {}, "reference": {}, "projects": {}, "prompts": {},
            "files": {}}

    def load(path):
        try:
            doc = load_yaml(path)
            data["files"][str(path.relative_to(ROOT))] = doc
            return doc
        except Exception as exc:  # noqa: BLE001 - report every parse error
            errs.append(f"{path.relative_to(ROOT)}: YAML error: {exc}")
            return None

    for name in ("course", "matrix", "changed"):
        p = root / f"{name}.yaml"
        if p.exists():
            data[name] = load(p)
    # Extra matrix files (matrix-*.yaml) add models; a key defined twice is an error.
    for p in sorted(root.glob("matrix-*.yaml")):
        extra = load(p)
        if isinstance(extra, dict):
            if data["matrix"] is None:
                data["matrix"] = {"models": []}
            have = {m.get("key") for m in data["matrix"].get("models", []) if isinstance(m, dict)}
            for m in extra.get("models", []) or []:
                if isinstance(m, dict) and m.get("key") in have:
                    errs.append(f"{p.relative_to(ROOT)}: model key {m.get('key')} already defined")
                else:
                    data["matrix"].setdefault("models", []).append(m)
    for p in sorted((root / "facts").glob("*.yaml")) if (root / "facts").exists() else []:
        doc = load(p)
        if isinstance(doc, list):
            data["fact_files"][p.name] = doc
            for f in doc:
                if isinstance(f, dict) and "key" in f:
                    data["facts"][f["key"]] = f | {"_file": str(p.relative_to(ROOT))}
    for mdir in sorted(root.glob("m[0-9][0-9]")):
        mid = mdir.name
        mod = {"id": mid, "module": None, "lessons": [], "labs": [], "facts": []}
        if (mdir / "module.yaml").exists():
            mod["module"] = load(mdir / "module.yaml")
        for p in sorted(mdir.glob("l[0-9]*.yaml"), key=_lesson_sort_key):
            doc = load(p)
            if doc is not None:
                mod["lessons"].append((p, doc))
        for p in sorted(mdir.glob("lab[0-9]*.yaml"), key=_lesson_sort_key):
            doc = load(p)
            if doc is not None:
                mod["labs"].append((p, doc))
        if (mdir / "facts.yaml").exists():
            doc = load(mdir / "facts.yaml") or []
            mod["facts"] = doc
            for f in doc if isinstance(doc, list) else []:
                if isinstance(f, dict) and "key" in f:
                    data["facts"][f["key"]] = f | {"_file": str((mdir / "facts.yaml").relative_to(ROOT))}
        data["modules"][mid] = mod
    for group in ("interview", "reference", "projects", "prompts"):
        gdir = root / group
        if gdir.exists():
            for p in sorted(gdir.glob("*.yaml")):
                doc = load(p)
                if doc is not None:
                    data[group][p.stem] = doc
    return data


def matrix_models(matrix) -> dict:
    """Return {key: entry} from matrix.yaml (entries under `models`)."""
    out = {}
    if isinstance(matrix, dict):
        for m in matrix.get("models", []) or []:
            if isinstance(m, dict) and m.get("key"):
                out[m["key"]] = m
    return out


def substitute_code_tokens(text: str, matrix, facts: dict | None = None) -> str:
    """Resolve tokens inside code before it runs or is shown.

    {{model:key}} -> model ID; {{modelname:key}} -> marketing name;
    {{price:key:input|cached_input|output}} -> the dated USD price per 1M tokens as a plain number;
    {{fact:key}} -> the fact's `number` when it has one (e.g. fx.usd_inr), else its value;
    {{usd:x}} -> x. Unknown tokens are left as they are (the validator reports them).
    """
    models = matrix_models(matrix)
    facts = facts or {}

    def rep(m):
        kind, arg = m.group(1), m.group(2).strip()
        if kind == "model" and arg in models:
            return str(models[arg].get("id"))
        if kind == "modelname" and arg in models:
            return str(models[arg].get("name"))
        if kind == "price":
            key, _, field = arg.partition(":")
            v = ((models.get(key) or {}).get("price") or {}).get(field or "input")
            if v is not None:
                return f"{float(v):g}"
        if kind == "fact" and arg in facts:
            f = facts[arg]
            return f"{f['number']:g}" if isinstance(f.get("number"), (int, float)) else str(f.get("value"))
        if kind == "usd":
            return arg
        return m.group(0)

    return TOKEN_RE.sub(rep, text)


def iter_strings(obj, path=""):
    """Yield (path, string) for every string inside a YAML structure."""
    if isinstance(obj, str):
        yield path, obj
    elif isinstance(obj, dict):
        for k, v in obj.items():
            yield from iter_strings(v, f"{path}.{k}" if path else str(k))
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            yield from iter_strings(v, f"{path}[{i}]")


def example_output_path(lesson_id: str, tab_id: str) -> Path:
    return OUTPUTS / f"{lesson_id}--{tab_id}.json"
