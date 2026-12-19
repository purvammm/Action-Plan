"""Build the outgoing message with the standard library and inspect the final bytes before dispatch.

The sender never accepts MIME, header lists, recipients or files from any other component. It builds a new
plain-text message from the approved values and then re-parses the bytes it is about to send.
"""
from __future__ import annotations

import email.policy
import re
from email.headerregistry import Address
from email.message import EmailMessage
from email.parser import BytesParser
from email.utils import formatdate, getaddresses

from ..discovery.contacts import STRICT_ADDRESS
from ..util import clock
from ..util.text import sha256_hex

ALLOWED_HEADERS = {"from", "to", "subject", "date", "mime-version", "content-type", "content-transfer-encoding"}
_SAFE_FILENAME = re.compile(r"^[A-Za-z0-9 ._\-()]{1,120}\.pdf$")


class MessageError(ValueError):
    pass


def _check_addr(addr: str) -> None:
    if not isinstance(addr, str) or not STRICT_ADDRESS.match(addr) or any(ch in addr for ch in "\r\n,;<>\"'() "):
        raise MessageError("address is not a single plain mailbox")


def build_message(*, from_addr: str, to_addr: str, subject: str, body: str,
                  attachment: tuple[str, bytes] | None = None) -> bytes:
    _check_addr(from_addr)
    _check_addr(to_addr)
    if not subject or any(ch in subject for ch in "\r\n\x00"):
        raise MessageError("subject contains a line break or control character")
    if "\x00" in body:
        raise MessageError("body contains a NUL byte")
    msg = EmailMessage(policy=email.policy.SMTP)
    msg["From"] = Address(addr_spec=from_addr)
    msg["To"] = Address(addr_spec=to_addr)
    msg["Subject"] = subject
    msg["Date"] = formatdate(clock.now().timestamp(), usegmt=True)
    msg.set_content(body, subtype="plain", charset="utf-8")
    if attachment is not None:
        name, data = attachment
        if not _SAFE_FILENAME.match(name or ""):
            raise MessageError("attachment name must be a plain .pdf filename")
        if not data.startswith(b"%PDF-"):
            raise MessageError("attachment is not a PDF")
        msg.add_attachment(data, maintype="application", subtype="pdf", filename=name)
    return msg.as_bytes()


def inspect_message(raw: bytes, *, expected_from: str, expected_to: str, expected_subject: str, expected_body: str,
                    expected_attachment_sha256: str | None, expected_attachment_name: str | None = None) -> list[str]:
    """Return a list of problems. Empty list = the bytes contain exactly the approved message."""
    problems: list[str] = []
    sep = raw.find(b"\r\n\r\n")
    if sep < 0:
        sep = raw.find(b"\n\n")
    if sep < 0:
        return ["message has no header/body separator"]
    header_block = raw[:sep].decode("ascii", errors="replace").replace("\r\n", "\n")
    names = []
    for line in header_block.split("\n"):
        if not line:
            continue
        if line[0] in " \t":
            continue  # folded continuation
        if ":" not in line:
            problems.append("malformed header line")
            continue
        names.append(line.split(":", 1)[0].strip().lower())
    for n in names:
        if n not in ALLOWED_HEADERS:
            problems.append(f"forbidden header '{n}'")
    for required in ("from", "to", "subject"):
        if names.count(required) != 1:
            problems.append(f"expected exactly one '{required}' header, found {names.count(required)}")
    msg = BytesParser(policy=email.policy.default).parsebytes(raw)
    to_values = msg.get_all("To") or []
    tos = getaddresses([str(v) for v in to_values])
    if len(tos) != 1:
        problems.append(f"expected exactly one recipient, found {len(tos)}")
    elif tos[0][1] != expected_to:
        problems.append("recipient differs from the approved address")
    for h in ("Cc", "Bcc", "Reply-To", "Sender", "Resent-To", "Resent-Cc", "Resent-Bcc", "Resent-From"):
        if msg.get_all(h):
            problems.append(f"forbidden header '{h}'")
    froms = getaddresses([str(v) for v in (msg.get_all("From") or [])])
    if len(froms) != 1 or froms[0][1] != expected_from:
        problems.append("sender differs from the approved account")
    if str(msg.get("Subject", "")) != expected_subject:
        problems.append("subject differs from the approved subject")
    texts, attachments = [], []
    for part in msg.walk():
        if part.is_multipart():
            continue
        disp = part.get_content_disposition()
        ctype = part.get_content_type()
        if disp == "attachment":
            attachments.append(part)
        elif ctype == "text/plain":
            texts.append(part)
        else:
            problems.append(f"unexpected part {ctype}")
    if len(texts) != 1:
        problems.append(f"expected one plain-text body, found {len(texts)}")
    else:
        content = texts[0].get_content().replace("\r\n", "\n")
        if content.rstrip("\n") != expected_body.replace("\r\n", "\n").rstrip("\n"):
            problems.append("body differs from the approved body")
    if expected_attachment_sha256 is None:
        if attachments:
            problems.append("unapproved attachment present")
    else:
        if len(attachments) != 1:
            problems.append("approved attachment missing or duplicated")
        else:
            data = attachments[0].get_payload(decode=True) or b""
            if sha256_hex(data) != expected_attachment_sha256:
                problems.append("attachment bytes differ from the approved file")
            if expected_attachment_name and attachments[0].get_filename() != expected_attachment_name:
                problems.append("attachment name differs from the approved name")
    return problems
