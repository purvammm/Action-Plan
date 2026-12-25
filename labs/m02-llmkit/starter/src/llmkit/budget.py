"""A daily token budget with a hard stop. The count resets at local midnight and can persist to a JSON file."""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path
from typing import Callable

from .errors import BudgetExceeded


class Budget:
    def __init__(self, daily_tokens: int, path: str | Path | None = None,
                 today: Callable[[], dt.date] = dt.date.today):
        self.daily_tokens = daily_tokens
        self.path = Path(path) if path else None
        self._today = today
        self.day = today().isoformat()
        self.used = 0
        if self.path and self.path.exists():
            saved = json.loads(self.path.read_text(encoding="utf-8"))
            if saved.get("day") == self.day:
                self.used = int(saved.get("used", 0))

    def _roll(self) -> None:
        day = self._today().isoformat()
        if day != self.day:
            self.day, self.used = day, 0

    @property
    def remaining(self) -> int:
        self._roll()
        return max(0, self.daily_tokens - self.used)

    def check(self, estimated_tokens: int) -> None:
        """Raise BudgetExceeded before sending a call that could take the day over its budget."""
        # Step 4: roll over at midnight, then raise BudgetExceeded if used + estimated_tokens would pass daily_tokens.
        raise NotImplementedError("Step 4: Budget.check")

    def add(self, tokens: int) -> None:
        # Step 4: roll over at midnight, add the tokens, and save {day, used} to self.path when it is set.
        raise NotImplementedError("Step 4: Budget.add")


def estimate_tokens(text: str, max_output_tokens: int) -> int:
    """Pre-flight estimate: about 4 characters per token for the prompt, plus the full output allowance."""
    return len(text) // 4 + 1 + max_output_tokens
