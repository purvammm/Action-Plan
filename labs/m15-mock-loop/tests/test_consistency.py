"""The lab against the course it sits in: the rubric is the shared one in src/content/interview/mocks.yaml, every
lesson, lab, checkpoint and question the lab links to exists with the title the scorecard prints, and the lab page
shows the same fix map as rubric.toml. Skipped when the course content is not next to the lab (the app's download
holds only this folder)."""
from __future__ import annotations

import re
import warnings
from pathlib import Path

import pytest

import score

LAB = Path(score.__file__).resolve().parent
REPO = LAB.parent.parent
CONTENT = REPO / "src" / "content"
if not (CONTENT / "interview" / "mocks.yaml").is_file():
    pytest.skip("the course content (src/content) is not next to this lab", allow_module_level=True)
yaml = pytest.importorskip("yaml")

RUBRIC = score.load_rubric()
PARALLEL = {"m15-lab1"}          # lab 15a's page, built alongside this lab: warn while it is missing
DOCS = sorted([LAB / "README.md", *LAB.glob("deep-dive/*.md"), *LAB.glob("coding/*.md")])
LINK = re.compile(r"#/(learn/m\d\d/l\d+|practice/lab/m\d\d-lab\d|session/m\d\d-checkpoint|interview/q/iq-[a-z-]+-\d+"
                  r"|interview/mock/[a-z-]+|projects/P\d|practice/sim/[a-z]+|practice/drill/[a-z0-9-]+)")


def load(path: Path):
    with open(path, encoding="utf-8") as f:
        return yaml.safe_load(f)


@pytest.fixture(scope="module")
def mocks():
    return load(CONTENT / "interview" / "mocks.yaml")


@pytest.fixture(scope="module")
def course():
    """{id: "num title"} for every lesson, lab page and checkpoint, plus the question ids and the drill ids."""
    titles = {}
    for mod_dir in sorted(CONTENT.glob("m[0-9][0-9]")):
        for f in mod_dir.glob("l[0-9]*.yaml"):
            d = load(f)
            titles[d["id"]] = f"{d['num']} {d['title']}"
        for f in mod_dir.glob("lab[0-9]*.yaml"):
            d = load(f)
            titles[d["id"]] = f"{d['num']} {d['title']}"
        module = load(mod_dir / "module.yaml")
        cp = module.get("checkpoint") or {}
        if cp.get("id"):
            titles[cp["id"]] = cp["title"]
    questions = set()
    for f in (CONTENT / "interview").glob("questions-*.yaml"):
        questions |= {q["id"] for q in load(f)["questions"]}
    drills = {d["id"] for d in load(CONTENT / "interview" / "drills.yaml")["drills"]}
    return titles, questions, drills


def test_the_rubric_is_the_course_rubric(mocks):
    shared = mocks["rubric"]
    assert RUBRIC.pass_rule == shared["pass_rule"]
    assert [d.id for d in RUBRIC.dimensions] == [d["id"] for d in shared["dimensions"]]
    for mine, theirs in zip(RUBRIC.dimensions, shared["dimensions"], strict=True):
        assert mine.label == theirs["label"], mine.id
        assert mine.anchors == {str(k): v for k, v in theirs["anchors"].items()}, mine.id


def test_the_app_formats_the_scorecard_names_exist(mocks):
    formats = {f["id"]: f["title"] for f in mocks["formats"]}
    for _, _, fmt, title in score.ROUNDS:
        assert formats.get(fmt) == title, fmt


def test_every_fix_exists_with_the_title_the_scorecard_prints(course):
    titles, questions, _ = course
    for d in RUBRIC.dimensions:
        for ref in d.lessons + d.labs:
            if ref not in titles and ref in PARALLEL:
                warnings.warn(f"{ref}'s lab page is not in src/content yet; its title is not checked")
                continue
            assert titles.get(ref) == RUBRIC.titles[ref], ref
        for ref in d.questions:
            assert ref in questions, ref


def test_every_link_in_the_lab_documents_resolves(course, mocks):
    titles, questions, drills = course
    formats = {f["id"] for f in mocks["formats"]}
    seen = 0
    for doc in DOCS:
        for target in LINK.findall(doc.read_text(encoding="utf-8")):
            seen += 1
            kind, _, ref = target.partition("/")
            if kind == "learn":
                module, lesson = ref.split("/")
                assert f"{module}-{lesson}" in titles, (doc.name, target)
            elif target.startswith("practice/lab/"):
                ref = target.rsplit("/", 1)[1]
                assert ref in titles or ref in PARALLEL, (doc.name, target)
            elif kind == "session":
                assert ref in titles, (doc.name, target)
            elif target.startswith("interview/q/"):
                assert target.rsplit("/", 1)[1] in questions, (doc.name, target)
            elif target.startswith("interview/mock/"):
                assert target.rsplit("/", 1)[1] in formats, (doc.name, target)
            elif target.startswith("practice/drill/"):
                assert target.rsplit("/", 1)[1] in drills, (doc.name, target)
    assert seen >= 5                      # the pattern found the links the documents carry


def test_bank_ids_named_in_the_lab_documents_exist(course):
    _, questions, _ = course
    for doc in DOCS:
        for ref in re.findall(r"\biq-[a-z]+(?:-[a-z]+)*-\d\d\b", doc.read_text(encoding="utf-8")):
            assert ref in questions, (doc.name, ref)


def test_the_lab_page_shows_this_fix_map():
    page = (CONTENT / "m15" / "lab2.yaml").read_text(encoding="utf-8")
    for row in score.map_table(RUBRIC).splitlines():
        assert row in page, row
