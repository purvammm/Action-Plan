"""The harness's own tests: offline, no model (every call replays from fixtures/), no server, no database."""
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
if str(LAB) not in sys.path:
    sys.path.insert(0, str(LAB))
