"""Fake Pravah Electric service API for the agent labs (fictional company, course material).

In-process::

    from pravah_api import PravahClient, Store, demo_token
    store = Store.memory()                                  # seeded from labs/data/pravah/api
    kavya = PravahClient(store, token=demo_token("CUS-0001"))
    kavya.check_warranty("PRVSP25A0000871", "battery")

Over HTTP: run ``uv run pravah-api`` (http://127.0.0.1:8088) and use :class:`HttpPravahClient`.
"""
__version__ = "1.0.0"

from .client import Admin, HttpAdmin, HttpPravahClient, PravahClient  # noqa: E402
from .data import demo_token, demo_tokens, find_data_dir, load_seed  # noqa: E402
from .errors import ApiError, ApiTimeout  # noqa: E402
from .service import APPROVAL_REQUIRED, OPERATIONS, WRITE_OPERATIONS, Service  # noqa: E402
from .store import ERROR_STYLES, FAULTS, Store, default_db_path  # noqa: E402
from .tools import tool_schemas  # noqa: E402


def create_app(*args, **kwargs):  # noqa: ANN002, ANN003
    """Build the FastAPI app (imported lazily so the in-process client works without FastAPI)."""
    from .app import create_app as _create_app

    return _create_app(*args, **kwargs)


__all__ = ["APPROVAL_REQUIRED", "ERROR_STYLES", "FAULTS", "OPERATIONS", "WRITE_OPERATIONS", "Admin", "ApiError",
           "ApiTimeout", "HttpAdmin", "HttpPravahClient", "PravahClient", "Service", "Store", "__version__",
           "create_app", "default_db_path", "demo_token", "demo_tokens", "find_data_dir", "load_seed",
           "tool_schemas"]
