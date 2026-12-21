"""Owner sign-in for cloud mode: passkeys (WebAuthn, via the py_webauthn library) with one-time recovery codes.

* No public sign-up and no first-visitor ownership. The first passkey needs a one-time enrollment code made on the
  server console (`reachdesk cloud enroll-code`, valid 30 minutes unless --minutes says otherwise, at most 24 hours).
  Until a passkey exists every private page and API answers 401. Adding another passkey later needs a signed-in
  session with recent authentication.
* App sign-in is independent of Gmail: it works with Gmail disconnected and never uses Google.
* Sessions are random 256-bit tokens stored only as SHA-256 hashes, with idle and absolute expiry. "Trust this
  device" lengthens them, but sensitive actions still need a fresh passkey check. "Sign out everywhere" revokes all.
* Recovery codes (shown once) sign you in for a short session so you can add a new passkey. The console can always
  issue a new enrollment code (that is the recovery path if you lose the phone and the codes).
* Failed attempts are throttled per client address and globally. Only wrong codes count: a real code that has
  expired or was replaced gets its own explanation and does not lock the owner out. Issuing a new code from the
  console starts the count again (the old guesses were against a code that no longer works).
"""
from __future__ import annotations

import base64
import hashlib
import json
import secrets
from datetime import timedelta

from ..db import Database
from ..util import clock
from ..util.text import jdumps, jloads

ENROLL_TTL = timedelta(minutes=30)
ENROLL_TTL_MIN, ENROLL_TTL_MAX = timedelta(minutes=5), timedelta(hours=24)
CHALLENGE_TTL = timedelta(minutes=5)
RECOVERY_CODES = 10
THROTTLE_WINDOW = timedelta(minutes=15)
THROTTLE = {"login": (10, 60), "enroll": (5, 20), "recovery": (5, 20), "reauth": (10, 60)}   # per client, global
_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"   # no 0/O, 1/I: easy to read off a phone screen


class AuthError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


def token_hash(token: str) -> str:
    return hashlib.sha256(("rd-v1:" + token).encode("utf-8")).hexdigest()


def _code(groups: int = 4, size: int = 5) -> str:
    return "-".join("".join(secrets.choice(_ALPHABET) for _ in range(size)) for _ in range(groups))


def _norm_code(code: str) -> str:
    c = "".join(ch for ch in (code or "").upper() if ch.isalnum())
    return "-".join(c[i:i + 5] for i in range(0, len(c), 5))


def _b64u(b: bytes) -> str:
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode("ascii")


def _unb64u(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


class OwnerAuth:
    def __init__(self, db: Database, cfg):
        self.db, self.cfg = db, cfg

    # ------------------------------------------------------------------------------------------ state
    def owner_exists(self) -> bool:
        return bool(self.db.scalar("SELECT COUNT(*) FROM owner_credentials WHERE revoked_at IS NULL"))

    def _user_handle(self) -> bytes:
        v = self.db.scalar("SELECT value FROM meta WHERE key='owner_user_handle'")
        if not v:
            v = _b64u(secrets.token_bytes(32))
            self.db.execute("INSERT INTO meta(key, value) VALUES('owner_user_handle', ?) ON CONFLICT(key) DO NOTHING", (v,))
            v = self.db.scalar("SELECT value FROM meta WHERE key='owner_user_handle'")
        return _unb64u(v)

    # ------------------------------------------------------------------------------------------ throttling
    def throttle(self, kind: str, client: str) -> None:
        per_client, overall = THROTTLE.get(kind, (10, 60))
        since = clock.iso(clock.now() - THROTTLE_WINDOW)
        # Enrollment failures before the newest code was issued no longer count (they guessed at an older code).
        after = int(self.db.scalar("SELECT value FROM meta WHERE key='enroll_attempts_counted_after'") or 0) \
            if kind == "enroll" else 0
        mine = self.db.scalar("SELECT COUNT(*) FROM auth_attempts WHERE kind=? AND client=? AND ok=0 AND at>=? AND id>?",
                              (kind, client, since, after))
        total = self.db.scalar("SELECT COUNT(*) FROM auth_attempts WHERE kind=? AND ok=0 AND at>=? AND id>?",
                               (kind, since, after))
        if mine >= per_client or total >= overall:
            raise AuthError(429, "Too many failed attempts. Wait 15 minutes and try again.")

    def record(self, kind: str, client: str, ok: bool) -> None:
        self.db.execute("INSERT INTO auth_attempts(at, kind, client, ok) VALUES(?,?,?,?)",
                        (clock.now_iso(), kind, client[:64], 1 if ok else 0))

    # ------------------------------------------------------------------------------------------ enrollment codes
    def new_enrollment_code(self, created_by: str = "console", ttl: timedelta | None = None) -> str:
        """One-time code for adding the first (or a replacement) passkey. Older unused codes stop working, and failed
        attempts made before it no longer count towards the lockout."""
        ttl = ttl or ENROLL_TTL
        if not ENROLL_TTL_MIN <= ttl <= ENROLL_TTL_MAX:
            raise ValueError("an enrollment code can last from 5 minutes to 24 hours")
        code = _code()
        now = clock.now()
        with self.db.tx() as c:
            c.execute("UPDATE enrollment_codes SET used_at=? WHERE used_at IS NULL", (clock.iso(now),))
            c.execute("INSERT INTO enrollment_codes(code_hash, created_at, expires_at, created_by) VALUES(?,?,?,?)",
                      (token_hash(_norm_code(code)), clock.iso(now), clock.iso(now + ttl), created_by))
            c.execute("INSERT INTO meta(key, value) VALUES('enroll_attempts_counted_after', (SELECT COALESCE(MAX(id), 0) "
                      "FROM auth_attempts)) ON CONFLICT(key) DO UPDATE SET value=excluded.value")
        self.db.audit(created_by, "auth.enrollment_code", None, None, {"expires_minutes": int(ttl.total_seconds() // 60)})
        return code

    def _enrollment_row(self, c, code: str) -> dict | None:
        return c.execute("SELECT * FROM enrollment_codes WHERE code_hash=? AND used_at IS NULL AND expires_at>?",
                         (token_hash(_norm_code(code)), clock.now_iso())).fetchone()

    def local_time(self, iso: str | None) -> str:
        """A time for the owner to read, in their time zone (Settings), like '4:24 pm on 21 Dec'."""
        from zoneinfo import ZoneInfo

        t = clock.parse_iso(iso)
        if t is None:
            return "?"
        try:
            t = t.astimezone(ZoneInfo(self.db.get_setting("user_timezone") or "Asia/Kolkata"))
        except Exception:  # noqa: BLE001 - unknown zone name: show UTC
            return t.strftime("%H:%M UTC on %d %b").lstrip("0")
        return f"{t.strftime('%I:%M %p').lstrip('0').lower()} on {t.day} {t.strftime('%b')}"

    def _stale_code_message(self, row: dict) -> str:
        new = "Make a new one on the server console (reachdesk-admin enroll-code)."
        if row["used_at"]:
            return "This enrollment code was already used, or a newer code replaced it. " + new
        minutes = int((clock.parse_iso(row["expires_at"]) - clock.parse_iso(row["created_at"])).total_seconds() // 60)
        return f"This enrollment code expired at {self.local_time(row['expires_at'])} (it worked for {minutes} minutes). " + new

    # ------------------------------------------------------------------------------------------ challenges
    def _new_challenge(self, purpose: str, *, session_hash: str | None = None, extra: dict | None = None) -> tuple[str, bytes]:
        cookie = secrets.token_urlsafe(32)
        challenge = secrets.token_bytes(32)
        now = clock.now()
        self.db.execute("DELETE FROM auth_challenges WHERE expires_at < ?", (clock.iso(now - timedelta(hours=1)),))
        self.db.execute("INSERT INTO auth_challenges(id_hash, purpose, challenge, session_hash, created_at, expires_at) "
                        "VALUES(?,?,?,?,?,?)",
                        (token_hash(cookie), purpose, jdumps({"c": _b64u(challenge), **(extra or {})}), session_hash,
                         clock.iso(now), clock.iso(now + CHALLENGE_TTL)))
        return cookie, challenge

    def _take_challenge(self, c, cookie: str | None, purpose: str) -> dict:
        if not cookie:
            raise AuthError(400, "Sign-in step expired. Start again.")
        row = c.execute("SELECT * FROM auth_challenges WHERE id_hash=? AND purpose=?", (token_hash(cookie), purpose)).fetchone()
        if not row or row["used_at"] or clock.parse_iso(row["expires_at"]) < clock.now():
            raise AuthError(400, "Sign-in step expired or already used. Start again.")
        c.execute("UPDATE auth_challenges SET used_at=? WHERE id_hash=?", (clock.now_iso(), row["id_hash"]))
        data = jloads(row["challenge"], {})
        return {**row, "challenge_bytes": _unb64u(data["c"]), "extra": data}

    # ------------------------------------------------------------------------------------------ registration
    def begin_registration(self, *, client: str, session: dict | None = None, enrollment_code: str | None = None) -> tuple[str, str]:
        import webauthn
        from webauthn.helpers.structs import (AuthenticatorSelectionCriteria, PublicKeyCredentialDescriptor,
                                              ResidentKeyRequirement, UserVerificationRequirement)

        extra: dict = {}
        if session is not None and session.get("id_hash"):
            if not self.is_recent(session):
                raise AuthError(401, "reauth_required")
            via = "session"
        else:
            self.throttle("enroll", client)
            if self.owner_exists() and not self.db.scalar("SELECT 1 FROM enrollment_codes WHERE used_at IS NULL AND expires_at>?",
                                                          (clock.now_iso(),)):
                raise AuthError(403, "This ReachDesk already has an owner. Sign in, or create an enrollment code on the "
                                     "server console to add a replacement passkey.")
            with self.db.conn() as c:
                row = self._enrollment_row(c, enrollment_code or "")
                stale = None if row else c.execute("SELECT * FROM enrollment_codes WHERE code_hash=?",
                                                   (token_hash(_norm_code(enrollment_code or "")),)).fetchone()
            if stale:
                # A real code that no longer works: only its holder can send it, so it is not a guess.
                raise AuthError(403, self._stale_code_message(stale))
            if not row:
                self.record("enroll", client, False)
                raise AuthError(403, "That enrollment code is not right. Check it, or make a new one on the server console "
                                     "(reachdesk-admin enroll-code).")
            extra["code_hash"] = row["code_hash"]
            via = "code"
        existing = [PublicKeyCredentialDescriptor(id=_unb64u(r["id"])) for r in
                    self.db.all("SELECT id FROM owner_credentials WHERE revoked_at IS NULL")]
        cookie, challenge = self._new_challenge("register", session_hash=(session or {}).get("id_hash"),
                                                extra={**extra, "via": via})
        opts = webauthn.generate_registration_options(
            rp_id=self.cfg.rp_id, rp_name="ReachDesk", user_name="owner", user_id=self._user_handle(),
            user_display_name="ReachDesk owner", challenge=challenge, timeout=120000, exclude_credentials=existing,
            authenticator_selection=AuthenticatorSelectionCriteria(resident_key=ResidentKeyRequirement.REQUIRED,
                                                                   user_verification=UserVerificationRequirement.REQUIRED))
        return webauthn.options_to_json(opts), cookie

    def finish_registration(self, *, cookie: str | None, credential: dict, client: str, label: str = "",
                            trusted: bool = False) -> dict:
        import webauthn

        with self.db.tx() as c:
            ch = self._take_challenge(c, cookie, "register")
            try:
                v = webauthn.verify_registration_response(credential=credential, expected_challenge=ch["challenge_bytes"],
                                                          expected_rp_id=self.cfg.rp_id, expected_origin=self.cfg.public_origin,
                                                          require_user_verification=True)
            except Exception as exc:  # noqa: BLE001 - library raises several exception types
                self.record("enroll", client, False)
                raise AuthError(400, f"Passkey not accepted: {str(exc)[:160]}")
            if ch["extra"].get("via") == "code":
                row = c.execute("SELECT * FROM enrollment_codes WHERE code_hash=? AND used_at IS NULL AND expires_at>?",
                                (ch["extra"].get("code_hash"), clock.now_iso())).fetchone()
                if not row:
                    raise AuthError(403, "That enrollment code was used or expired meanwhile. Create a new one.")
                c.execute("UPDATE enrollment_codes SET used_at=? WHERE code_hash=?", (clock.now_iso(), row["code_hash"]))
            else:
                sess = c.execute("SELECT * FROM owner_sessions WHERE id_hash=? AND revoked_at IS NULL",
                                 (ch["session_hash"],)).fetchone()
                if not sess:
                    raise AuthError(401, "Your session ended. Sign in again.")
            first = not c.execute("SELECT 1 FROM owner_credentials WHERE revoked_at IS NULL").fetchone()
            transports = (credential.get("response") or {}).get("transports") or []
            c.execute("INSERT INTO owner_credentials(id, public_key, sign_count, transports, label, aaguid, backed_up, "
                      "created_at) VALUES(?,?,?,?,?,?,?,?)",
                      (_b64u(v.credential_id), base64.b64encode(v.credential_public_key).decode("ascii"), v.sign_count,
                       jdumps([t for t in transports if isinstance(t, str)][:6]), (label or "passkey")[:60],
                       str(v.aaguid), 1 if v.credential_backed_up else 0, clock.now_iso()))
            codes = self._new_recovery_codes(c) if first else None
        self.record("enroll", client, True)
        self.db.audit("owner", "auth.passkey_added", None, None, {"first": first, "label": (label or "passkey")[:60]})
        token, sess = self.create_session(method="passkey", trusted=trusted, label=label)
        return {"token": token, "session": sess, "recovery_codes": codes}

    def _new_recovery_codes(self, c) -> list[str]:
        c.execute("DELETE FROM recovery_codes")
        codes = [_code(3, 4) for _ in range(RECOVERY_CODES)]
        for code in codes:
            c.execute("INSERT INTO recovery_codes(code_hash, created_at) VALUES(?,?)",
                      (token_hash(_norm_code(code)), clock.now_iso()))
        return codes

    def regenerate_recovery_codes(self, session: dict) -> list[str]:
        if not self.is_recent(session):
            raise AuthError(401, "reauth_required")
        with self.db.tx() as c:
            codes = self._new_recovery_codes(c)
        self.db.audit("owner", "auth.recovery_codes_regenerated", None, None, None)
        return codes

    # ------------------------------------------------------------------------------------------ sign-in
    def begin_login(self, *, client: str, purpose: str = "login", session: dict | None = None) -> tuple[str, str]:
        import webauthn
        from webauthn.helpers.structs import PublicKeyCredentialDescriptor, UserVerificationRequirement

        self.throttle(purpose, client)
        creds = self.db.all("SELECT id, transports FROM owner_credentials WHERE revoked_at IS NULL")
        if not creds:
            raise AuthError(409, "No passkey is set up yet. Use your enrollment code first.")
        if purpose == "reauth" and not session:
            raise AuthError(401, "not signed in")
        cookie, challenge = self._new_challenge(purpose, session_hash=(session or {}).get("id_hash"))
        opts = webauthn.generate_authentication_options(
            rp_id=self.cfg.rp_id, challenge=challenge, timeout=120000,
            allow_credentials=[PublicKeyCredentialDescriptor(id=_unb64u(r["id"])) for r in creds],
            user_verification=UserVerificationRequirement.REQUIRED)
        return webauthn.options_to_json(opts), cookie

    def finish_login(self, *, cookie: str | None, credential: dict, client: str, trusted: bool = False,
                     purpose: str = "login", session: dict | None = None, label: str = "") -> dict:
        import webauthn

        with self.db.tx() as c:
            ch = self._take_challenge(c, cookie, purpose)
            cid = str(credential.get("rawId") or credential.get("id") or "")
            row = c.execute("SELECT * FROM owner_credentials WHERE id=? AND revoked_at IS NULL", (cid,)).fetchone()
            ok = False
            if row:
                try:
                    v = webauthn.verify_authentication_response(
                        credential=credential, expected_challenge=ch["challenge_bytes"], expected_rp_id=self.cfg.rp_id,
                        expected_origin=self.cfg.public_origin, credential_public_key=base64.b64decode(row["public_key"]),
                        credential_current_sign_count=int(row["sign_count"]), require_user_verification=True)
                    ok = True
                except Exception:  # noqa: BLE001
                    ok = False
            if ok:
                c.execute("UPDATE owner_credentials SET sign_count=?, last_used_at=?, backed_up=? WHERE id=?",
                          (max(int(row["sign_count"]), int(v.new_sign_count)), clock.now_iso(),
                           1 if v.credential_backed_up else 0, cid))
                if purpose == "reauth":
                    if not session or ch["session_hash"] != session.get("id_hash"):
                        raise AuthError(401, "Your session changed. Sign in again.")
                    c.execute("UPDATE owner_sessions SET auth_at=?, last_seen_at=? WHERE id_hash=? AND revoked_at IS NULL",
                              (clock.now_iso(), clock.now_iso(), session["id_hash"]))
        self.record(purpose, client, ok)
        if not ok:
            raise AuthError(401, "That passkey was not accepted.")
        if purpose == "reauth":
            return {"reauthenticated": True}
        token, sess = self.create_session(method="passkey", trusted=trusted, label=label)
        self.db.audit("owner", "auth.signed_in", None, None, {"trusted": bool(trusted)})
        return {"token": token, "session": sess}

    def recovery_login(self, *, code: str, client: str) -> dict:
        self.throttle("recovery", client)
        with self.db.tx() as c:
            row = c.execute("SELECT * FROM recovery_codes WHERE code_hash=? AND used_at IS NULL",
                            (token_hash(_norm_code(code)),)).fetchone()
            if row:
                c.execute("UPDATE recovery_codes SET used_at=? WHERE code_hash=?", (clock.now_iso(), row["code_hash"]))
        self.record("recovery", client, bool(row))
        if not row:
            raise AuthError(401, "That recovery code is wrong or was already used.")
        token, sess = self.create_session(method="recovery", trusted=False, label="recovery code",
                                          idle=timedelta(minutes=15), absolute=timedelta(hours=1))
        left = self.db.scalar("SELECT COUNT(*) FROM recovery_codes WHERE used_at IS NULL")
        self.db.audit("owner", "auth.recovery_code_used", None, None, {"codes_left": left})
        return {"token": token, "session": sess, "codes_left": left}

    # ------------------------------------------------------------------------------------------ sessions
    def create_session(self, *, method: str, trusted: bool, label: str = "", idle: timedelta | None = None,
                       absolute: timedelta | None = None) -> tuple[str, dict]:
        token = secrets.token_urlsafe(32)
        now = clock.now()
        if idle is None:
            idle = timedelta(days=14) if trusted else timedelta(minutes=self.cfg.session_idle_minutes)
        if absolute is None:
            absolute = timedelta(days=self.cfg.trusted_days) if trusted else timedelta(hours=self.cfg.session_hours)
        row = {"id_hash": token_hash(token), "csrf": secrets.token_urlsafe(24), "created_at": clock.iso(now),
               "last_seen_at": clock.iso(now), "idle_seconds": int(idle.total_seconds()),
               "expires_at": clock.iso(now + absolute), "auth_at": clock.iso(now), "auth_method": method,
               "trusted": 1 if trusted else 0, "device_label": (label or "")[:60] or None}
        cols = list(row)
        self.db.execute(f"INSERT INTO owner_sessions({','.join(cols)}) VALUES({','.join('?' * len(cols))})", [row[k] for k in cols])
        return token, row

    def session(self, token: str | None) -> dict | None:
        if not token or len(token) > 200:
            return None
        row = self.db.one("SELECT * FROM owner_sessions WHERE id_hash=? AND revoked_at IS NULL", (token_hash(token),))
        if not row:
            return None
        now = clock.now()
        if clock.parse_iso(row["expires_at"]) <= now:
            return None
        if (now - clock.parse_iso(row["last_seen_at"])).total_seconds() > int(row["idle_seconds"]):
            return None
        if (now - clock.parse_iso(row["last_seen_at"])).total_seconds() > 60:
            self.db.execute("UPDATE owner_sessions SET last_seen_at=? WHERE id_hash=?", (clock.iso(now), row["id_hash"]))
            row["last_seen_at"] = clock.iso(now)
        return row

    def is_recent(self, session: dict | None) -> bool:
        if not session:
            return False
        t = clock.parse_iso(session.get("auth_at"))
        return bool(t) and clock.now() - t <= timedelta(minutes=self.cfg.recent_auth_minutes)

    def logout(self, token: str | None) -> None:
        if token:
            self.db.execute("UPDATE owner_sessions SET revoked_at=? WHERE id_hash=?", (clock.now_iso(), token_hash(token)))

    def logout_everywhere(self) -> int:
        n = self.db.execute("UPDATE owner_sessions SET revoked_at=? WHERE revoked_at IS NULL", (clock.now_iso(),))
        self.db.audit("owner", "auth.signed_out_everywhere", None, None, {"sessions": n})
        return n

    def describe(self, current_hash: str | None = None) -> dict:
        now = clock.now_iso()
        sessions = self.db.all("SELECT id_hash, created_at, last_seen_at, expires_at, auth_method, trusted, device_label "
                               "FROM owner_sessions WHERE revoked_at IS NULL AND expires_at>? ORDER BY last_seen_at DESC", (now,))
        for s in sessions:
            s["current"] = s["id_hash"] == current_hash
            s["id"] = s.pop("id_hash")[:12]
        return {"passkeys": self.db.all("SELECT id, label, created_at, last_used_at, backed_up, transports FROM "
                                        "owner_credentials WHERE revoked_at IS NULL ORDER BY created_at"),
                "sessions": sessions,
                "recovery_codes_left": self.db.scalar("SELECT COUNT(*) FROM recovery_codes WHERE used_at IS NULL")}

    def revoke_passkey(self, session: dict, credential_id: str) -> None:
        if not self.is_recent(session):
            raise AuthError(401, "reauth_required")
        active = self.db.scalar("SELECT COUNT(*) FROM owner_credentials WHERE revoked_at IS NULL")
        if active <= 1:
            raise AuthError(400, "This is your only passkey. Add another one first.")
        self.db.execute("UPDATE owner_credentials SET revoked_at=? WHERE id=? AND revoked_at IS NULL",
                        (clock.now_iso(), credential_id))
        self.db.audit("owner", "auth.passkey_revoked", None, None, {"credential": credential_id[:12]})

    def housekeeping(self) -> None:
        old = clock.iso(clock.now() - timedelta(days=30))
        self.db.execute("DELETE FROM auth_attempts WHERE at < ?", (old,))
        self.db.execute("DELETE FROM auth_challenges WHERE expires_at < ?", (old,))
        self.db.execute("DELETE FROM owner_sessions WHERE expires_at < ? OR (revoked_at IS NOT NULL AND revoked_at < ?)",
                        (old, old))
