"""The answer prompt lab 13's service ships, read from the service's own settings: what the release's eval gate measures.

Runs inside lab 13's locked environment (uv run --project ../m13-ship-it --locked), from lab 13's solution/:

    python shims/m13_prompt.py         # one JSON line: id, version, date, the setting, the file, the SHA-256 of the text

Nothing is copied and no id is written here. Lab 13's `Settings` resolves PRAVAH_ANSWER_PROMPT exactly as the service
does at start-up (the environment first, then lab 13's .env, then the setting's default), and
`pravah_ship.answer.load_answer_prompt` loads that id from the file the answer path reads. The line also says where
the value came from, because a value from the environment or a .env file is not one of the frozen inputs. If lab 13
changes its prompt, the next release gates the new one.
"""
from __future__ import annotations

import hashlib
import json
import os
import sys
from pathlib import Path

SETTING = "PRAVAH_ANSWER_PROMPT"


def main() -> int:
    sys.path.insert(0, str(Path.cwd()))          # lab 13's solution/ (the runner starts us there)
    from pravah_ship import answer
    from pravah_ship.settings import Settings

    s = Settings()
    default = Settings.model_fields["answer_prompt"].default
    origin = (f"{SETTING} in the environment" if os.environ.get(SETTING) else
              "lab 13's .env" if s.answer_prompt != default else "the setting's default in lab 13's settings.py")
    p = answer.load_answer_prompt(s.answer_prompt)
    source = answer.answer_prompt_file(s.answer_prompt)
    print(json.dumps({"id": p.id, "version": p.version, "date": p.date, "setting": SETTING, "value": s.answer_prompt,
                      "from": origin, "default": default, "file": str(source.resolve()),
                      "text_sha256": hashlib.sha256(p.text.encode("utf-8")).hexdigest()}))
    return 0


if __name__ == "__main__":
    sys.exit(main())
