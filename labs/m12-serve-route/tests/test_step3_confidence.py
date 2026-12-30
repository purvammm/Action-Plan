"""Step 3: the small model's confidence in its intent, from the log-probabilities of the tokens that spell it."""
import math

from pravah_serve.cascade import intent_confidence

TOKENS = ['{"', "centre", '":"', "unknown", '","', "error", "_codes", '":[', '],"', "issue", "_category", '":"',
          "software", "_app", '","', "urgency", '":"', "low", '"}']


def logprobs(**at):
    lp = [-0.01] * len(TOKENS)
    for i, v in at.items():
        lp[int(i[1:])] = v
    return lp


def test_product_of_the_value_tokens_only():
    lp = logprobs(i12=math.log(0.8), i13=math.log(0.9), i3=math.log(0.1))   # "unknown" (centre) must not count
    assert math.isclose(intent_confidence(TOKENS, lp), 0.8 * 0.9, rel_tol=1e-9)


def test_a_token_that_carries_a_quote_and_the_value_counts_in_full():
    toks = ['{"issue_category":"', 'water', '_ingress","', 'urgency":"high"}']
    lp = [-0.5, math.log(0.6), math.log(0.95), -0.2]
    assert math.isclose(intent_confidence(toks, lp), 0.6 * 0.95, rel_tol=1e-9)


def test_no_intent_value_means_zero_confidence():
    assert intent_confidence(['{"', "centre", '":"', "unknown", '"}'], [0.0] * 5) == 0.0
    assert intent_confidence([], []) == 0.0
