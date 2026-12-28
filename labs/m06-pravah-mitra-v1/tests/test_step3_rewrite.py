"""Step 3: query transformation (rewrite.added_entities, rewrite.plan_query) on top of the given language
detection. Lesson 6.2."""
from __future__ import annotations


class FakeRewriter:
    """Returns scripted rewrites and remembers what it was asked."""

    def __init__(self, condensed="", english=""):
        self.condensed, self.english, self.asked = condensed, english, []

    def condense(self, history, question):
        self.asked.append(("condense", question))
        return self.condensed

    def translate(self, text):
        self.asked.append(("translate", text))
        return self.english


HISTORY = [{"role": "user", "content": "My Swift Pro shows E-17 after I rode through a waterlogged underpass."},
           {"role": "assistant", "content": "E-17 means water was detected at the charging port."}]


def test_language_detection_matches_every_label(questions):
    from mitra_v1 import rewrite
    wrong = [q["id"] for q in questions if rewrite.detect_language(q["question"]) != q["language"]]
    assert not wrong, f"detected language differs from the label for {wrong}"
    assert rewrite.detect_language("Swift Pro की बैटरी") == "hi"
    assert rewrite.detect_language("E-06 aa raha hai, iska matlab kya hai?") == "hinglish"
    assert rewrite.detect_language("Is the Baner centre open on Sunday?") == "en"


def test_step3a_entity_check():
    from mitra_v1 import rewrite
    assert rewrite.added_entities("Swift के पिछले ब्रेक शू", "rear brake shoes on a Swift or Swift Pro") == ["swift pro"]
    assert rewrite.added_entities("Swift Pro E-31 repair cost", "Honda Swift Pro E-31 repair") == ["honda"]
    assert rewrite.added_entities("E-17 at Kondapur", "Reporting E-17 at the Kondapur centre") == []


def test_step3b_follow_up_is_condensed():
    from mitra_v1 import rewrite
    rw = FakeRewriter(condensed="How do I report the E-17 error code on my Swift Pro?")
    p = rewrite.plan_query("How do I report it?", HISTORY, True, True, rw)
    assert p.condensed == "How do I report the E-17 error code on my Swift Pro?"
    assert p.dense == [p.condensed] and p.lexical == p.condensed and p.question == "How do I report it?"
    assert rw.asked == [("condense", "How do I report it?")], "English after condensing: no translation"
    assert p.search == p.condensed


def test_step3b_a_rewrite_that_adds_an_entity_is_refused():
    from mitra_v1 import rewrite
    rw = FakeRewriter(condensed="How do I report E-17 on my Swift Pro at Hadapsar?")
    p = rewrite.plan_query("How do I report it?", HISTORY, True, True, rw)
    assert p.condensed is None and p.dense == ["How do I report it?"] and p.lexical == "How do I report it?"
    assert p.refused == ["condense: hadapsar"]


def test_step3b_hindi_is_translated_for_bm25_and_both_go_to_the_vectors():
    from mitra_v1 import rewrite
    q = "Swift Pro को FastCharge से चार्ज करने का भुगतान कैसे होता है?"
    rw = FakeRewriter(english="How do I pay to charge the Swift Pro with FastCharge?")
    p = rewrite.plan_query(q, [], True, True, rw)
    assert p.language == "hi" and p.english.startswith("How do I pay")
    assert p.dense == [q, p.english] and p.lexical == p.english


def test_step3b_flags_and_plain_english():
    from mitra_v1 import rewrite
    rw = FakeRewriter(condensed="unused", english="unused")
    p = rewrite.plan_query("What does E-28 mean?", [], True, True, rw)
    assert (p.dense, p.lexical, rw.asked) == (["What does E-28 mean?"], "What does E-28 mean?", [])
    p = rewrite.plan_query("How do I report it?", HISTORY, False, False, rw)
    assert p.dense == ["How do I report it?"] and rw.asked == [], "flags off: no rewrite at all"
    rw = FakeRewriter(english="What does E-06 mean while charging on a Swift Pro?")
    p = rewrite.plan_query("E-06 aa raha hai charging ke time", [], True, True, rw)
    assert p.english is None and p.refused == ["translate: swift pro"] and p.lexical.startswith("E-06 aa")
