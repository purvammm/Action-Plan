import sys

import pytest

sys.dont_write_bytecode = True

from pravah_api import PravahClient, Store, demo_token  # noqa: E402


@pytest.fixture()
def store():
    s = Store.memory()
    yield s
    s.close()


@pytest.fixture()
def as_():
    """as_(store, "CUS-0001") -> an in-process client acting as that principal."""
    def make(store, principal):
        return PravahClient(store, demo_token(principal))
    return make


@pytest.fixture()
def kavya(store, as_):
    return as_(store, "CUS-0001")


@pytest.fixture()
def arjun(store, as_):
    return as_(store, "CUS-0002")


@pytest.fixture()
def farhan(store, as_):
    return as_(store, "CUS-0003")
