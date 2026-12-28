"""Lab 6's versioned prompts (prompts/<id>.md), in lab 5's format: YAML front matter, then the template.

The generation prompts are lab 5's own files (mitra-answer.v1, mitra-repair.v1), unchanged, so that every
difference between v0 and v1 comes from retrieval. Lab 6 adds two rewrite prompts and two judges in two versions (v1
superseded, still replayable; v2 behind every gate). The course's prompt library (src/content/prompts/m06.yaml)
shows the six templates character for character; tests/test_fixtures_and_prompts.py checks it.
"""
from __future__ import annotations

import re

import yaml

from . import config as C
from mitra.answer import Prompt  # noqa: E402  (config has put lab 5's package on the path)

CONDENSE, TRANSLATE = "mitra-condense.v1", "mitra-translate.v2"
JUDGE_PROMPTS = {"v1": ("mitra-judge-faithfulness.v1", "mitra-judge-correctness.v1"),     # superseded, replayable
                 "v2": ("mitra-judge-faithfulness.v2", "mitra-judge-correctness.v2")}     # behind every gate
FAITHFULNESS, CORRECTNESS = JUDGE_PROMPTS["v2"]
ALL = [CONDENSE, TRANSLATE, *JUDGE_PROMPTS["v2"], *JUDGE_PROMPTS["v1"]]


def load_prompt(name: str) -> Prompt:
    """Read prompts/<name>.md: YAML front matter between two --- lines, then the template."""
    path = C.PROMPTS / f"{name}.md"
    text = path.read_text(encoding="utf-8").replace("\r\n", "\n")
    m = re.match(r"---\n(.*?)\n---\n(.*)", text, re.S)
    if not m:
        raise ValueError(f"{path.name}: expected YAML front matter between two --- lines")
    meta = yaml.safe_load(m.group(1))
    if meta["id"] != name:
        raise ValueError(f"{path.name} declares id {meta['id']!r}")
    return Prompt(id=meta["id"], version=int(meta["version"]), date=str(meta["date"]), template=m.group(2))
