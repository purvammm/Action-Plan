"""Your package's tests run without a model or a server: `booking` from this folder's parent, `checkpoint` from the
lab folder (its fake world and the recorded failing trace)."""
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
for folder in (HERE.parent, HERE.parents[1]):           # starter/ or solution/, then labs/m09-checkpoint
    if str(folder) not in sys.path:
        sys.path.insert(0, str(folder))
