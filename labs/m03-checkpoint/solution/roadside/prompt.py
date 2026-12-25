"""Versioned prompt files, prompts/<name>/<version>.yaml, rendered the way lesson 3.6 does it: trusted values filled
in when the file is loaded, customer values escaped into a fixed template, and a missing variable is an error."""
from __future__ import annotations

import datetime as dt
import hashlib
import html
import string
from dataclasses import dataclass

import yaml

from .data import PKG_DIR
from .schema import RoadsideRequest

REQUIRED = ("name", "version", "owner", "model_key", "changelog", "system", "user")


@dataclass(frozen=True)
class Prompt:
    name: str
    version: str
    owner: str
    model_key: str
    changelog: list
    system: str                       # trusted text, field guide already filled in
    user: str                         # template for the customer's email

    @property
    def id(self) -> str:
        return f"{self.name}@{self.version}"

    @property
    def sha(self) -> str:
        return hashlib.sha256((self.system + "\x00" + self.user).encode("utf-8")).hexdigest()[:12]


def field_guide() -> str:
    """One line per field from the Pydantic model, so the descriptions reach the model (Ollama's `format` only masks
    tokens; it never shows the model the schema's descriptions)."""
    return "\n".join(f"- {name}: {f.description}" for name, f in RoadsideRequest.model_fields.items())


def load(name: str = "roadside", version: str = "1.0.0") -> Prompt:
    path = PKG_DIR / "prompts" / name / f"{version}.yaml"
    if not path.exists():
        raise FileNotFoundError(f"{path.relative_to(PKG_DIR.parent)} does not exist")
    meta = yaml.safe_load(path.read_text(encoding="utf-8"))
    missing = [k for k in REQUIRED if not meta.get(k)]
    if missing:
        raise ValueError(f"{path.name}: missing {', '.join(missing)}")
    if (meta["name"], str(meta["version"])) != (name, version):
        raise ValueError(f"{path.name}: name and version must match the file path ({name}@{version})")
    system = string.Template(meta["system"]).substitute(field_guide=field_guide()).strip()
    return Prompt(name=name, version=version, owner=meta["owner"], model_key=meta["model_key"],
                  changelog=list(meta["changelog"]), system=system, user=meta["user"])


def render(prompt: Prompt, email: dict) -> str:
    """The user turn: the email inside <email> tags. &, < and > are escaped, so customer text cannot close the block."""
    received = dt.datetime.fromisoformat(email["received_at"]).isoformat()   # a validated timestamp for the attribute
    values = {"received_at": received, "sender": " ".join(email["from"].split()),
              "subject": " ".join(email["subject"].split()), "body": email["body"].strip()}
    template = string.Template(prompt.user)
    missing = set(template.get_identifiers()) - set(values)
    if missing:                                        # fail closed: never render with a hole in the prompt
        raise KeyError(f"{prompt.id}: no value for {sorted(missing)}")
    return template.substitute({k: html.escape(v, quote=False) for k, v in values.items()}).strip()
