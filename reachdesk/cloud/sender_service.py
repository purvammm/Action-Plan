"""The sender service: dispatches approved items (simulation always available, Gmail only when switched on, live
mode is on and an account is confirmed) and owns the Gmail authorization endpoint and token.

It holds only public signing keys. It takes the single sender lease, so a second sender cannot dispatch. On start it
marks anything left 'dispatching' by a crash as "Unknown — check Sent" (never retried). Each tick dispatches at
most one due item, after the shared gate and the final message inspection (sender/worker.py).
"""
from __future__ import annotations

import os
import secrets
import socket
import socketserver
import threading
from pathlib import Path
from wsgiref.simple_server import WSGIRequestHandler, WSGIServer

from ..db import Database
from ..sender.worker import SenderWorker
from ..util import clock
from ..util.logs import log
from . import gmail_web, health


class _Handler(WSGIRequestHandler):
    def log_message(self, fmt, *args):  # never log query strings (they carry OAuth codes and state)
        log.debug("oauth %s", self.path.split("?", 1)[0])

    def address_string(self):
        return "proxy"


class _ThreadingWSGIServer(socketserver.ThreadingMixIn, WSGIServer):
    daemon_threads = True


class _UnixWSGIServer(socketserver.ThreadingMixIn, socketserver.UnixStreamServer):
    daemon_threads = True

    def server_bind(self):
        socketserver.UnixStreamServer.server_bind(self)
        self.server_name, self.server_port = "localhost", 0
        self.setup_environ()

    def setup_environ(self):
        self.base_environ = {"SERVER_NAME": "localhost", "SERVER_PORT": "0", "GATEWAY_INTERFACE": "CGI/1.1",
                             "SCRIPT_NAME": "", "REMOTE_HOST": ""}

    def get_app(self):
        return self.application

    def set_app(self, application):
        self.application = application


class _UnixHandler(_Handler):
    client_address = ("unix", 0)

    def setup(self):
        self.client_address = ("unix", 0)
        super().setup()


def serve_oauth(app, bind: str):
    """Serve the OAuth endpoint on a Unix socket (production) or a loopback port (tests)."""
    if bind.startswith("unix:"):
        path = Path(bind[5:])
        try:
            path.unlink()
        except FileNotFoundError:
            pass
        srv = _UnixWSGIServer(str(path), _UnixHandler)
        srv.set_app(app)
        os.chmod(path, 0o660)
    else:
        host, _, port = bind.rpartition(":")
        if host not in ("127.0.0.1", "localhost", "::1"):
            raise SystemExit("the OAuth endpoint binds to loopback or a Unix socket only")
        srv = _ThreadingWSGIServer((host, int(port)), _Handler)
        srv.set_app(app)
    t = threading.Thread(target=srv.serve_forever, daemon=True)
    t.start()
    return srv


class SenderService:
    def __init__(self, db: Database, keys, cfg, *, http=None, verify_id_token=None, live_factory=None):
        self.db, self.keys, self.cfg = db, keys, cfg
        self.box = gmail_web.TokenBox(cfg.sender_secrets, cfg.sender_state)
        self.endpoint = gmail_web.OAuthEndpoint(db, cfg, self.box, http=http, verify_id_token=verify_id_token)
        self.http = http
        self.worker = SenderWorker(db, keys, worker_id=f"{health.instance_id('sender')}-{secrets.token_hex(3)}")
        self.live_factory = live_factory
        self.stop = threading.Event()
        self._live_cache: tuple | None = None

    def live_transport(self):
        """A Gmail transport only when all three hold: the server switch, live mode, a confirmed account."""
        if not self.cfg.gmail_enabled or (self.db.get_control("live_mode") or {}).get("value") != "1":
            self._live_cache = None
            return None, None
        try:
            creds, acct = gmail_web.credentials(self.box, self.cfg, self.db)
        except gmail_web.OAuthError as exc:
            gmail_web.token_failed(self.db, str(exc))
            return None, None
        if not creds:
            return None, None
        if self._live_cache and self._live_cache[1] == acct:
            return self._live_cache
        try:
            if self.live_factory is not None:
                transport = self.live_factory(creds)
            else:
                from ..sender.transports import GmailTransport

                transport = GmailTransport(creds)
        except Exception as exc:  # noqa: BLE001
            gmail_web.token_failed(self.db, f"could not use the Gmail token ({exc.__class__.__name__})")
            return None, None
        self._live_cache = (transport, acct)
        return self._live_cache

    def tick(self) -> list[dict]:
        health.beat(self.db, "sender", self.worker.worker_id, {"mode": "live" if self.worker.live else "simulation"})
        gmail_web.process_requests(self.db, self.box, self.cfg, http=self.http)
        live, acct = self.live_transport()
        self.worker.live, self.worker.live_account = live, acct
        if not self.worker.holds_lease() and not self.worker.acquire_lease():
            return [{"status": "not_leader"}]
        out = self.worker.tick()
        for r in out:
            if r.get("status") not in ("waiting", "skip", "not_leader"):
                log.info("sender: %s %s", r.get("status"), r.get("item_id"))
        return out

    def run(self, interval: float = 15.0) -> None:
        srv = serve_oauth(self.endpoint, self.cfg.oauth_bind)
        log.info("sender %s started (OAuth endpoint on %s)", self.worker.worker_id, self.cfg.oauth_bind)
        while not self.worker.acquire_lease() and not self.stop.is_set():
            health.beat(self.db, "sender", self.worker.worker_id, {"waiting_for_lease": True})
            log.warning("another sender holds the lease; waiting")
            self.stop.wait(30)
        n = self.worker.recover()
        if n:
            log.warning("%d item(s) from before the restart are marked 'Unknown — check Sent'; nothing is resent", n)
        try:
            while not self.stop.is_set():
                try:
                    self.tick()
                except Exception as exc:  # noqa: BLE001 - keep the service alive; every check re-runs next tick
                    log.error("sender tick failed: %s", exc)
                self.stop.wait(interval)
        finally:
            self.worker.release()
            srv.shutdown()
            log.info("sender stopped; lease released")
