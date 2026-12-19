"""Shared setup for every process: paths, database, keys."""
from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

from . import config
from .db import Database, open_db
from .security.keys import KeyStore, set_process_role
from .util.logs import setup_logging


@dataclass
class Context:
    paths: config.Paths
    db: Database
    keys: KeyStore


def make_context(role: str, home: Path | None = None, create_keys: bool = False) -> Context:
    set_process_role(role)
    paths = config.get_paths(home)
    setup_logging(paths.logs, name=role)
    db = open_db(paths)
    keys = KeyStore(paths.keys)
    if create_keys:
        keys.ensure_keys()
    return Context(paths=paths, db=db, keys=keys)
