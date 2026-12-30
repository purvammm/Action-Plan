"""Put the lab's folder on the import path, so that `pytest` works from any directory, not only `python -m pytest`."""
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
if str(LAB) not in sys.path:
    sys.path.insert(0, str(LAB))
