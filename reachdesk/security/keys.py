"""Signing keys for sealed evidence and per-item approvals.

* Ed25519 (via the `cryptography` package). Private keys never live in the SQLite database.
* Two roles, two keys:
    - "discovery": held only by the discovery worker process. Seals the exact address it fetched.
    - "approval":  held only by the local service when the user approves a frozen batch.
* The sender worker loads only the PUBLIC keys. It can verify both proofs but cannot mint either.
* Private keys are stored in the OS credential store when one is available; otherwise in a 0600 key file
  in a separate directory. Each process declares its role and may only load the private key for that role.
* Cloud mode puts each private key in its own directory owned by that service's Unix user (`private_dirs`),
  so the operating system enforces the same separation: the web user cannot read the discovery key at all.
"""
from __future__ import annotations

import base64
import hashlib
import os
import stat
import threading
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey

ALG = "Ed25519"
ROLES = ("discovery", "approval")
_ALLOWED_PRIVATE = {
    "discovery": {"discovery"},
    "server": {"approval"},
    "sender": set(),
    "cli": set(),
    "test": {"discovery", "approval"},
}

_process_role = "cli"
_lock = threading.Lock()


class KeyAccessError(PermissionError):
    pass


def set_process_role(role: str) -> None:
    global _process_role
    if role not in _ALLOWED_PRIVATE:
        raise ValueError(f"unknown process role {role}")
    if role == "test" and os.environ.get("REACHDESK_TEST_MODE") != "1":
        raise KeyAccessError("test role is only available with REACHDESK_TEST_MODE=1")
    _process_role = role


def get_process_role() -> str:
    return _process_role


def _b64(b: bytes) -> str:
    return base64.b64encode(b).decode("ascii")


def _unb64(s: str) -> bytes:
    return base64.b64decode(s.encode("ascii"), validate=True)


def key_id_for(pub_raw: bytes) -> str:
    return hashlib.sha256(pub_raw).hexdigest()[:16]


class KeyStore:
    """Creates and loads role keys. `keys_dir` holds public keys (and private keys when no OS store)."""

    KEYRING_SERVICE = "ReachDesk-signing"

    def __init__(self, keys_dir: Path, use_keyring: bool | None = None,
                 private_dirs: dict[str, Path] | None = None, manage_dir: bool = True):
        self.keys_dir = Path(keys_dir)
        self.private_dirs = {role: Path(d) for role, d in (private_dirs or {}).items()}
        if manage_dir and not self.private_dirs:
            # Desktop layout: public and private key files share one private directory.
            self.keys_dir.mkdir(parents=True, exist_ok=True)
            if os.name == "posix":
                try:
                    os.chmod(self.keys_dir, stat.S_IRWXU)
                except OSError:
                    pass
        if use_keyring is None:
            use_keyring = os.environ.get("REACHDESK_TEST_MODE") != "1" and _keyring_usable()
        self.use_keyring = use_keyring
        self._pub_cache: dict[str, Ed25519PublicKey] = {}
        self._priv_cache: dict[str, Ed25519PrivateKey] = {}

    # -- paths -----------------------------------------------------------------------------------
    def _pub_path(self, role: str) -> Path:
        return self.keys_dir / f"{role}.pub"

    def _priv_path(self, role: str) -> Path:
        return self.private_dirs.get(role, self.keys_dir) / f"{role}.key"

    # -- creation ----------------------------------------------------------------------------------
    def ensure_keys(self) -> dict:
        """Create missing role keys. Only the setup/installer path should call this."""
        out = {}
        with _lock:
            for role in ROLES:
                if self._pub_path(role).exists():
                    out[role] = "exists"
                    continue
                priv = Ed25519PrivateKey.generate()
                raw_priv = priv.private_bytes(serialization.Encoding.Raw, serialization.PrivateFormat.Raw,
                                              serialization.NoEncryption())
                pub_raw = priv.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
                stored = False
                if self.use_keyring:
                    try:
                        import keyring  # type: ignore

                        keyring.set_password(self.KEYRING_SERVICE, f"{role}:{key_id_for(pub_raw)}", _b64(raw_priv))
                        stored = True
                        out[role] = "created (OS credential store)"
                    except Exception:  # pragma: no cover - depends on host
                        stored = False
                if not stored:
                    p = self._priv_path(role)
                    p.parent.mkdir(parents=True, exist_ok=True)
                    fd = os.open(str(p), os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
                    with os.fdopen(fd, "w", encoding="ascii") as fh:
                        fh.write(_b64(raw_priv))
                    out[role] = "created (key file, mode 0600)"
                self.keys_dir.mkdir(parents=True, exist_ok=True)
                self._pub_path(role).write_text(_b64(pub_raw), encoding="ascii")
        return out

    # -- loading ----------------------------------------------------------------------------------
    def public_key(self, role: str) -> tuple[Ed25519PublicKey, str]:
        if role not in ROLES:
            raise ValueError(role)
        p = self._pub_path(role)
        if not p.exists():
            raise KeyAccessError(f"public key for {role} is missing; run setup")
        raw = _unb64(p.read_text(encoding="ascii").strip())
        return Ed25519PublicKey.from_public_bytes(raw), key_id_for(raw)

    def _private_key(self, role: str) -> Ed25519PrivateKey:
        allowed = _ALLOWED_PRIVATE.get(_process_role, set())
        if role not in allowed:
            raise KeyAccessError(f"process role '{_process_role}' may not use the {role} signing key")
        if role in self._priv_cache:
            return self._priv_cache[role]
        pub, kid = self.public_key(role)
        raw_b64 = None
        if self.use_keyring:
            try:
                import keyring  # type: ignore

                raw_b64 = keyring.get_password(self.KEYRING_SERVICE, f"{role}:{kid}")
            except Exception:  # pragma: no cover
                raw_b64 = None
        if raw_b64 is None and self._priv_path(role).exists():
            raw_b64 = self._priv_path(role).read_text(encoding="ascii").strip()
        if raw_b64 is None:
            raise KeyAccessError(f"private key for {role} not found")
        priv = Ed25519PrivateKey.from_private_bytes(_unb64(raw_b64))
        derived = priv.public_key().public_bytes(serialization.Encoding.Raw, serialization.PublicFormat.Raw)
        if key_id_for(derived) != kid:
            raise KeyAccessError(f"{role} private key does not match its public key")
        self._priv_cache[role] = priv
        return priv

    # -- operations --------------------------------------------------------------------------------
    def sign(self, role: str, payload: bytes) -> tuple[str, str, str]:
        priv = self._private_key(role)
        _, kid = self.public_key(role)
        return ALG, kid, _b64(priv.sign(payload))

    def verify(self, role: str, payload: bytes, signature_b64: str, key_id: str, alg: str = ALG) -> bool:
        if alg != ALG:
            return False
        try:
            pub, kid = self.public_key(role)
        except KeyAccessError:
            return False
        if kid != key_id:
            return False
        try:
            pub.verify(_unb64(signature_b64), payload)
            return True
        except (InvalidSignature, ValueError, TypeError):
            return False


def _keyring_usable() -> bool:
    try:
        import keyring  # type: ignore
        from keyring.backends import fail  # type: ignore

        kr = keyring.get_keyring()
        if isinstance(kr, fail.Keyring):
            return False
        name = type(kr).__module__ + "." + type(kr).__name__
        if "null" in name.lower() or "plaintext" in name.lower():
            return False
        return True
    except Exception:
        return False


def secure_store_available() -> bool:
    return _keyring_usable()
