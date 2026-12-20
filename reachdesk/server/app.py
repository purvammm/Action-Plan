"""Local web service. Loopback only, authenticated session, Host/Origin/CSRF checks, strict JSON schemas.

The service holds the approval signing key. It never holds Gmail credentials and never sends mail: it starts the
separate sender and discovery processes as subprocesses.
"""
from __future__ import annotations

import base64
import json
import os
import re
import secrets
import subprocess
import sys
import threading
import time
import traceback
import webbrowser
from http import HTTPStatus
from http.cookies import SimpleCookie
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from .. import __version__, batches, config, portability, services
from ..net.fetch import BlockedDestination, validate_url
from ..util import clock
from ..util.logs import log
from ..util.text import fold, jdumps, jloads, random_id
from . import api_views

MAX_BODY = 8_000_000
STATIC = {"/": ("index.html", "text/html; charset=utf-8"), "/app.js": ("app.js", "text/javascript; charset=utf-8"),
          "/app.css": ("app.css", "text/css; charset=utf-8"),
          "/manifest.webmanifest": ("manifest.webmanifest", "application/manifest+json"),
          "/icons/icon-180.png": ("icons/icon-180.png", "image/png"), "/icons/icon-192.png": ("icons/icon-192.png", "image/png"),
          "/icons/icon-512.png": ("icons/icon-512.png", "image/png"), "/icons/icon.svg": ("icons/icon.svg", "image/svg+xml")}
CSP = ("default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; "
       "manifest-src 'self'; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'")


class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status


class App:
    mode = "local"

    def __init__(self, ctx, port: int):
        self.ctx = ctx
        self.db = ctx.db
        self.keys = ctx.keys
        self.port = port
        self.login_tokens: set[str] = set()
        self.sessions: dict[str, dict] = {}
        self.lock = threading.Lock()
        self.children: dict[str, subprocess.Popen] = {}
        self.routes: list[tuple[str, re.Pattern, callable, dict | None]] = []
        self.register_routes()

    def register_routes(self) -> None:
        """Earlier registrations win, so cloud mode can put its own versions of a few routes first."""
        from . import extra_views

        extra_views.register(self)
        api_views.register(self)

    def on_run_queued(self, run_id: str) -> None:
        """Desktop app: start the queued people search now unless one is already running (the background loop
        starts the next one when it finishes). Cloud mode overrides this: its discovery service picks runs up."""
        if not self.child_status("find").get("running"):
            self.spawn("find", ["find", "--run-id", run_id])

    # ------------------------------------------------------------------ routing helpers
    def route(self, method: str, pattern: str, schema: dict | None = None):
        rx = re.compile("^" + pattern + "$")

        def deco(fn):
            self.routes.append((method, rx, fn, schema))
            return fn
        return deco

    def new_login_token(self) -> str:
        t = secrets.token_urlsafe(32)
        with self.lock:
            self.login_tokens.add(t)
        p = self.ctx.paths.runtime / "login-url.txt"
        fd = os.open(str(p), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        with os.fdopen(fd, "w") as fh:
            fh.write(f"http://127.0.0.1:{self.port}/login?t={t}\n")
        return t

    def spawn(self, name: str, args: list[str]) -> dict:
        with self.lock:
            proc = self.children.get(name)
            if proc and proc.poll() is None:
                return {"started": False, "message": f"{name} already running", "pid": proc.pid}
            env = dict(os.environ)
            env["REACHDESK_HOME"] = str(self.ctx.paths.home)
            # Child output goes to a log file; force UTF-8 so Windows code pages cannot break printing.
            env["PYTHONUTF8"] = "1"
            env["PYTHONIOENCODING"] = "utf-8"
            log_path = self.ctx.paths.logs / f"{name}.out"
            fh = open(log_path, "ab")
            proc = subprocess.Popen([sys.executable, "-m", "reachdesk", "--home", str(self.ctx.paths.home), *args],
                                    stdout=fh, stderr=subprocess.STDOUT, env=env,
                                    cwd=str(Path(__file__).resolve().parents[2]))
            self.children[name] = proc
            return {"started": True, "pid": proc.pid}

    def child_status(self, name: str) -> dict:
        proc = self.children.get(name)
        if not proc:
            return {"running": False}
        code = proc.poll()
        return {"running": code is None, "exit_code": code, "pid": proc.pid}

    def stop_child(self, name: str) -> bool:
        proc = self.children.get(name)
        if proc and proc.poll() is None:
            proc.terminate()
            try:
                proc.wait(timeout=10)
            except subprocess.TimeoutExpired:
                proc.kill()
            return True
        return False


def validate(schema: dict, body) -> dict:
    """Tiny strict validator: unknown keys are rejected; types are checked."""
    if not isinstance(body, dict):
        raise ApiError(400, "JSON object expected")
    unknown = set(body) - set(schema)
    if unknown:
        raise ApiError(400, f"unknown field(s): {sorted(unknown)}")
    out = {}
    for key, spec in schema.items():
        typ, required = spec if isinstance(spec, tuple) else (spec, False)
        if key not in body or body[key] is None:
            if required:
                raise ApiError(400, f"missing field '{key}'")
            continue
        v = body[key]
        if typ == "str":
            if not isinstance(v, str) or len(v) > 20000:
                raise ApiError(400, f"'{key}' must be text")
        elif typ == "int":
            if not isinstance(v, int) or isinstance(v, bool):
                raise ApiError(400, f"'{key}' must be an integer")
        elif typ == "bool":
            if not isinstance(v, bool):
                raise ApiError(400, f"'{key}' must be true/false")
        elif typ == "list[str]":
            if not isinstance(v, list) or not all(isinstance(x, str) and len(x) < 4000 for x in v) or len(v) > 2000:
                raise ApiError(400, f"'{key}' must be a list of text")
        elif typ == "dict":
            if not isinstance(v, dict):
                raise ApiError(400, f"'{key}' must be an object")
        elif typ == "any":
            pass
        out[key] = v
    return out


def make_handler(app: App):
    allowed_hosts = {f"127.0.0.1:{app.port}", f"localhost:{app.port}"}
    allowed_origins = {f"http://127.0.0.1:{app.port}", f"http://localhost:{app.port}"}

    class Handler(BaseHTTPRequestHandler):
        server_version = "ReachDesk"
        sys_version = ""

        def log_message(self, fmt, *args):  # keep request logs out of stdout; no query strings logged
            log.debug("http %s %s", self.command, urlsplit(self.path).path)

        # ------------------------------------------------------------ helpers
        def _headers_common(self, ctype: str):
            self.send_header("Content-Type", ctype)
            self.send_header("Content-Security-Policy", CSP)
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("X-Frame-Options", "DENY")
            self.send_header("Referrer-Policy", "no-referrer")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Resource-Policy", "same-origin")
            self.send_header("Permissions-Policy", "camera=(), microphone=(), geolocation=()")

        def _json(self, status: int, payload, extra_headers: dict | None = None):
            data = json.dumps(payload, ensure_ascii=False, default=str).encode("utf-8")
            self.send_response(status)
            self._headers_common("application/json; charset=utf-8")
            for k, v in (extra_headers or {}).items():
                self.send_header(k, v)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _text(self, status: int, text: str, ctype="text/plain; charset=utf-8", extra=None):
            data = text.encode("utf-8")
            self.send_response(status)
            self._headers_common(ctype)
            for k, v in (extra or {}).items():
                self.send_header(k, v)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)

        def _session(self) -> dict | None:
            raw = self.headers.get("Cookie")
            if not raw:
                return None
            c = SimpleCookie()
            try:
                c.load(raw)
            except Exception:
                return None
            sid = c.get("rd_session")
            if not sid:
                return None
            return app.sessions.get(sid.value)

        def _check_host(self) -> bool:
            host = (self.headers.get("Host") or "").lower()
            if host not in allowed_hosts:
                self._text(421, "Misdirected request")
                return False
            return True

        # ------------------------------------------------------------ verbs
        def do_GET(self):
            if not self._check_host():
                return
            parts = urlsplit(self.path)
            if parts.path == "/login":
                t = (parse_qs(parts.query).get("t") or [""])[0]
                with app.lock:
                    ok = t in app.login_tokens
                    if ok:
                        app.login_tokens.discard(t)
                if not ok:
                    self._text(403, "This sign-in link was already used or is invalid. Run 'reachdesk open' "
                                    "(Windows: reachdesk.bat open) for a fresh link, or restart ReachDesk.")
                    return
                sid = secrets.token_urlsafe(32)
                app.sessions[sid] = {"csrf": secrets.token_urlsafe(24), "created": clock.now_iso()}
                # Each link works once; keep a fresh unused one in run/login-url.txt for `reachdesk open`.
                app.new_login_token()
                self.send_response(303)
                self.send_header("Set-Cookie", f"rd_session={sid}; HttpOnly; SameSite=Strict; Path=/")
                self.send_header("Location", "/")
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
            if parts.path in STATIC:
                if not self._session():
                    self._text(401, "Not signed in. Run 'reachdesk open' (Windows: reachdesk.bat open) to open a "
                                    "fresh sign-in link, or use the link printed when ReachDesk started.")
                    return
                name, ctype = STATIC[parts.path]
                data = (config.WEB_DIR / name).read_bytes()
                self.send_response(200)
                self._headers_common(ctype)
                self.send_header("Content-Length", str(len(data)))
                self.end_headers()
                self.wfile.write(data)
                return
            self._dispatch("GET", parts)

        def do_POST(self):
            if not self._check_host():
                return
            self._dispatch("POST", urlsplit(self.path))

        def do_PUT(self):
            self._text(405, "Method not allowed")

        def do_DELETE(self):
            self._text(405, "Method not allowed")

        def _dispatch(self, method: str, parts):
            sess = self._session()
            if method == "GET" and parts.path == "/api/auth/status":
                self._json(200, {"mode": "local", "signed_in": bool(sess)})
                return
            if not sess:
                self._json(401, {"error": "not signed in"})
                return
            body = None
            if method == "POST":
                origin = self.headers.get("Origin")
                if origin and origin not in allowed_origins:
                    self._json(403, {"error": "cross-origin request refused"})
                    return
                if self.headers.get("Sec-Fetch-Site") not in (None, "same-origin"):
                    self._json(403, {"error": "cross-site request refused"})
                    return
                if not secrets.compare_digest(self.headers.get("X-ReachDesk-CSRF", ""), sess["csrf"]):
                    self._json(403, {"error": "missing or wrong CSRF token"})
                    return
                if not (self.headers.get("Content-Type") or "").startswith("application/json"):
                    self._json(415, {"error": "JSON required"})
                    return
                length = int(self.headers.get("Content-Length") or 0)
                if length > MAX_BODY:
                    self._json(413, {"error": "request too large"})
                    return
                try:
                    body = json.loads(self.rfile.read(length) or b"{}")
                except ValueError:
                    self._json(400, {"error": "invalid JSON"})
                    return
            query = {k: v[0] for k, v in parse_qs(parts.query).items()}
            for m, rx, fn, schema in app.routes:
                if m != method:
                    continue
                match = rx.match(parts.path)
                if not match:
                    continue
                try:
                    args = validate(schema, body) if schema is not None and method == "POST" else (body or {})
                    result = fn(sess, match, query, args)
                    if isinstance(result, tuple) and result and result[0] == "__download__":
                        _, fname, ctype, content = result
                        self._text(200, content, ctype, {"Content-Disposition": f'attachment; filename="{fname}"'})
                    else:
                        self._json(200, result)
                except ApiError as e:
                    self._json(e.status, {"error": str(e)})
                except (ValueError, batches.BatchError, BlockedDestination) as e:
                    self._json(400, {"error": str(e)})
                except Exception as e:  # pragma: no cover
                    log.error("handler error: %s\n%s", e, traceback.format_exc())
                    self._json(500, {"error": "internal error (see logs)"})
                return
            self._json(404, {"error": "not found"})

    return Handler


def run_server(ctx, port: int = 8765, open_browser: bool = True, start_sender: bool = True) -> int:
    app = App(ctx, port)
    httpd = ThreadingHTTPServer(("127.0.0.1", port), make_handler(app))
    httpd.daemon_threads = True
    token = app.new_login_token()
    url = f"http://127.0.0.1:{port}/login?t={token}"
    if start_sender:
        app.spawn("sender", ["sender", "run", "--interval", "15"])
    threading.Thread(target=api_views.background_loop, args=(app,), daemon=True).start()
    print(f"ReachDesk {__version__} on http://127.0.0.1:{port} (loopback only).")
    print(f"Sign in (one-time link): {url}")
    print("Mode: simulation unless you enable live mode in Settings. Gmail: "
          + ((ctx.db.get_control('gmail_account') or {}).get('value') or "not connected") + ".")
    if open_browser:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        for name in list(app.children):
            app.stop_child(name)
        httpd.server_close()
    return 0
