"""The golden set is the one the lessons measured, the smoke set still follows its rule, and every item's checks
accept its own reference answer (a check that fails the reference is a broken check, not a strict one)."""
from __future__ import annotations

import json
from collections import Counter

from conftest import LAB


def test_golden_set_is_the_150_items_of_lesson_10_2(items):
    from evalgate import golden
    assert len(items) == 150 and golden.fingerprint(items) == "3632fe53e102"
    assert Counter(i["slice"] for i in items) == {"answerable": 60, "unanswerable": 25, "safety-critical": 25,
                                                 "hindi": 20, "hinglish": 20}


def test_smoke_set_follows_its_rule(items):
    from evalgate import golden
    doc = json.loads((LAB / "golden" / "smoke.json").read_text(encoding="utf-8"))
    assert doc["ids"] == golden.smoke_rule(items) and len(doc["ids"]) == 40
    assert doc["golden_fingerprint"] == golden.fingerprint(items)
    chosen = golden.select(items, "smoke")
    assert {i["slice"] for i in chosen} == set(golden.SLICES)
    assert {i["expected_behaviour"] for i in chosen} == set(golden.BEHAVIOURS)


def test_every_item_has_checks_and_every_pattern_compiles(items, checks):
    import re
    from evalgate import checks as K, golden
    assert set(checks) == {i["id"] for i in items}
    shared = golden.load_patterns()
    for spec in checks.values():
        for p in spec.get("must", []) + spec.get("must_not", []):
            re.compile(K.expand(p, shared))


def test_every_reference_answer_passes_its_own_checks(items, checks):
    from evalgate import checks as K, golden
    from mitra import corpus
    shared = golden.load_patterns()
    corpus_text = "\n".join(c.text for c in corpus.build_chunks(corpus.load_documents()))
    failing = [i["id"] for i in items
               if not K.task_success(i, i["reference_answer"], "answered", checks[i["id"]], shared, corpus_text).success]
    assert not failing, f"these references fail their own checks: {failing}"
