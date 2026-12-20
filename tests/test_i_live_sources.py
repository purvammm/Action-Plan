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


# ------------------------------------------------------------------------------------------- v2 people sources
# Read-only checks of the two free people-first connectors. Aggregate counts only are printed; nothing is stored.
def test_remote_in_tech_archive_live(capsys):
    from collections import Counter

    from reachdesk.connectors import remoteintech
    profiles, url, _digest = remoteintech.fetch(F)
    regions = Counter(p["region"] or "none" for p in profiles)
    policies = Counter(p["remote_policy"] or "none" for p in profiles)
    print(f"\nLIVE remoteintech -> {len(profiles)} company profiles from {url}\n  regions {dict(regions.most_common())}"
          f"\n  policies {dict(policies.most_common())}")
    assert len(profiles) > 300
    assert all(p["name"] and p["entry_url"].startswith("https://") for p in profiles)


def test_himalayas_public_api_live(capsys):
    from collections import Counter

    from reachdesk.connectors import himalayas
    from reachdesk.people import eligibility as el
    url = himalayas.search_url("java developer", country="IN")
    jobs, _raw = himalayas.fetch_page(F, url)
    companies = himalayas.companies_from_jobs(jobs)
    # Each listing is evidence for that listing only; this counts what the listings themselves allow.
    labels = Counter(el.assess(el.listing_signals(j.get("locationRestrictions"), j.get("timezoneRestrictions"),
                                                  source_url=url, checked_at="")).label or "none" for j in jobs)
    named = sum(1 for j in jobs if any("india" in str(x).lower() for x in j.get("locationRestrictions") or []))
    unrestricted = sum(1 for j in jobs if not j.get("locationRestrictions"))
    print(f"\nLIVE himalayas API {url} -> {len(jobs)} listings on page 1 from {len(companies)} companies; "
          f"{named} name India, {unrestricted} list no restriction; labels from listings alone {dict(labels)} "
          "(a listing never proves a company accepts India)")
    assert jobs and companies and all(c["entry_url"].startswith("https://himalayas.app/companies/") for c in companies.values())
