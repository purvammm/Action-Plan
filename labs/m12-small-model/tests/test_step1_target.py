"""Step 1: the compact routing target (data.routing_target)."""
import json

from pravah_router import config as C
from pravah_router import data as D


def test_first_ticket_exactly():
    row = next(r for r in D.load_split("train") if r["id"] == "TK-0001")
    assert D.routing_target(row) == ('{"centre":"unknown","error_codes":["E-32"],"issue_category":"roadside_assistance",'
                                     '"urgency":"high","human_reason":"roadside_help"}')


def test_order_and_values_for_every_training_ticket():
    for row in D.load_split("train"):
        text = D.routing_target(row)
        assert ", " not in text and ": " not in text, "compact separators: no spaces after , and :"
        obj = json.loads(text)
        assert list(obj) == list(C.ROUTING_FIELDS), "keys in config.ROUTING_FIELDS order"
        assert obj == {k: row["label"][k] for k in C.ROUTING_FIELDS}


def test_clean_training_split_drops_the_36_flips():
    assert len(D.load_split("train")) == 1164
    assert len(D.load_split("train", clean=False)) == 1200
