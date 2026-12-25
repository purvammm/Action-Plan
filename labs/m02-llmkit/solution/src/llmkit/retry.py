"""Retries with exponential backoff and full jitter, honouring what the server asks for."""
from __future__ import annotations

import random
import time
from dataclasses import dataclass
from typing import Callable, TypeVar

from .errors import LLMError

T = TypeVar("T")


@dataclass
class RetryPolicy:
    max_attempts: int = 4          # first try plus three retries
    base_delay: float = 0.5        # seconds
    max_delay: float = 20.0        # cap for one wait
    max_retry_after: float = 60.0  # never sleep longer than this, even if the server asks


def backoff_delay(attempt: int, policy: RetryPolicy, err: LLMError | None, rand: Callable[[], float]) -> float:
    """Delay before retry number `attempt` (1-based). Server hints win; otherwise full jitter."""
    if err is not None and err.retry_after is not None:
        return min(max(0.0, err.retry_after), policy.max_retry_after)
    return rand() * min(policy.max_delay, policy.base_delay * (2 ** (attempt - 1)))


def call_with_retries(fn: Callable[[], T], policy: RetryPolicy, *, sleep: Callable[[float], None] = time.sleep,
                      rand: Callable[[], float] = random.random, on_retry: Callable[[int, LLMError, float], None] | None = None
                      ) -> tuple[T, int]:
    """Run `fn`; retry retryable LLMErrors. Returns (result, attempts). Re-raises the last error."""
    attempt = 0
    while True:
        attempt += 1
        try:
            return fn(), attempt
        except LLMError as err:
            if not err.retryable or err.should_retry is False or attempt >= policy.max_attempts:
                raise
            delay = backoff_delay(attempt, policy, err, rand)
            if on_retry:
                on_retry(attempt, err, delay)
            sleep(delay)
