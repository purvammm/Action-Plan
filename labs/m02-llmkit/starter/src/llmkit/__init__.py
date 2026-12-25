"""llmkit: one interface over OpenAI, Anthropic, Gemini and Ollama, with retries, timeouts, a daily token budget
and a JSONL cost log. Built in lab 2 of the course and used by later labs."""
from .budget import Budget, estimate_tokens
from .capabilities import DEFAULT as DEFAULT_CAPABILITIES, Caps, CapabilityTable
from .client import Client, StreamHandle
from .costlog import CostLog, PriceTable
from .errors import (AllBackendsFailed, AuthError, BadRequest, BudgetExceeded, LLMError, LLMTimeout, Overloaded,
                     RateLimited, SchemaError, ServerError, StreamInterrupted, Unavailable, UnsupportedParameter)
from .retry import RetryPolicy, backoff_delay, call_with_retries
from .types import LLMRequest, Message, Result, Usage

__version__ = "1.0.0"
__all__ = [
    "AllBackendsFailed", "AuthError", "BadRequest", "Budget", "BudgetExceeded", "Caps", "CapabilityTable", "Client",
    "CostLog", "DEFAULT_CAPABILITIES", "LLMError", "LLMRequest", "LLMTimeout", "Message", "Overloaded", "PriceTable",
    "RateLimited", "Result", "RetryPolicy", "SchemaError", "ServerError", "StreamHandle", "StreamInterrupted",
    "Unavailable", "UnsupportedParameter", "Usage", "backoff_delay", "call_with_retries", "estimate_tokens",
]
