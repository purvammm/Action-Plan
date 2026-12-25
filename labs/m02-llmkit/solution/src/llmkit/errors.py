"""Errors raised by llmkit. Retryable errors carry what the server said about when to retry."""
from __future__ import annotations


class LLMError(Exception):
    """Base class. `retryable` tells the retry loop whether another attempt can help."""

    retryable = False

    def __init__(self, message: str, *, provider: str = "", status: int | None = None,
                 retry_after: float | None = None, should_retry: bool | None = None, request_id: str | None = None):
        super().__init__(message)
        self.provider = provider
        self.status = status
        self.retry_after = retry_after        # seconds the server asked us to wait, if it said
        self.should_retry = should_retry      # x-should-retry header, if present
        self.request_id = request_id


class RateLimited(LLMError):
    retryable = True


class Overloaded(LLMError):
    retryable = True


class ServerError(LLMError):
    retryable = True


class LLMTimeout(LLMError):
    retryable = True


class BadRequest(LLMError):
    """4xx other than 429: the same request will fail again."""


class AuthError(LLMError):
    """401 or 403: a key or permission problem, never retried."""


class StreamInterrupted(LLMError):
    """The stream ended before the provider's final event. `partial` holds the text received so far."""

    retryable = True

    def __init__(self, message: str, partial: str = "", **kw):
        super().__init__(message, **kw)
        self.partial = partial


class BudgetExceeded(LLMError):
    """The daily token budget would be exceeded; the call was not sent."""


class UnsupportedParameter(LLMError):
    """A parameter the target model rejects or ignores, with the policy set to "error"."""


class SchemaError(LLMError):
    """Structured output did not parse or did not validate."""


class AllBackendsFailed(LLMError):
    """Every back end in the fallback chain failed. `errors` lists (backend, error) pairs."""

    def __init__(self, message: str, errors: list[tuple[str, Exception]]):
        super().__init__(message)
        self.errors = errors


class Unavailable(LLMError):
    """Could not connect (for example Ollama is not running)."""

    retryable = True
