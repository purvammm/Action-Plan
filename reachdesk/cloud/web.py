"""The cloud web service: a thin WSGI adapter around the same routes the desktop app uses.

Run by gunicorn behind Caddy (deploy/systemd/reachdesk-web.service). It binds a Unix socket or loopback port only;
Caddy is the only thing that accepts traffic from the internet. Holds the approval signing key, never Gmail
credentials, never the discovery key.

Request rules, in order:
  1. Host must be the configured public host (421 otherwise).
  2. Static app files and /healthz need no session (they contain no private data).
  3. /api/auth/* handles sign-in. Every other /api/* route needs a valid owner session.
  4. Every POST needs the exact public Origin, a same-origin fetch, JSON, a size within limits and (with a session)
     the session's CSRF token.
  5. Sensitive actions (approvals, live mode, exports, restores, settings, Gmail connection) need a passkey check
     within the last few minutes; pausing everything never does.
"""
from __future__ import annotations

import json
import re
import threading
import time
import traceback
from http.cookies import SimpleCookie
from pathlib import Path
from urllib.parse import parse_qs

from .. import __version__, batches, config
from ..app_context import Context
from ..net.fetch import BlockedDestination
from ..security.keys import set_process_role
from ..server.app import App, ApiError, validate
from ..util import clock
from ..util.logs import log, setup_logging
from . import auth as owner_auth
from . import health, settings, storage

MAX_BODY = 8_000_000
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; "
       "manifest-src 'self'; font-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'")
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/index.html": ("index.html", "text/html; charset=utf-8"),
          "/app.js": ("app.js", "text/javascript; charset=utf-8"), "/app.css": ("app.css", "text/css; charset=utf-8"),
          "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json"),
          "/icons/icon-180.png": ("icons/icon-180.png", "image/png"), "/icons/icon-192.png": ("icons/icon-192.png", "image/png"),
          "/icons/icon-512.png": ("icons/icon-512.png", "image/png"), "/icons/icon.svg": ("icons/icon.svg", "image/svg+xml"),
          "/favicon.ico": ("icons/icon-192.png", "image/png")}
# (method, path pattern) that need a passkey check within REACHDESK_RECENT_AUTH_MINUTES.
RECENT_AUTH = [(m, re.compile("^" + p + "$")) for m, p in [
    ("POST", r"/api/batches/[\w\-]+/approve"), ("POST", r"/api/controls/live_mode"), ("POST", r"/api/settings"),
    ("POST", r"/api/backup"), ("POST", r"/api/restore/.*"), ("GET", r"/api/export/.*"), ("POST", r"/api/import/.*"),
    ("POST", r"/api/people/import"), ("POST", r"/api/gmail/connect"), ("POST", r"/api/gmail/confirm"),
    ("POST", r"/api/policies/.*"), ("POST", r"/api/profile/confirm"), ("POST", r"/api/privacy/purge"),
    ("POST", r"/api/backups/.*"), ("GET", r"/api/backups/download/.*"), ("GET", r"/api/exports/download/.*"),
    ("POST", r"/api/restore_lockdown/lift"), ("POST", r"/api/auth/passkeys/.*"), ("POST", r"/api/auth/recovery_codes"),
    ("POST", r"/api/import_laptop/.*"), ("POST", r"/api/resumes"), ("POST", r"/api/voice"), ("POST", r"/api/markets/.*"),
    ("POST", r"/api/facts.*"), ("POST", r"/api/roles"),
]]
REASONS = {200: "OK", 201: "Created", 204: "No Content", 303: "See Other", 400: "Bad Request", 401: "Unauthorized",
           403: "Forbidden", 404: "Not Found", 405: "Method Not Allowed", 409: "Conflict", 413: "Payload Too Large",
           415: "Unsupported Media Type", 421: "Misdirected Request", 429: "Too Many Requests", 500: "Internal Server Error",
           503: "Service Unavailable"}


class CloudApp(App):
    mode = "cloud"

    def __init__(self, ctx: Context, cfg, auth: owner_auth.OwnerAuth):
        self.cfg = cfg
        self.auth = auth
        self.gmail_enabled = cfg.gmail_enabled
        super().__init__(ctx, port=0)

    def register_routes(self) -> None:
        from . import cloud_views

        cloud_views.register(self)   # cloud versions of a few routes win (registered first)
        super().register_routes()

    # The desktop app starts child processes; on the server, separate services do that work.
    def spawn(self, name: str, args: list[str]) -> dict:
        return {"started": False, "queued": True, "note": "Queued for the server's own service; this page can be closed."}

    def child_status(self, name: str) -> dict:
        if name == "sender":
            lease = self.db.one("SELECT expires_at FROM worker_lease WHERE id=1") or {}
            return {"running": bool(lease.get("expires_at") and clock.parse_iso(lease["expires_at"]) > clock.now())}
        b = self.db.one("SELECT heartbeat_at FROM service_heartbeats WHERE service='discovery'")
        alive = bool(b and (clock.now() - clock.parse_iso(b["heartbeat_at"])).total_seconds() < 180)
        running = bool(self.db.scalar("SELECT COUNT(*) FROM runs WHERE kind='people' AND status='running'"))
        return {"running": alive and running, "worker_alive": alive}

    def stop_child(self, name: str) -> bool:
        return False

    def on_run_queued(self, run_id: str) -> None:
        return None

    def new_login_token(self) -> str:  # pragma: no cover - desktop one-time links do not exist in cloud mode
        raise RuntimeError("one-time sign-in links are disabled in cloud mode")


def _status_line(code: int) -> str:
    return f"{code} {REASONS.get(code, 'Status')}"


class WSGI:
    def __init__(self, app: CloudApp):
        self.app = app
        self.cfg = app.cfg
        self.cookie_session = f"{self.cfg.cookie_prefix}rd_session"
        self.cookie_challenge = f"{self.cfg.cookie_prefix}rd_chal"

    # ------------------------------------------------------------------------------------------ responses
    def _headers(self, ctype: str, extra: list | None = None, cache: str = "no-store") -> list:
        h = [("Content-Type", ctype), ("Content-Security-Policy", CSP), ("X-Content-Type-Options", "nosniff"),
             ("X-Frame-Options", "DENY"), ("Referrer-Policy", "no-referrer"), ("Cache-Control", cache),
             ("Cross-Origin-Opener-Policy", "same-origin"), ("Cross-Origin-Resource-Policy", "same-origin"),
             ("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()")]
        if self.cfg.secure_cookies:
            h.append(("Strict-Transport-Security", "max-age=31536000"))
        return h + list(extra or [])

    def _send(self, start_response, status: int, body: bytes, ctype: str, extra: list | None = None, cache="no-store"):
        start_response(_status_line(status), self._headers(ctype, extra, cache) + [("Content-Length", str(len(body)))])
        return [body]

    def json(self, start_response, status: int, payload, extra: list | None = None):
        data = json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
        return self._send(start_response, status, data, "application/json; charset=utf-8", extra)

    def _cookie(self, name: str, value: str, max_age: int | None) -> tuple[str, str]:
        parts = [f"{name}={value}", "Path=/", "HttpOnly", "SameSite=Strict"]
        if self.cfg.secure_cookies:
            parts.append("Secure")
        if max_age is not None:
            parts.append(f"Max-Age={max_age}")
        return ("Set-Cookie", "; ".join(parts))

    def session_cookie(self, token: str, row: dict) -> tuple[str, str]:
        age = None
        if row.get("trusted"):
            age = int((clock.parse_iso(row["expires_at"]) - clock.now()).total_seconds())
        return self._cookie(self.cookie_session, token, age)

    def clear_cookie(self, name: str) -> tuple[str, str]:
        return self._cookie(name, "", 0)

    # ------------------------------------------------------------------------------------------ request helpers
    @staticmethod
    def cookies(environ) -> dict:
        c = SimpleCookie()
        try:
            c.load(environ.get("HTTP_COOKIE") or "")
        except Exception:
            return {}
        return {k: v.value for k, v in c.items()}

    @staticmethod
    def client(environ) -> str:
        addr = environ.get("REMOTE_ADDR") or ""
        fwd = (environ.get("HTTP_X_FORWARDED_FOR") or "").split(",")[-1].strip()
        if fwd and addr in ("", "127.0.0.1", "::1") or addr.startswith("unix"):
            return fwd[:64] or "proxy"
        return addr[:64] or "local"

    def same_origin_post(self, environ) -> str | None:
        origin = environ.get("HTTP_ORIGIN")
        if origin != self.cfg.public_origin:
            return "cross-origin request refused"
        if environ.get("HTTP_SEC_FETCH_SITE") not in (None, "same-origin"):
            return "cross-site request refused"
        if not (environ.get("CONTENT_TYPE") or "").startswith("application/json"):
            return "JSON required"
        return None

    @staticmethod
    def read_json(environ):
        try:
            length = int(environ.get("CONTENT_LENGTH") or 0)
        except ValueError:
            length = 0
        if length > MAX_BODY:
            raise ApiError(413, "request too large")
        raw = environ["wsgi.input"].read(length) if length else b""
        try:
            return json.loads(raw or b"{}")
        except ValueError:
            raise ApiError(400, "invalid JSON")

    # ------------------------------------------------------------------------------------------ entry
    def __call__(self, environ, start_response):
        t0 = time.monotonic()
        method = environ.get("REQUEST_METHOD", "GET")
        path = environ.get("PATH_INFO") or "/"
        status_box = {}

        def sr(status, headers, exc_info=None):
            status_box["s"] = status
            return start_response(status, headers, exc_info)
        try:
            return self.handle(environ, sr, method, path)
        except ApiError as e:
            return self.json(sr, e.status, {"error": str(e)})
        except Exception as e:  # pragma: no cover - logged, never shown in detail
            log.error("web error %s %s: %s\n%s", method, path, e, traceback.format_exc())
            return self.json(sr, 500, {"error": "internal error (see the server log)"})
        finally:
            log.debug("http %s %s %s %.0fms", method, path, status_box.get("s", "?"), (time.monotonic() - t0) * 1000)

    def handle(self, environ, sr, method: str, path: str):
        host = (environ.get("HTTP_HOST") or "").lower()
        if host != self.cfg.host:
            return self._send(sr, 421, b"Misdirected request", "text/plain; charset=utf-8")
        if path == "/healthz" and method in ("GET", "HEAD"):
            return self.json(sr, 200, {"ok": True})
        if method == "GET" and path in STATIC:
            name, ctype = STATIC[path]
            f = config.WEB_DIR / name
            if not f.exists():
                return self.json(sr, 404, {"error": "not found"})
            return self._send(sr, 200, f.read_bytes(), ctype, cache="no-cache")
        if not path.startswith("/api/"):
            return self.json(sr, 404, {"error": "not found"})
        if method not in ("GET", "POST"):
            return self.json(sr, 405, {"error": "method not allowed"})
        cookies = self.cookies(environ)
        token = cookies.get(self.cookie_session)
        sess = self.app.auth.session(token)
        if path.startswith("/api/auth/"):
            from .cloud_views import auth_routes

            return auth_routes(self, environ, sr, method, path, sess, token, cookies)
        if not sess:
            return self.json(sr, 401, {"error": "not signed in", "signin": True})
        body = None
        if method == "POST":
            problem = self.same_origin_post(environ)
            if problem:
                return self.json(sr, 403, {"error": problem})
            if not __import__("secrets").compare_digest(environ.get("HTTP_X_REACHDESK_CSRF", ""), sess["csrf"]):
                return self.json(sr, 403, {"error": "missing or wrong CSRF token"})
            body = self.read_json(environ)
        if self.needs_recent_auth(method, path, body) and not self.app.auth.is_recent(sess):
            return self.json(sr, 401, {"error": "Confirm it's you to continue", "reauth": True})
        query = {k: v[0] for k, v in parse_qs(environ.get("QUERY_STRING") or "").items()}
        for m, rx, fn, schema in self.app.routes:
            if m != method:
                continue
            match = rx.match(path)
            if not match:
                continue
            try:
                args = validate(schema, body) if schema is not None and method == "POST" else (body or {})
                result = fn(sess, match, query, args)
            except ApiError as e:
                return self.json(sr, e.status, {"error": str(e)})
            except owner_auth.AuthError as e:
                return self.json(sr, e.status, {"error": str(e), **({"reauth": True} if str(e) == "reauth_required" else {})})
            except (ValueError, batches.BatchError, BlockedDestination) as e:
                return self.json(sr, 400, {"error": str(e)})
            if isinstance(result, tuple) and result and result[0] == "__download__":
                _, fname, ctype, content = result
                data = content if isinstance(content, bytes) else content.encode("utf-8")
                safe = re.sub(r"[^A-Za-z0-9._\-]", "_", fname)[:120]
                return self._send(sr, 200, data, ctype, [("Content-Disposition", f'attachment; filename="{safe}"')])
            return self.json(sr, 200, result)
        return self.json(sr, 404, {"error": "not found"})

    @staticmethod
    def needs_recent_auth(method: str, path: str, body) -> bool:
        if method == "POST" and path == "/api/controls/pause":
            return isinstance(body, dict) and body.get("on") is False      # pausing is always quick; resuming is not
        return any(m == method and rx.match(path) for m, rx in RECENT_AUTH)


def safe_mode_app(problem: Exception):
    """Storage is wrong: answer every request with the reason and nothing else. Nothing runs, nothing is created."""
    text = ("ReachDesk stopped safely: " + str(problem) + "\n\nNothing is running and nothing was changed. "
            "See docs/RUNBOOK.md, section 'Storage problem'.").encode("utf-8")

    def app(environ, start_response):
        if (environ.get("PATH_INFO") or "") == "/healthz":
            body = json.dumps({"ok": False, "storage": str(problem)[:300]}).encode()
            start_response("503 Service Unavailable", [("Content-Type", "application/json"), ("Content-Length", str(len(body))),
                                                      ("Cache-Control", "no-store")])
            return [body]
        start_response("503 Service Unavailable", [("Content-Type", "text/plain; charset=utf-8"),
                                                  ("Content-Length", str(len(text))), ("Cache-Control", "no-store"),
                                                  ("Content-Security-Policy", "default-src 'none'")])
        return [text]
    return app


def _heartbeat_loop(db, instance: str) -> None:
    while True:
        try:
            health.beat(db, "web", instance, {})
        except Exception as exc:  # pragma: no cover
            log.warning("web heartbeat failed: %s", exc)
        time.sleep(60)


def create_app(cfg=None):
    """gunicorn entry point: `gunicorn 'reachdesk.cloud.web:create_app()'`."""
    cfg = cfg or settings.load()
    set_process_role("server")
    setup_logging(None, name="web")
    try:
        db = storage.check(cfg)
    except storage.StorageProblem as exc:
        log.error("storage check failed: %s", exc)
        return safe_mode_app(exc)
    keys = settings.keystore(cfg, "approval")
    paths = config.Paths(home=Path(cfg.home))
    ctx = Context(paths=paths, db=db, keys=keys)
    app = CloudApp(ctx, cfg, owner_auth.OwnerAuth(db, cfg))
    inst = health.instance_id("web")
    health.beat(db, "web", inst, {"version": __version__})
    threading.Thread(target=_heartbeat_loop, args=(db, inst), daemon=True).start()
    return WSGI(app)
