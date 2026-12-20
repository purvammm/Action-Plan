"""Sealed discovery evidence and signed approvals.

Only `seal_email_evidence` creates an evidence record that can make an address sendable. It must be called by
the discovery worker with bytes the worker itself fetched; it re-checks that the exact address occurs in those
bytes before signing. Approvals bind every value the sender will use.
"""
from __future__ import annotations

import re
import sqlite3
from dataclasses import dataclass

from ..util import clock
from ..util.text import canonical_json, random_id, sha256_hex
from .keys import KeyStore

SEAL_VERSION = 1
APPROVAL_VERSION = 1


class SealError(ValueError):
    pass


def address_key(address: str) -> str:
    """Dedup key. The stored address keeps its original spelling; only the key is lowercased."""
    return address.strip().lower()


def domain_of(address: str) -> str:
    return address.rsplit("@", 1)[-1].lower()


def evidence_seal_digest(row: dict) -> str:
    return sha256_hex(row["sealed_payload"] + "|" + row["seal"])


def seal_email_evidence(conn: sqlite3.Connection, keys: KeyStore, *, address: str, employer_id: str | None,
                        employer_domain: str | None, source_id: str | None, source_url: str, fetched_text: str,
                        content_sha256: str, method: str, excerpt: str, context_purpose: str,
                        person_name: str | None = None, person_title: str | None = None,
                        job_id: str | None = None) -> dict:
    if not address or "@" not in address:
        raise SealError("not an address")
    if address not in fetched_text:
        # The exact spelling must occur in the content the discovery worker retrieved and parsed
        # (visible text plus decoded mailto targets). `content_sha256` is the hash of the raw fetched bytes.
        raise SealError("address does not occur in the retrieved content")
    if excerpt and address not in excerpt:
        raise SealError("excerpt must contain the address")
    if not source_url.startswith(("https://", "http://")):
        raise SealError("source must be a retrieved URL")
    evid = random_id("ev")
    retrieved_at = clock.now_iso()
    payload = {
        "v": SEAL_VERSION,
        "evidence_id": evid,
        "kind": "email",
        "address": address,
        "address_key": address_key(address),
        "employer_id": employer_id,
        "employer_domain": employer_domain,
        "source_url": source_url,
        "retrieved_at": retrieved_at,
        "method": method,
        "excerpt_sha256": sha256_hex(excerpt),
        "content_sha256": content_sha256,
        "context_purpose": context_purpose,
        "person_name": person_name,
        "job_id": job_id,
    }
    payload_s = canonical_json(payload)
    alg, kid, sig = keys.sign("discovery", payload_s.encode("utf-8"))
    row = {
        "id": evid, "kind": "email", "address": address, "address_key": address_key(address),
        "employer_id": employer_id, "employer_domain": employer_domain, "source_id": source_id,
        "source_url": source_url, "retrieved_at": retrieved_at, "method": method, "excerpt": excerpt,
        "context_purpose": context_purpose, "person_name": person_name, "person_title": person_title,
        "job_id": job_id, "content_sha256": content_sha256, "sealed_payload": payload_s, "seal_alg": alg,
        "seal_key_id": kid, "seal": sig, "created_at": retrieved_at,
    }
    cols = ",".join(row.keys())
    conn.execute(f"INSERT INTO evidence ({cols}) VALUES ({','.join('?' * len(row))})", tuple(row.values()))
    return row


@dataclass
class EvidenceVerdict:
    ok: bool
    reason: str
    payload: dict | None = None


def verify_evidence(keys: KeyStore, row: dict | None) -> EvidenceVerdict:
    import json

    if not row:
        return EvidenceVerdict(False, "no sealed evidence record")
    if not keys.verify("discovery", row["sealed_payload"].encode("utf-8"), row["seal"], row["seal_key_id"],
                       row["seal_alg"]):
        return EvidenceVerdict(False, "evidence seal signature invalid (not minted by the discovery service)")
    try:
        payload = json.loads(row["sealed_payload"])
    except ValueError:
        return EvidenceVerdict(False, "evidence payload unreadable")
    for col in ("address", "address_key", "employer_id", "source_url", "retrieved_at", "method"):
        if payload.get(col) != row.get(col):
            return EvidenceVerdict(False, f"evidence column '{col}' differs from its seal")
    if payload.get("evidence_id") != row["id"]:
        return EvidenceVerdict(False, "evidence id differs from its seal")
    if payload.get("excerpt_sha256") != sha256_hex(row["excerpt"]):
        return EvidenceVerdict(False, "evidence excerpt altered")
    return EvidenceVerdict(True, "seal valid", payload)


# ------------------------------------------------------------------------------------------------ approvals
_HDR_SAFE = re.compile(r"^[^\r\n\x00]*$")


def approval_payload(item: dict, batch: dict, approval_id: str, nonce: str, expires_at: str) -> dict:
    return {
        "v": APPROVAL_VERSION,
        "approval_id": approval_id,
        "batch_id": batch["id"],
        "freeze_digest": batch["freeze_digest"],
        "mode": batch["mode"],
        "item_id": item["id"],
        "seq": item["seq"],
        "nonce": nonce,
        "from_addr": item["from_addr"],
        "to_addr": item["to_addr"],
        "evidence_id": item["evidence_id"],
        "evidence_seal_sha256": item["evidence_seal_sha256"],
        "contact_id": item["contact_id"],
        "employer_id": item["employer_id"],
        "job_id": item["job_id"],
        "purpose": item["purpose"],
        "subject_sha256": sha256_hex(item["subject"]),
        "body_sha256": sha256_hex(item["body"]),
        "links": item["links"],
        "attachment_name": item["attachment_name"],
        "attachment_sha256": item["attachment_sha256"],
        "scheduled_utc": item["scheduled_utc"],
        "window_start_utc": item["window_start_utc"],
        "window_end_utc": item["window_end_utc"],
        "item_hash": item["item_hash"],
        "view": item.get("view"),
        "created_at": clock.now_iso(),
        "expires_at": expires_at,
    }


def sign_approval(keys: KeyStore, payload: dict) -> tuple[str, str, str, str]:
    s = canonical_json(payload)
    alg, kid, sig = keys.sign("approval", s.encode("utf-8"))
    return s, alg, kid, sig


def verify_approval(keys: KeyStore, row: dict | None) -> tuple[bool, str, dict | None]:
    import json

    if not row:
        return False, "no approval", None
    if not keys.verify("approval", row["payload"].encode("utf-8"), row["signature"], row["key_id"], row["alg"]):
        return False, "approval signature invalid", None
    try:
        payload = json.loads(row["payload"])
    except ValueError:
        return False, "approval payload unreadable", None
    if payload.get("approval_id") != row["id"] or payload.get("nonce") != row["nonce"]:
        return False, "approval record does not match its signed payload", None
    if payload.get("item_id") != row["item_id"] or payload.get("batch_id") != row["batch_id"]:
        return False, "approval bound to a different item or batch", None
    if payload.get("expires_at") != row["expires_at"]:
        return False, "approval expiry altered", None
    return True, "approval signature valid", payload


def header_safe(value: str) -> bool:
    return bool(_HDR_SAFE.match(value or ""))
