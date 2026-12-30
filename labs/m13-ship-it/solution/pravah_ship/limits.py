"""Admission control: a token bucket per client (step 1) and a cap on concurrent answers per process.

The bucket lives in process memory, which is exact for one instance; with more instances each keeps its own buckets
and the effective limit multiplies, so move the counters to Redis or let an API gateway enforce them. The stream cap
protects the model: beyond it the service answers 503 with Retry-After at once instead of building a queue that
misses every deadline (lesson 13.4).
"""
from __future__ import annotations

import asyncio
import math
import threading
import time


class TokenBucket:
    """Per client: `burst` requests at once, refilled continuously at `rate_per_minute`."""

    def __init__(self, rate_per_minute: float, burst: int, clock=time.monotonic):
        self.rate, self.burst, self.clock = rate_per_minute / 60.0, burst, clock
        self.state: dict[str, tuple[float, float]] = {}          # client -> (tokens, time of the last update)
        self.lock = threading.Lock()

    # ------------------------------------------------------------------------------------------- step 1
    def take(self, client: str) -> tuple[bool, int]:
        """Step 1: spend one token for `client` if there is one.

        A client seen for the first time starts with a full bucket (`burst` tokens). Before deciding, add the
        tokens earned since the client's last update, `elapsed seconds * self.rate`, capped at `burst`. With at
        least one token, spend it and return (True, 0). Otherwise spend nothing and return (False, retry_after):
        the whole seconds until one token is back, `ceil((1 - tokens) / self.rate)`, at least 1. Store the new
        (tokens, now) either way, and hold self.lock while you read and write self.state."""
        with self.lock:
            now = self.clock()
            tokens, last = self.state.get(client, (float(self.burst), now))
            tokens = min(float(self.burst), tokens + (now - last) * self.rate)
            if tokens >= 1:
                self.state[client] = (tokens - 1, now)
                return True, 0
            self.state[client] = (tokens, now)
            return False, max(1, math.ceil((1 - tokens) / self.rate))


class StreamSlots:
    """At most `limit` answers in flight per process; `try_acquire` never waits."""

    def __init__(self, limit: int):
        self.limit, self.used = limit, 0

    def try_acquire(self) -> bool:
        if self.used >= self.limit:
            return False
        self.used += 1
        return True

    def release(self) -> None:
        self.used = max(0, self.used - 1)


def loop_lag_probe() -> "LagProbe":
    return LagProbe()


class LagProbe:
    """How late the event loop wakes up: a blocking call in an async endpoint shows up here first."""

    def __init__(self):
        self.worst_ms = 0.0
        self.task: asyncio.Task | None = None

    async def run(self, every: float = 0.5) -> None:
        loop = asyncio.get_running_loop()
        while True:
            t = loop.time()
            await asyncio.sleep(every)
            self.worst_ms = max(self.worst_ms, (loop.time() - t - every) * 1000)

    def take_worst(self) -> float:
        worst, self.worst_ms = self.worst_ms, 0.0
        return round(worst, 1)
