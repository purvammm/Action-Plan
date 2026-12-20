"""Safe HTTP fetching for untrusted destinations.

Protections:
* http/https only, no credentials in URLs, only ports 80/443.
* DNS is resolved once; every resolved address must be globally routable. The TCP connection is pinned to the
  checked address (prevents DNS-rebinding to local or private networks). TLS still verifies the hostname.
* Redirects are followed manually (max 5) and each hop is re-validated.
* Download size limits, timeouts, per-host pacing, Retry-After aware backoff signals.
* Bodies are returned as bytes; callers parse them as data. Nothing fetched is ever executed or rendered as HTML.
"""
from __future__ import annotations

import gzip
import http.client
import ipaddress
import socket
import ssl
import threading
import time
import zlib
from dataclasses import dataclass, field
from urllib.parse import urljoin, urlsplit, urlunsplit

from .. import config

_BLOCKED_SUFFIXES = (".localhost", ".local", ".internal", ".lan", ".home", ".corp", ".intranet", ".arpa")
_ALLOWED_PORTS = {None, 80, 443}
_REDIRECT_CODES = {301, 302, 303, 307, 308}


class FetchError(Exception):
    def __init__(self, message: str, *, status: int | None = None, retry_after: float | None = None,
                 transient: bool = False):
        super().__init__(message)
        self.status = status
        self.retry_after = retry_after
        self.transient = transient


class BlockedDestination(FetchError):
    pass


@dataclass
class Response:
    url: str
    final_url: str
    status: int
    headers: dict
    body: bytes
    elapsed_ms: int
    redirects: list = field(default_factory=list)

    def text(self) -> str:
        ctype = self.headers.get("content-type", "")
        charset = "utf-8"
        if "charset=" in ctype:
            charset = ctype.split("charset=", 1)[1].split(";")[0].strip().strip('"') or "utf-8"
        try:
            return self.body.decode(charset, errors="replace")
        except LookupError:
            return self.body.decode("utf-8", errors="replace")


def validate_url(url: str) -> tuple[str, str, int, str]:
    """Return (scheme, host, port, normalized_url) or raise BlockedDestination."""
    if not isinstance(url, str) or len(url) > 2048:
        raise BlockedDestination("URL missing or too long")
    parts = urlsplit(url.strip())
    scheme = parts.scheme.lower()
    if scheme not in ("http", "https"):
        raise BlockedDestination(f"scheme '{scheme}' not allowed")
    if parts.username or parts.password:
        raise BlockedDestination("credentials in URL not allowed")
    host = (parts.hostname or "").lower().rstrip(".")
    if not host:
        raise BlockedDestination("no host")
    try:
        port = parts.port
    except ValueError:
        raise BlockedDestination("invalid port")
    if port not in _ALLOWED_PORTS:
        raise BlockedDestination(f"port {port} not allowed")
    if host == "localhost" or host.endswith(_BLOCKED_SUFFIXES) or "." not in host:
        raise BlockedDestination(f"host '{host}' is local or unqualified")
    try:
        ip = ipaddress.ip_address(host)
    except ValueError:
        ip = None
    if ip is not None and not _ip_is_public(ip):
        raise BlockedDestination("IP literal is not a public address")
    eff_port = port or (443 if scheme == "https" else 80)
    netloc = host if port in (None, 80 if scheme == "http" else 443) else f"{host}:{port}"
    normalized = urlunsplit((scheme, netloc, parts.path or "/", parts.query, ""))
    return scheme, host, eff_port, normalized


def _ip_is_public(ip: ipaddress._BaseAddress) -> bool:
    if isinstance(ip, ipaddress.IPv6Address) and ip.ipv4_mapped is not None:
        ip = ip.ipv4_mapped
    if ip.is_multicast or ip.is_unspecified or ip.is_loopback or ip.is_link_local or ip.is_private or ip.is_reserved:
        return False
    return bool(ip.is_global)


Resolver = "callable(host, port) -> list[str]"


def default_resolver(host: str, port: int) -> list[str]:
    infos = socket.getaddrinfo(host, port, type=socket.SOCK_STREAM)
    return list(dict.fromkeys(info[4][0] for info in infos))


class _PinnedHTTPConnection(http.client.HTTPConnection):
    def __init__(self, host: str, ip: str, port: int, timeout: float):
        super().__init__(host, port, timeout=timeout)
        self._pinned_ip = ip

    def connect(self) -> None:
        self.sock = socket.create_connection((self._pinned_ip, self.port), self.timeout)


class _PinnedHTTPSConnection(http.client.HTTPSConnection):
    def __init__(self, host: str, ip: str, port: int, timeout: float, context: ssl.SSLContext):
        super().__init__(host, port, timeout=timeout, context=context)
        self._pinned_ip = ip
        self._ctx = context

    def connect(self) -> None:
        sock = socket.create_connection((self._pinned_ip, self.port), self.timeout)
        self.sock = self._ctx.wrap_socket(sock, server_hostname=self.host)


class HostPacer:
    """Enforces a minimum interval between requests to the same host, across threads."""

    def __init__(self, interval_s: float = 1.5):
        self.interval_s = interval_s
        self._next: dict[str, float] = {}
        self._lock = threading.Lock()

    def wait(self, host: str) -> None:
        while True:
            with self._lock:
                now = time.monotonic()
                nxt = self._next.get(host, 0.0)
                if now >= nxt:
                    self._next[host] = now + self.interval_s
                    return
                delay = nxt - now
            time.sleep(min(delay, 2.0))

    def penalize(self, host: str, seconds: float) -> None:
        with self._lock:
            self._next[host] = max(self._next.get(host, 0.0), time.monotonic() + seconds)


class SafeFetcher:
    def __init__(self, *, user_agent: str = config.USER_AGENT, resolver=default_resolver,
                 pacer: HostPacer | None = None, connect_timeout: float = 10.0, read_timeout: float = 25.0,
                 max_redirects: int = 5, ssl_context: ssl.SSLContext | None = None, transport=None):
        self.user_agent = user_agent
        self.resolver = resolver
        self.pacer = pacer or HostPacer()
        self.connect_timeout = connect_timeout
        self.read_timeout = read_timeout
        self.max_redirects = max_redirects
        self.ssl_context = ssl_context or ssl.create_default_context()
        # `transport` lets tests inject canned responses: callable(method, url, headers) -> Response-like tuple
        self.transport = transport
        # Usage accounting for the cost model: bytes received (after decompression) and requests made, all hops.
        self.bytes_received = 0
        self.requests_made = 0
        self._count_lock = threading.Lock()

    def get(self, url: str, *, max_bytes: int = 2_000_000, accept: str = "*/*", headers: dict | None = None,
            allowed_hosts: set[str] | None = None) -> Response:
        start = time.monotonic()
        redirects: list[str] = []
        current = url
        for _hop in range(self.max_redirects + 1):
            scheme, host, port, normalized = validate_url(current)
            if allowed_hosts is not None and not _host_allowed(host, allowed_hosts):
                raise BlockedDestination(f"redirect to host '{host}' outside the allowed scope")
            req_headers = {
                "User-Agent": self.user_agent,
                "Accept": accept,
                "Accept-Encoding": "gzip",
                "Connection": "close",
            }
            if headers:
                for k, v in headers.items():
                    if k.lower() in ("host", "cookie", "authorization"):
                        continue
                    req_headers[k] = v
            self.pacer.wait(host)
            status, resp_headers, body = self._request(scheme, host, port, normalized, req_headers, max_bytes)
            with self._count_lock:
                self.requests_made += 1
                self.bytes_received += len(body or b"")
            if status in _REDIRECT_CODES:
                loc = resp_headers.get("location")
                if not loc:
                    raise FetchError("redirect without location", status=status)
                current = urljoin(normalized, loc)
                redirects.append(current)
                continue
            if status == 429 or status == 503:
                ra = _parse_retry_after(resp_headers.get("retry-after"))
                self.pacer.penalize(host, ra or 30.0)
                raise FetchError(f"HTTP {status}", status=status, retry_after=ra, transient=True)
            elapsed = int((time.monotonic() - start) * 1000)
            return Response(url=url, final_url=normalized, status=status, headers=resp_headers, body=body,
                            elapsed_ms=elapsed, redirects=redirects)
        raise FetchError("too many redirects")

    def _request(self, scheme: str, host: str, port: int, url: str, headers: dict, max_bytes: int):
        if self.transport is not None:
            return self.transport("GET", url, headers)
        try:
            ips = self.resolver(host, port)
        except socket.gaierror as exc:
            raise FetchError(f"DNS failure for {host}: {exc}", transient=True)
        if not ips:
            raise FetchError(f"no addresses for {host}", transient=True)
        for ip in ips:
            if not _ip_is_public(ipaddress.ip_address(ip)):
                raise BlockedDestination(f"{host} resolves to a non-public address")
        ip = ips[0]
        parts = urlsplit(url)
        path = parts.path or "/"
        if parts.query:
            path += "?" + parts.query
        if scheme == "https":
            conn = _PinnedHTTPSConnection(host, ip, port, self.connect_timeout, self.ssl_context)
        else:
            conn = _PinnedHTTPConnection(host, ip, port, self.connect_timeout)
        try:
            conn.request("GET", path, headers=headers)
            if conn.sock is not None:
                conn.sock.settimeout(self.read_timeout)
            resp = conn.getresponse()
            status = resp.status
            resp_headers = {k.lower(): v for k, v in resp.getheaders()}
            declared = resp_headers.get("content-length")
            if declared and declared.isdigit() and int(declared) > max_bytes:
                raise FetchError(f"response too large ({declared} bytes)", status=status)
            chunks = []
            total = 0
            while True:
                chunk = resp.read(65536)
                if not chunk:
                    break
                total += len(chunk)
                if total > max_bytes:
                    raise FetchError(f"response exceeds {max_bytes} bytes", status=status)
                chunks.append(chunk)
            body = b"".join(chunks)
        except (socket.timeout, TimeoutError) as exc:
            raise FetchError(f"timeout: {exc}", transient=True)
        except (ConnectionError, OSError, http.client.HTTPException) as exc:
            if isinstance(exc, FetchError):
                raise
            raise FetchError(f"connection error: {exc}", transient=True)
        finally:
            conn.close()
        enc = resp_headers.get("content-encoding", "").lower()
        if enc == "gzip":
            body = _gunzip_limited(body, max_bytes)
        elif enc == "deflate":
            body = _inflate_limited(body, max_bytes)
        if status >= 500:
            raise FetchError(f"HTTP {status}", status=status, transient=True)
        return status, resp_headers, body


def _gunzip_limited(data: bytes, max_bytes: int) -> bytes:
    d = zlib.decompressobj(16 + zlib.MAX_WBITS)
    out = d.decompress(data, max_bytes + 1)
    if len(out) > max_bytes or d.unconsumed_tail:
        raise FetchError("decompressed response too large")
    return out


def _inflate_limited(data: bytes, max_bytes: int) -> bytes:
    d = zlib.decompressobj()
    out = d.decompress(data, max_bytes + 1)
    if len(out) > max_bytes or d.unconsumed_tail:
        raise FetchError("decompressed response too large")
    return out


def _parse_retry_after(value: str | None) -> float | None:
    if not value:
        return None
    try:
        return min(float(value), 600.0)
    except ValueError:
        return None


def _host_allowed(host: str, allowed: set[str]) -> bool:
    return any(host == a or host.endswith("." + a) for a in allowed)


__all__ = ["SafeFetcher", "Response", "FetchError", "BlockedDestination", "validate_url", "HostPacer", "gzip"]
