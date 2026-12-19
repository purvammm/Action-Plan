"""I. Real adapters against permitted public endpoints. Network required; skipped unless REACHDESK_LIVE=1.
Read-only GET requests to documented job-board APIs. Nothing is sent anywhere."""
import os

import pytest

from reachdesk.discovery.adapters.aggregators import JobTechAdapter
from reachdesk.discovery.adapters.ats import AshbyAdapter, GreenhouseAdapter, LeverAdapter, SmartRecruitersAdapter
from reachdesk.net.fetch import FetchError, HostPacer, SafeFetcher

pytestmark = pytest.mark.skipif(os.environ.get("REACHDESK_LIVE") != "1", reason="set REACHDESK_LIVE=1 to hit public APIs")
F = SafeFetcher(pacer=HostPacer(1.0))


@pytest.mark.parametrize("adapter,token", [(GreenhouseAdapter(), "gitlab"), (LeverAdapter(), "palantir"),
                                           (AshbyAdapter(), "ashby"), (SmartRecruitersAdapter(), "Endava"),
                                           (JobTechAdapter(), "junior utvecklare")])
def test_working_sources(adapter, token, capsys):
    res = adapter.fetch(F, token, max_bytes=30_000_000)
    print(f"\nLIVE {adapter.kind}:{token} -> {len(res.jobs)} jobs, HTTP {res.http_status}, {res.elapsed_ms} ms")
    assert res.http_status == 200 and len(res.jobs) > 0 and all(j.title for j in res.jobs[:20])


@pytest.mark.parametrize("adapter,token", [(GreenhouseAdapter(), "zz-no-such-board-reachdesk"),
                                           (LeverAdapter(), "zz-no-such-board-reachdesk")])
def test_failing_sources_are_reported(adapter, token):
    with pytest.raises(FetchError) as e:
        adapter.fetch(F, token, max_bytes=1_000_000)
    assert e.value.status == 404
