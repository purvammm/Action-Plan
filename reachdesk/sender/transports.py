"""Transports. The fake transport has no network code and cannot deliver mail.

The Gmail transport is the only code that calls users.messages.send. It refuses to exist in test mode.
"""
from __future__ import annotations

import base64
import os
from dataclasses import dataclass

from ..util import clock
from ..util.text import random_id, sha256_hex

GMAIL_SEND_URL = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"


@dataclass
class SendOutcome:
    status: str  # accepted | rejected | uncertain
    message_id: str | None = None
    thread_id: str | None = None
    detail: str | None = None
    pause_reason: str | None = None


class FakeTransport:
    """Simulation transport: records a hash of the bytes in sim_outbox. No sockets, no SMTP, no HTTP."""

    name = "simulation"

    def __init__(self, db, behaviour: str = "accept"):
        self.db = db
        self.behaviour = behaviour  # accept | reject | uncertain_after_accept | crash_after_accept
        self.sent: list[dict] = []

    def send(self, raw: bytes, *, item_id: str, to_addr: str, from_addr: str, subject: str) -> SendOutcome:
        if self.behaviour == "reject":
            return SendOutcome("rejected", detail="simulated definite rejection (HTTP 400)")
        mid = random_id("sim")
        self.db.execute("INSERT INTO sim_outbox(id, item_id, to_addr, from_addr, subject, raw_sha256, raw_size, accepted_at)"
                        " VALUES(?,?,?,?,?,?,?,?)", (mid, item_id, to_addr, from_addr, subject, sha256_hex(raw), len(raw),
                                                     clock.now_iso()))
        self.sent.append({"item_id": item_id, "to": to_addr, "raw": raw})
        if self.behaviour == "uncertain_after_accept":
            return SendOutcome("uncertain", detail="simulated timeout after the provider may have accepted")
        if self.behaviour == "crash_after_accept":
            raise SystemExit("simulated crash after hand-off")
        return SendOutcome("accepted", message_id=mid, thread_id=mid, detail="simulated acceptance (nothing delivered)")


class GmailTransport:
    name = "gmail"

    def __init__(self, credentials):
        if os.environ.get("REACHDESK_TEST_MODE") == "1":
            raise RuntimeError("Gmail transport is disabled in test mode")
        from google.auth.transport.requests import AuthorizedSession

        self.credentials = credentials
        self.session = AuthorizedSession(credentials)

    def verify_account(self, expected_email: str) -> str | None:
        """Use the token-info endpoint (no Gmail read scope needed). Returns a problem or None."""
        import requests
        from google.auth.transport.requests import Request

        if not self.credentials.valid:
            self.credentials.refresh(Request())
        try:
            r = requests.get("https://oauth2.googleapis.com/tokeninfo",
                             params={"access_token": self.credentials.token}, timeout=15)
        except requests.RequestException as exc:
            return f"could not verify account: {exc.__class__.__name__}"
        if r.status_code != 200:
            return f"token check failed (HTTP {r.status_code})"
        info = r.json()
        scopes = set((info.get("scope") or "").split())
        broader = {"https://mail.google.com/", "https://www.googleapis.com/auth/gmail.modify",
                   "https://www.googleapis.com/auth/gmail.compose", "https://www.googleapis.com/auth/gmail.readonly"}
        if "https://www.googleapis.com/auth/gmail.send" not in scopes:
            return "token lacks gmail.send"
        if scopes & broader:
            return "token carries broader Gmail scopes than gmail.send; reconnect"
        if (info.get("email") or "").lower() != expected_email.lower():
            return "connected account differs from the approved sender"
        return None

    def send(self, raw: bytes, *, item_id: str, to_addr: str, from_addr: str, subject: str) -> SendOutcome:
        import requests

        body = {"raw": base64.urlsafe_b64encode(raw).decode("ascii")}
        try:
            r = self.session.post(GMAIL_SEND_URL, json=body, timeout=(10, 45))
        except requests.exceptions.ConnectTimeout:
            return SendOutcome("rejected", detail="could not connect to Gmail (not sent)", pause_reason="network unavailable")
        except requests.exceptions.ConnectionError as exc:
            if "NewConnectionError" in repr(exc) or "NameResolutionError" in repr(exc):
                return SendOutcome("rejected", detail="could not connect to Gmail (not sent)", pause_reason="network unavailable")
            return SendOutcome("uncertain", detail="connection dropped after the request was sent")
        except requests.exceptions.RequestException as exc:
            return SendOutcome("uncertain", detail=f"request error after hand-off: {exc.__class__.__name__}")
        if r.status_code == 200:
            data = r.json()
            return SendOutcome("accepted", message_id=data.get("id"), thread_id=data.get("threadId"),
                               detail="accepted by Gmail (delivery not confirmed)")
        if r.status_code in (401,):
            return SendOutcome("rejected", detail="Gmail authentication failed (not sent)", pause_reason="Gmail authentication failed")
        if r.status_code in (403, 429):
            return SendOutcome("rejected", detail=f"Gmail refused (HTTP {r.status_code}) – rate or policy limit",
                               pause_reason=f"Gmail warning HTTP {r.status_code}")
        if 400 <= r.status_code < 500:
            return SendOutcome("rejected", detail=f"Gmail rejected the message (HTTP {r.status_code})")
        return SendOutcome("uncertain", detail=f"Gmail server error HTTP {r.status_code}; it may or may not have been sent")
