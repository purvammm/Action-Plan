"""Step 1: Okapi BM25 for the lexical leg (lexical.BM25). Lessons 4.5 and 6.1."""
from __future__ import annotations

import math

import numpy as np
import pytest

DOCS = [["e-17", "water", "ingress", "charging", "port"], ["battery", "charging", "port", "cover"],
        ["tyre", "pressure", "front", "rear"], ["charging", "time", "fastcharge"], ["brake", "pads", "front"]]


def test_tokenizer_keeps_codes_and_devanagari():
    from mitra_v1 import lexical
    assert lexical.tokenize("E-17 after rain; charging PAUSED") == ["e-17", "after", "rain", "charging", "paused"]
    assert lexical.tokenize("डैशबोर्ड पर E-34 दिख रहा है")[:3] == ["डैशबोर्ड", "पर", "e-34"]


def test_step1a_idf_follows_okapi_with_a_floor():
    from mitra_v1 import lexical
    bm = lexical.BM25(DOCS)
    n = 5
    assert bm.idf["tyre"] == pytest.approx(math.log(n - 1 + 0.5) - math.log(1 + 0.5))
    raw = {t: math.log(n - df + 0.5) - math.log(df + 0.5) for t, df in bm.df.items()}
    floor = 0.25 * sum(raw.values()) / len(raw)
    assert raw["charging"] < 0, "charging is in 3 of 5 documents"
    assert bm.idf["charging"] == pytest.approx(floor), "a negative idf becomes 0.25 x the mean idf"
    assert raw["port"] > 0 and bm.idf["port"] == pytest.approx(raw["port"]), "port is in 2 of 5 documents"


def test_step1b_scores_by_hand():
    from mitra_v1 import lexical
    bm = lexical.BM25(DOCS)
    s = bm.scores(["water", "port"])
    assert s.shape == (5,) and s.dtype == float
    avgdl = np.mean([len(d) for d in DOCS])

    def part(term, tf, dl):
        return bm.idf[term] * tf * 2.5 / (tf + 1.5 * (1 - 0.75 + 0.75 * dl / avgdl))
    assert s[0] == pytest.approx(part("water", 1, 5) + part("port", 1, 5))
    assert s[1] == pytest.approx(part("port", 1, 4))
    assert s[1] > 0 and s[2] == s[3] == s[4] == 0.0


def test_step1b_repeated_and_unknown_tokens():
    from mitra_v1 import lexical
    bm = lexical.BM25(DOCS)
    once, twice = bm.scores(["tyre"]), bm.scores(["tyre", "tyre"])
    assert twice[2] == pytest.approx(2 * once[2]), "a repeated query token counts each time"
    assert not bm.scores(["solar"]).any(), "a token that is in no document adds nothing"


def test_step1_matches_rank_bm25_when_installed(chunks):
    """The lessons scored with rank-bm25's BM25Okapi; the same chunks must give the same scores."""
    rank_bm25 = pytest.importorskip("rank_bm25")
    from mitra_v1 import lexical
    docs = [lexical.tokenize(c.embed_text) for c in chunks[:60]]
    mine, ref = lexical.BM25(docs), rank_bm25.BM25Okapi(docs)
    for q in ("E-17 water ingress", "front brake pads Swift Pro price", "kitna time lagta hai"):
        assert np.allclose(mine.scores(lexical.tokenize(q)), ref.get_scores(lexical.tokenize(q)))


def test_step1_exact_code_lookup_on_the_corpus(chunks):
    """Why the lexical leg exists: a code is one rare token, so BM25 finds its entry first (lesson 4.5)."""
    from mitra_v1 import lexical
    readable = [c for c in chunks if c.access == "public" and c.valid_to is None]
    bm = lexical.BM25([lexical.tokenize(c.embed_text) for c in readable])
    best = readable[int(np.argmax(bm.scores(lexical.tokenize("What does code E-28 indicate?"))))]
    assert best.id == "error-code-reference#e-28"
