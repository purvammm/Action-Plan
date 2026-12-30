"""Tests for score.py: the pass rule, the tie-break, the links, the checks on a score file and the outputs."""
from __future__ import annotations

import copy
import json
import tomllib
from datetime import date, datetime
from pathlib import Path

import pytest

import score

ROOT = Path(score.__file__).resolve().parent
RUBRIC = score.load_rubric()
DIMS = [d.id for d in RUBRIC.dimensions]


def sample_data() -> dict:
    with open(ROOT / "scores" / "sample.toml", "rb") as f:
        return tomllib.load(f)


def data_with(deep: list[int], code: list[int]) -> dict:
    data = sample_data()
    for dim, d, c in zip(DIMS, deep, code, strict=True):
        data["deep_dive"][dim]["score"] = d
        data["coding"][dim]["score"] = c
    return data


def card_for(deep: list[int], code: list[int]) -> dict:
    record, problems = score.parse_scores(data_with(deep, code), RUBRIC)
    assert problems == []
    return score.score(record, RUBRIC)


def weakest(card: dict) -> list[str]:
    return [w["dimension"] for w in card["weakest"]]


# ----------------------------------------------------------------------------------------------- the rubric

def test_rubric_has_the_eight_dimensions_with_four_anchors_and_fixes():
    assert DIMS == ["framing", "architecture", "depth", "evaluation", "safety", "cost", "operations", "communication"]
    for d in RUBRIC.dimensions:
        assert sorted(d.anchors) == ["1", "2", "3", "4"] and all(v.strip() for v in d.anchors.values())
        assert d.lessons and d.labs and d.questions and d.practise.strip()
        for ref in d.lessons + d.labs + d.questions:
            assert ref in RUBRIC.titles, ref
    assert RUBRIC.pass_rule == "Pass at an average of 3 or more with no dimension at 1."


# ----------------------------------------------------------------------------------------------- the pass rule

@pytest.mark.parametrize(("scores", "passed"), [
    ([3] * 8, True),                       # exactly 3.00
    ([2, 4, 3, 3, 3, 3, 3, 3], True),      # 24 of 32, no 1
    ([1, 4, 4, 4, 3, 3, 3, 3], False),     # 3.125, but a 1
    ([3, 3, 3, 3, 3, 3, 3, 2], False),     # 2.875
    ([4] * 8, True),
])
def test_pass_rule_at_the_boundary(scores, passed):
    result = score.round_result(dict(zip(DIMS, scores, strict=True)), 8)
    assert result["pass"] is passed
    assert result["out_of"] == 32 and result["average"] == sum(scores) / 8


def test_the_loop_passes_only_when_both_rounds_pass():
    assert card_for([3] * 8, [3] * 8)["loop_pass"] is True
    card = card_for([3] * 8, [3, 3, 3, 3, 3, 3, 3, 2])
    assert card["rounds"]["deep_dive"]["pass"] and not card["rounds"]["coding"]["pass"] and not card["loop_pass"]


# ----------------------------------------------------------------------------------------------- the tie-break

def test_weakest_are_the_lowest_totals():
    card = card_for([4, 1, 4, 2, 4, 3, 4, 4], [4, 2, 4, 2, 4, 3, 4, 4])
    assert weakest(card) == ["architecture", "evaluation", "cost"]          # totals 3, 4 and 6; the rest 8
    assert card["ties"] == []


def test_tie_break_a_lower_single_score_ranks_first():
    #            framing arch depth eval safety cost ops comm
    card = card_for([4, 4, 2, 4, 4, 4, 4, 1], [4, 4, 3, 4, 4, 4, 4, 4])
    assert weakest(card)[:2] == ["communication", "depth"]                   # both 5: a 1 beats a 2
    assert card["ties"][0] == {"above": "communication", "below": "depth", "tied_on": ["total"],
                               "decided_by": "lowest single score"}


def test_tie_break_then_the_lower_deep_dive_score():
    card = card_for([4, 3, 4, 4, 4, 2, 4, 4], [4, 2, 4, 4, 4, 3, 4, 4])
    assert weakest(card)[:2] == ["cost", "architecture"]                     # both (2, 3): deep dive 2 first
    assert card["ties"][0]["decided_by"] == "deep-dive score"


def test_tie_break_last_the_rubric_order():
    card = card_for([4, 4, 4, 4, 2, 4, 2, 2], [4, 4, 4, 4, 3, 4, 3, 3])
    assert weakest(card) == ["safety", "operations", "communication"]
    assert [t["decided_by"] for t in card["ties"][:2]] == ["rubric's order", "rubric's order"]


def test_all_fours_still_name_three_and_say_so():
    card = card_for([4] * 8, [4] * 8)
    assert weakest(card) == ["framing", "architecture", "depth"]
    assert all(w["next_anchors"] == {} for w in card["weakest"])
    assert "Both rounds scored 4" in score.scorecard_md(card, RUBRIC)


def test_the_sample_ranks_as_the_illustrative_scorecard_explains():
    record, problems = score.parse_scores(sample_data(), RUBRIC)
    card = score.score(record, RUBRIC)
    assert problems == [] and weakest(card) == ["evaluation", "cost", "depth"]
    assert [(t["above"], t["below"], t["decided_by"]) for t in card["ties"]] == [
        ("evaluation", "cost", "rubric's order"), ("cost", "depth", "deep-dive score"),
        ("depth", "operations", "rubric's order")]
    assert card["rounds"]["deep_dive"]["average"] == 2.75 and not card["rounds"]["deep_dive"]["pass"]
    assert card["rounds"]["coding"]["average"] == 3.0 and card["rounds"]["coding"]["pass"]


# ----------------------------------------------------------------------------------------------- links

@pytest.mark.parametrize(("ref", "expected"), [
    ("m10-l3", "#/learn/m10/l3"), ("m10-lab1", "#/practice/lab/m10-lab1"), ("m15-lab2", "#/practice/lab/m15-lab2"),
    ("m12-checkpoint", "#/session/m12-checkpoint"), ("iq-evals-04", "#/interview/q/iq-evals-04"),
])
def test_links_use_the_app_routes(ref, expected):
    assert score.route(ref) == expected


def test_every_weak_area_links_lessons_labs_and_questions():
    card = card_for([2] * 8, [3] * 8)
    for w in card["weakest"]:
        dim = next(d for d in RUBRIC.dimensions if d.id == w["dimension"])
        assert [x["id"] for x in w["lessons"]] == list(dim.lessons)
        assert [x["id"] for x in w["labs"]] == list(dim.labs)
        assert [x["id"] for x in w["questions"]] == list(dim.questions)
        for item in w["lessons"] + w["labs"] + w["questions"]:
            assert item["route"].startswith("#/") and item["title"]
        assert w["next_anchors"] == {"3": dim.anchors["3"], "4": dim.anchors["4"]}


def test_the_map_has_one_row_per_dimension():
    table = score.map_table(RUBRIC).splitlines()
    assert table[0] == "| Dimension | Lessons | Labs | Question bank |" and len(table) == 2 + 8
    assert table[2].startswith("| Problem framing | [15.1](#/learn/m15/l1)")


# ----------------------------------------------------------------------------------------------- checking a score file

def test_the_template_lists_every_blank_at_once():
    with open(ROOT / "scores" / "TEMPLATE.toml", "rb") as f:
        record, problems = score.parse_scores(tomllib.load(f), RUBRIC)
    assert record is None
    assert len(problems) == 2 + 16 + 16                     # who scored each round, 16 scores, 16 evidence lines
    assert "deep_dive.framing.score must be a whole number from 1 to 4, not 0" in problems


@pytest.mark.parametrize("bad", [5, 0, "3", True, 2.5, None])
def test_scores_must_be_whole_numbers_from_1_to_4(bad):
    data = sample_data()
    data["coding"]["safety"]["score"] = bad
    record, problems = score.parse_scores(data, RUBRIC)
    assert record is None and len(problems) == 1 and problems[0].startswith("coding.safety.score")


@pytest.mark.parametrize(("bad", "says"), [("", "is empty"), ("   ", "is empty"), ("line one\nline two", "one line"),
                                           ("x" * 201, "201 characters"), (3, "is empty")])
def test_evidence_is_one_short_line(bad, says):
    data = sample_data()
    data["deep_dive"]["cost"]["evidence"] = bad
    record, problems = score.parse_scores(data, RUBRIC)
    assert record is None and len(problems) == 1 and says in problems[0]


def test_missing_and_unknown_entries_are_named():
    data = sample_data()
    del data["coding"]
    data["deep_dive"]["speed"] = {"score": 3, "evidence": "fast"}
    del data["deep_dive"]["safety"]
    data["deep_dive"]["cost"]["comment"] = "extra"
    data["interviewer"] = "a friend"
    record, problems = score.parse_scores(data, RUBRIC)
    assert record is None
    text = "\n".join(problems)
    for needle in ("[coding] is missing", "unknown entry 'speed'", "[deep_dive.safety] is missing",
                   "unknown entry 'comment'", "unknown entry 'interviewer'"):
        assert needle in text, needle


def test_dates_and_kinds():
    for value, ok in ((date(2027, 2, 15), True), ("2027-02-15", True), (datetime(2027, 2, 15, 18, 30), True),
                      ("15/02/2027", False), (None, False)):
        data = sample_data()
        data["date"] = value
        record, problems = score.parse_scores(data, RUBRIC)
        assert (record is not None) is ok, value
        if ok:
            assert record["date"] == date(2027, 2, 15)
    data = sample_data()
    data["kind"] = "real"
    assert score.parse_scores(data, RUBRIC)[0] is None
    del data["kind"]                                          # the default is self-checked
    record, _ = score.parse_scores(data, RUBRIC)
    card = score.score(record, RUBRIC)
    assert card["label"] == "Self-checked"
    assert score.scorecard_md(card, RUBRIC).splitlines()[2].startswith("> **Self-checked.**")


# ----------------------------------------------------------------------------------------------- outputs

def test_app_entry_puts_the_round_with_more_low_scores_last():
    card = card_for([2, 2, 3, 3, 3, 3, 3, 3], [3, 3, 3, 3, 3, 3, 3, 2])
    assert [e["format"] for e in card["app_entry"]] == ["coding", "project-deep-dive"]
    card = card_for([3] * 8, [2, 2, 3, 3, 3, 3, 3, 3])
    assert [e["format"] for e in card["app_entry"]] == ["project-deep-dive", "coding"]
    card = card_for([3] * 8, [3] * 8)                         # a tie: the deep dive goes last
    assert [e["round"] for e in card["app_entry"]] == ["coding", "deep_dive"]
    assert card["app_entry"][1]["scores"] == card["rounds"]["deep_dive"]["scores"]


def test_outputs_equal_the_shipped_illustrative_scorecard(tmp_path):
    record, _ = score.parse_scores(sample_data(), RUBRIC)
    md, js = score.write_outputs(score.score(record, RUBRIC), RUBRIC, tmp_path)
    assert md.read_bytes() == (ROOT / "examples" / "illustrative-scorecard.md").read_bytes()
    assert js.read_bytes() == (ROOT / "examples" / "illustrative-scorecard.json").read_bytes()
    card = json.loads(js.read_text(encoding="utf-8"))
    assert card["label"] == "Illustrative (not a real interview)" and card["lab"] == "m15-lab2"
    assert md.read_text(encoding="utf-8").splitlines()[2].startswith("> **Illustrative (not a real interview).**")


def test_cli_exit_codes(tmp_path, capsys):
    assert score.main([str(ROOT / "scores" / "sample.toml"), "--out", str(tmp_path)]) == 0
    assert (tmp_path / "scorecard.md").exists() and (tmp_path / "scorecard.json").exists()
    assert "weakest: evaluation plan, cost and latency reasoning and retrieval and agent depth" in capsys.readouterr().out
    assert score.main([str(ROOT / "scores" / "TEMPLATE.toml"), "--out", str(tmp_path / "t")]) == 2
    assert "34 problems" in capsys.readouterr().out
    assert score.main([str(tmp_path / "missing.toml")]) == 2
    broken = tmp_path / "broken.toml"
    broken.write_text("candidate = \n", encoding="utf-8")
    assert score.main([str(broken)]) == 2 and "not valid TOML" in capsys.readouterr().out
    assert score.main(["--map"]) == 0
    assert capsys.readouterr().out == score.map_table(RUBRIC)


def test_scoring_does_not_change_the_record():
    record, _ = score.parse_scores(sample_data(), RUBRIC)
    before = copy.deepcopy(record)
    score.score(record, RUBRIC)
    assert record == before
