"""Structured errors shared by the in-process client, the HTTP app and the HTTP client.

Every failure is an :class:`ApiError` with an HTTP status, a stable machine-readable ``code``, a
one-sentence ``message`` and, where it helps, a ``hint`` that tells the caller (often a model) what
to do next. Over HTTP the same error travels as ``{"error": {...}}``.
"""
from __future__ import annotations

from typing import Any

UNHELPFUL_MESSAGE = "Invalid request. Please try again."


class ApiError(Exception):
    """A failed operation. ``to_dict()`` is the JSON body the HTTP app returns."""

    def __init__(self, status: int, code: str, message: str, *, hint: str | None = None,
                 retryable: bool = False, field: str | None = None, details: dict[str, Any] | None = None,
                 retry_after_s: float | None = None, unhelpful: bool = False) -> None:
        super().__init__(f"{status} {code}: {message}")
        self.status = status
        self.code = code
        self.message = message
        self.hint = hint
        self.retryable = retryable
        self.field = field
        self.details = details or {}
        self.retry_after_s = retry_after_s
        self.unhelpful = unhelpful

    def to_dict(self) -> dict[str, Any]:
        if self.unhelpful:
            return {"error": {"status": self.status, "code": self.code, "message": self.message}}
        body: dict[str, Any] = {"status": self.status, "code": self.code, "message": self.message,
                                "retryable": self.retryable}
        if self.hint:
            body["hint"] = self.hint
        if self.field:
            body["field"] = self.field
        if self.retry_after_s is not None:
            body["retry_after_s"] = self.retry_after_s
        if self.details:
            body["details"] = self.details
        return {"error": body}

    @classmethod
    def from_dict(cls, status: int, body: dict[str, Any]) -> "ApiError":
        err = (body or {}).get("error") or {}
        cls_ = ApiTimeout if status == 504 else ApiError
        if cls_ is ApiTimeout:
            return ApiTimeout(err.get("message") or "The request timed out.")
        return ApiError(status, err.get("code", "error"), err.get("message", "Request failed."),
                        hint=err.get("hint"), retryable=bool(err.get("retryable", False)),
                        field=err.get("field"), details=err.get("details"),
                        retry_after_s=err.get("retry_after_s"),
                        unhelpful=set(err) <= {"status", "code", "message"})


class ApiTimeout(ApiError, TimeoutError):
    """The operation did not answer in time. With ``timeout_after_write`` the write still happened."""

    def __init__(self, message: str = "The request timed out before the service answered.") -> None:
        super().__init__(504, "timeout", message, retryable=True,
                         hint="Retry with the same idempotency key; a write may already have happened.")


def unhelpful_error() -> ApiError:
    """The deliberately vague error used by the ``unhelpful`` fault and ``error_style='unhelpful'``."""
    return ApiError(400, "bad_request", UNHELPFUL_MESSAGE, unhelpful=True)
