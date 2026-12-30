"""Step 1: the token bucket (limits.TokenBucket.take)."""
from pravah_ship.limits import TokenBucket


class Clock:
    def __init__(self):
        self.t = 1000.0

    def __call__(self):
        return self.t


def test_a_new_client_gets_the_whole_burst_then_429_with_retry_after():
    clock = Clock()
    b = TokenBucket(rate_per_minute=30, burst=3, clock=clock)
    assert [b.take("app")[0] for _ in range(3)] == [True, True, True]
    ok, retry = b.take("app")
    assert not ok and retry == 2                    # 30 per minute: one token every 2 seconds


def test_tokens_come_back_with_time_and_never_above_the_burst():
    clock = Clock()
    b = TokenBucket(rate_per_minute=60, burst=2, clock=clock)
    b.take("app"), b.take("app")
    clock.t += 1.0                                   # one token back
    assert b.take("app") == (True, 0)
    assert b.take("app")[0] is False
    clock.t += 3600                                  # an hour idle: still only the burst
    assert [b.take("app")[0] for _ in range(3)] == [True, True, False]


def test_clients_have_their_own_buckets_and_a_refusal_costs_nothing():
    clock = Clock()
    b = TokenBucket(rate_per_minute=6, burst=1, clock=clock)
    assert b.take("app")[0] and b.take("desk")[0]
    assert b.take("app") == (False, 10)
    clock.t += 5                                     # half a token: still refused, and the half is kept
    assert b.take("app") == (False, 5)
    clock.t += 5
    assert b.take("app") == (True, 0)
