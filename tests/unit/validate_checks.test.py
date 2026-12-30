"""Unit tests for the validator's A13 checks (tools/validate.py): shut-down models, retired services and model IDs
that are not in the dated matrix fail anywhere in the content except "What changed in 2026" (changed.yaml).

Each case runs walk_text on one small object, as the validator does for a lesson (allow_retired=False) or for
changed.yaml (allow_retired=True), and compares the errors it reports.

    /root/.cache/venvs/course/bin/python tests/unit/validate_checks.test.py      (exit code 1 on any failure)
"""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "tools"))
import validate as V  # noqa: E402

MODELS = {"local.small": {"key": "local.small", "id": "qwen3.5:4b"},
          "openai.embed": {"key": "openai.embed", "id": "text-embedding-3-small"}}
DATA = {"facts": {}, "changed": None}
LESSON, CHANGED = False, True

# (name, allow_retired, object, substrings that must each appear in some error; [] = no error at all)
CASES = [
    ("shut-down model in prose", LESSON, {"how": "Teams that started on gpt-4o moved."},
     ["retired name 'gpt-4o'", "hard-coded model ID 'gpt-4o'"]),
    ("shut-down model in a code span", LESSON, {"how": "Old guides pass `gpt-4o-mini`."},
     ["retired name 'gpt-4o-mini'", "'gpt-4o-mini' in a code span or block is not in the model matrix"]),
    ("shut-down model in example code", LESSON, {"example": {"tabs": [{"code": 'MODEL = "gpt-4.1"'}]}},
     ["retired name 'gpt-4.1'", "model ID 'gpt-4.1' in code is not in the model matrix"]),
    ("retired service in prose", LESSON, {"how": "Prototype on GitHub Models."}, ["retired name 'GitHub Models'"]),
    ("retired service wrapped onto the next line", LESSON, {"how": "Prototype on GitHub\nModels first."},
     ["retired name 'GitHub Models'"]),
    ("retired service wrapped with indentation", LESSON, {"production": "Built on the Assistants\n  API."},
     ["retired name 'Assistants API'"]),
    ("retired service in a mistake's fix", LESSON, {"mistakes": [{"mistake": "x", "fix": "Leave the Agent Builder."}]},
     ["retired name 'Agent Builder'"]),
    ("model ID not in the matrix, prose", LESSON, {"how": "Compare with claude-sonnet-4-5."},
     ["hard-coded model ID 'claude-sonnet-4-5'"]),
    ("model ID not in the matrix, code span", LESSON, {"how": "Compare with `gemini-2.5-pro`."},
     ["'gemini-2.5-pro' in a code span or block is not in the model matrix"]),
    ("model ID not in the matrix, fenced block in prose", LESSON,
     {"how": "Pull it:\n\n```console\n$ ollama pull llama3.2:3b\n```"},
     ["'llama3.2:3b' in a code span or block is not in the model matrix"]),
    ("model ID not in the matrix, example code", LESSON, {"example": {"tabs": [{"code": 'MODEL = "qwen2.5:7b"'}]}},
     ["model ID 'qwen2.5:7b' in code is not in the model matrix"]),
    ("embedding model ID not in the matrix, prose", LESSON, {"how": "Re-embed with text-embedding-3-large."},
     ["hard-coded model ID 'text-embedding-3-large'"]),
    ("model ID in the matrix, code span", LESSON, {"how": "Pull `qwen3.5:4b` and `text-embedding-3-small`."}, []),
    ("model ID in the matrix, example code", LESSON, {"example": {"tabs": [{"code": 'm = "qwen3.5:4b".'}]}}, []),
    ("model ID in the matrix hard-coded in prose", LESSON, {"how": "Pull qwen3.5:4b first."},
     ["hard-coded model ID 'qwen3.5:4b'"]),
    ("tokens instead of names", LESSON, {"how": "Use {{model:local.small}}; see {{changed:github-models}}."}, []),
    ("a placeholder tag is not a model ID", LESSON, {"how": "`Ollama serves qwen3.5:... with digest ...`"}, []),
    ("changed.yaml: shut-down models in prose", CHANGED, {"summary": "OpenAI shut down gpt-4o and gpt-4.1-mini."}, []),
    ("changed.yaml: past model IDs in code spans", CHANGED, {"summary": "Snapshots `gpt-4o-mini`, `gpt-5`, `o3`."}, []),
    ("changed.yaml: retired services, wrapped too", CHANGED,
     {"summary": "GitHub Models closed; the Assistants\n  API and OpenAI Evals shut down."}, []),
    ("changed.yaml: a current-looking ID in plain prose still needs a token", CHANGED,
     {"summary": "Move to claude-sonnet-4-5."}, ["hard-coded model ID 'claude-sonnet-4-5'"]),
]


# unlisted_model_ids on lab files, recordings and outputs (check_outside_content): (name, text, IDs it must report)
ID_CASES = [
    ("a model ID that is not in the matrix", 'MODEL = "claude-sonnet-4-5"', ["claude-sonnet-4-5"]),
    ("a model ID in the matrix", 'route = "ollama:qwen3.5:4b"', []),
    ("a glob pattern over model IDs", '("openai", "gpt-6*astra*", Caps(...))', []),
    ("a llama.cpp Prometheus metric", "llamacpp:prompt_tokens_total 1024", []),
    ("a fixture file under a provider folder", 'load("fixtures/openai/stream-cut.sse")', []),
    ("a Hugging Face repo that is not in the matrix", 'BASE = "Qwen/Qwen2.5-1.5B-Instruct"', ["Qwen/Qwen2.5-1.5B-Instruct"]),
]


def main() -> int:
    failures = 0
    for name, text, want in ID_CASES:
        got = V.unlisted_model_ids(text, MODELS)
        if got != want:
            failures += 1
            print(f"FAIL {name}\n  want: {want}\n  got:  {got}")
    for name, allow_retired, obj, want in CASES:
        rep = V.Report()
        V.walk_text(rep, "case", obj, DATA, MODELS, allow_retired=allow_retired)
        errs = rep.errors
        missing = [w for w in want if not any(w in e for e in errs)]
        extra = [] if want else errs
        if missing or extra or (want and not errs):
            failures += 1
            print(f"FAIL {name}\n  missing: {missing}\n  errors:  {errs}")
    print(f"validator A13 checks: {len(CASES) + len(ID_CASES)} cases, {failures} failure(s)")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
