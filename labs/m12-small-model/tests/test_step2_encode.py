"""Step 2: one training example as token ids and labels (train.encode), checked with a one-character-per-token
stand-in for the tokeniser."""
import pytest

from pravah_router import data as D
from pravah_router import prompts as P
from pravah_router import train as T


def row():
    return D.load_split("train")[0]


def test_loss_only_on_the_target(tok):
    ids, labels = T.encode(tok, "routing", "router.v1", row())
    prompt = P.render(tok, P.messages("routing", "router.v1", row()))
    answer = D.routing_target(row()) + "<|im_end|>"
    assert len(ids) == len(labels) == len(prompt) + len(answer)
    assert ids == [ord(c) for c in prompt + answer]
    assert labels[: len(prompt)] == [-100] * len(prompt), "no loss on the system prompt or the ticket"
    assert labels[len(prompt):] == [ord(c) for c in answer], "the target and <|im_end|> carry the loss"


def test_prompt_is_the_inference_prompt(tok):
    ids, labels = T.encode(tok, "routing", "router.v1", row())
    n_prompt = labels.count(-100)
    text = "".join(chr(i) for i in ids[:n_prompt])
    assert text.endswith("<|im_start|>assistant\n<think>\n\n</think>\n\n"), "thinking off, as at inference"


def test_shared_prefix_is_skipped(tok):
    prefix = T.prefix_ids(tok, "routing", "router-guide.v1")
    full_ids, full_labels = T.encode(tok, "routing", "router-guide.v1", row())
    ids, labels = T.encode(tok, "routing", "router-guide.v1", row(), prefix)
    assert ids == full_ids[len(prefix):] and labels == full_labels[len(prefix):]
    with pytest.raises(ValueError):
        T.encode(tok, "routing", "router.v1", row(), prefix)          # another prompt's prefix
