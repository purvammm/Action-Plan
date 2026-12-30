"""The harness's own tests run from the checkpoint folder, with no model and no server."""
from __future__ import annotations

import sys
from pathlib import Path

sys.dont_write_bytecode = True
LAB = Path(__file__).resolve().parents[1]
if str(LAB) not in sys.path:
    sys.path.insert(0, str(LAB))
