"""Diagnostic logging with redaction. Email addresses, bearer tokens and OAuth secrets are masked."""
from __future__ import annotations

import logging
import re
from pathlib import Path

_EMAIL = re.compile(r"([A-Za-z0-9._%+\-]{1,64})@([A-Za-z0-9.\-]+\.[A-Za-z]{2,})")
_BEARER = re.compile(r"(?i)(bearer\s+)[A-Za-z0-9._\-~+/=]{8,}")
_KV_SECRET = re.compile(
    r"(?i)((?:access_token|refresh_token|client_secret|id_token|api[_-]?key|password|code_verifier|code|token)"
    r"[\"']?\s*[:=]\s*[\"']?)([^\s\"'&,}]{4,})"
)


def redact(text: str) -> str:
    if not text:
        return text
    text = _BEARER.sub(r"\1[REDACTED]", text)
    text = _KV_SECRET.sub(r"\1[REDACTED]", text)
    text = _EMAIL.sub(lambda m: f"{m.group(1)[:1]}***@{m.group(2)}", text)
    return text


class RedactingFormatter(logging.Formatter):
    def format(self, record: logging.LogRecord) -> str:
        return redact(super().format(record))


def setup_logging(log_dir: Path | None, level: int = logging.INFO, name: str = "reachdesk") -> logging.Logger:
    logger = logging.getLogger("reachdesk")
    logger.setLevel(level)
    fmt = RedactingFormatter("%(asctime)s %(levelname)s %(name)s: %(message)s")
    if not any(getattr(h, "_rd", False) for h in logger.handlers):
        sh = logging.StreamHandler()
        sh.setFormatter(fmt)
        sh._rd = True  # type: ignore[attr-defined]
        logger.addHandler(sh)
        if log_dir is not None:
            log_dir.mkdir(parents=True, exist_ok=True)
            fh = logging.FileHandler(log_dir / f"{name}.log", encoding="utf-8")
            fh.setFormatter(fmt)
            fh._rd = True  # type: ignore[attr-defined]
            logger.addHandler(fh)
    return logger


log = logging.getLogger("reachdesk")
