"""Put the package under test on the import path: solution/ by default, starter/ with M12B_PKG=starter."""
import os
import sys
from pathlib import Path

LAB = Path(__file__).resolve().parents[1]
PKG = os.environ.get("M12B_PKG", "solution")
sys.path.insert(0, str(LAB / PKG))
