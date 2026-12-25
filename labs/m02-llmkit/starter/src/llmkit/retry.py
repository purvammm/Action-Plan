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
    # Step 3: return the server's retry_after (capped at policy.max_retry_after) if it gave one, else full jitter: rand() * min(max_delay, base_delay * 2 ** (attempt - 1)).
    raise NotImplementedError("Step 3: backoff_delay")


def call_with_retries(fn: Callable[[], T], policy: RetryPolicy, *, sleep: Callable[[float], None] = time.sleep,
                      rand: Callable[[], float] = random.random, on_retry: Callable[[int, LLMError, float], None] | None = None
                      ) -> tuple[T, int]:
    """Run `fn`; retry retryable LLMErrors. Returns (result, attempts). Re-raises the last error."""
    # Step 3: call fn; on a retryable LLMError (and should_retry is not False) sleep backoff_delay and try again, up to policy.max_attempts; return (result, attempts).
    raise NotImplementedError("Step 3: call_with_retries")
