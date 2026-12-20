"""Command line: setup, serve, discover, sender, demo, backup. Run `python -m reachdesk --help`."""
from __future__ import annotations

import argparse
import json
import os
import sys
import time
from pathlib import Path

from . import __version__, config


def _ctx(role: str, args, create_keys: bool = False):
    from .app_context import make_context

    home = Path(args.home).expanduser().resolve() if getattr(args, "home", None) else None
    return make_context(role, home, create_keys=create_keys)


def cmd_setup(args) -> int:
    ctx = _ctx("cli", args, create_keys=True)
    from . import services

    out = services.bootstrap(ctx.db, seed_registry=not args.no_registry)
    from .security.keys import secure_store_available

    print(json.dumps({"home": str(ctx.paths.home), "database": str(ctx.paths.db), "bootstrap": out,
                      "signing_keys": "ready", "os_credential_store": secure_store_available()}, indent=1))
    if ctx.db.last_migration_backup:
        print(f"\nDatabase upgraded; the previous version was saved to {ctx.db.last_migration_backup}")
    print("\nNext: python -m reachdesk serve   (opens the local app; simulation mode, Gmail disconnected)")
    return 0


def cmd_serve(args) -> int:
    ctx = _ctx("server", args)
    from . import services
    from .server.app import run_server

    services.upgrade_v2(ctx.db)
    if ctx.db.last_migration_backup:
        print(f"Database upgraded; the previous version was saved to {ctx.db.last_migration_backup}")

    return run_server(ctx, port=args.port, open_browser=not args.no_browser, start_sender=not args.no_sender)


def cmd_discover(args) -> int:
    ctx = _ctx("discovery", args)
    from .discovery.runner import DiscoveryRunner

    if not (ctx.db.get_setting("job_search") or {}).get("enabled"):
        print("Note: job search (vacancy feeds) is optional and off in Settings. Running it because you asked on "
              "the command line. Find people does not need it: python -m reachdesk find", file=sys.stderr)

    from .demo import demo_fetcher, is_demo_home

    if is_demo_home(ctx.paths.home):
        runner = DiscoveryRunner(ctx.db, ctx.keys, demo_fetcher(), allow_reserved=True)
    else:
        runner = DiscoveryRunner(ctx.db, ctx.keys, allow_reserved=bool(os.environ.get("REACHDESK_ALLOW_RESERVED")))
    if args.resume:
        rid = args.resume
    elif args.run_id:
        rid = args.run_id
    else:
        params = {"kinds": args.kinds.split(",") if args.kinds else None,
                  "markets": args.markets.split(",") if args.markets else None,
                  "force": args.force, "max_sources": args.max_sources}
        rid = runner.create_run("refresh", {k: v for k, v in params.items() if v})
    totals = runner.run(rid)
    if args.tasks:
        runner.process_fetch_tasks(limit=200)
    print(json.dumps({"run_id": rid, **totals}, indent=1))
    print(ctx.db.scalar("SELECT report FROM runs WHERE id=?", (rid,)))
    return 0


def cmd_tasks(args) -> int:
    ctx = _ctx("discovery", args)
    from .discovery.runner import DiscoveryRunner

    runner = DiscoveryRunner(ctx.db, ctx.keys)
    res = runner.process_fetch_tasks(limit=args.limit)
    print(json.dumps(res, indent=1, default=str)[:20000])
    return 0


def cmd_discover_url(args) -> int:
    ctx = _ctx("discovery", args)
    from .discovery.runner import DiscoveryRunner

    runner = DiscoveryRunner(ctx.db, ctx.keys)
    res = runner.process_page(args.url, requested_by="cli", follow_links=args.follow)
    print(json.dumps(res, indent=1, default=str))
    return 0


def cmd_reassess(args) -> int:
    ctx = _ctx("discovery", args)
    from .discovery import store
    from .discovery.runner import DiscoveryRunner

    with ctx.db.tx() as c:
        jobs = store.reclassify_all(c)
    print(json.dumps({"jobs": jobs, "contacts": DiscoveryRunner(ctx.db, ctx.keys).reassess_stored()}, indent=1))
    return 0


def cmd_verify_registry(args) -> int:
    """Probe every board token once (cheap list calls) and record success or the exact error."""
    ctx = _ctx("discovery", args)
    from .discovery.runner import DiscoveryRunner

    runner = DiscoveryRunner(ctx.db, ctx.keys)
    kinds = ["greenhouse", "lever", "ashby", "smartrecruiters"]
    rid = runner.create_run("verify", {"kinds": kinds, "force": True})
    totals = runner.run(rid)
    print(json.dumps(totals, indent=1))
    return 0


def _csv(v: str | None) -> list[str]:
    return [x.strip() for x in (v or "").split(",") if x.strip()]


def cmd_find(args) -> int:
    """Find people (default discovery). Runs in the discovery role; never drafts, freezes or sends."""
    ctx = _ctx("discovery", args)
    from . import services
    from .people.search import PeopleSearch

    from .demo import demo_fetcher, is_demo_home

    services.upgrade_v2(ctx.db)
    if is_demo_home(ctx.paths.home):
        # The demo folder only ever talks to the fictional .example web.
        ps = PeopleSearch(ctx.db, ctx.keys, demo_fetcher(), allow_reserved=True)
    else:
        ps = PeopleSearch(ctx.db, ctx.keys, allow_reserved=bool(os.environ.get("REACHDESK_ALLOW_RESERVED")))
    if args.resume:
        rid = args.resume
        # Resuming is the one explicit way to clear a pause; starting a process never does it by itself.
        ctx.db.execute("UPDATE runs SET pause_requested=0 WHERE id=? AND kind='people'", (rid,))
    elif args.run_id:
        rid = args.run_id
    else:
        domains = _csv(args.domains)
        if args.domains_file:
            domains += [l.strip() for l in Path(args.domains_file).read_text(encoding="utf-8").splitlines() if l.strip()]
        params = {"fields": _csv(args.fields), "roles": _csv(args.roles), "countries": _csv(args.countries),
                  "views": _csv(args.views), "contact_types": _csv(args.types), "sources": _csv(args.sources),
                  "include_jobs": args.include_jobs, "domains": domains, "force": args.force,
                  "max_companies": args.max_companies or 0, "directory_urls": _csv(args.directories)}
        if args.list_id:
            params["list_id"] = args.list_id
        _sid, rid = ps.create({k: v for k, v in params.items() if v not in (None, [], "")})
    totals = ps.run(rid)
    services.refresh_relevance(ctx.db, ps.params(rid).get("roles"), ps.params(rid).get("contact_types"),
                               ps.params(rid).get("views"), ps.params(rid).get("countries"))
    print(json.dumps({"run_id": rid, **{k: v for k, v in totals.items() if k != "tasks"}}, indent=1, default=str))
    print(ctx.db.scalar("SELECT report FROM runs WHERE id=?", (rid,)))
    return 0


def cmd_connectors(args) -> int:
    ctx = _ctx("cli", args)
    from .connectors import status_all

    for c in status_all(ctx.db):
        print(f"{c['label']:62s} {c['kind']:8s} {c['status']:16s} {c['detail']}")
    return 0


def cmd_drafts(args) -> int:
    ctx = _ctx("server", args)
    from . import services

    n = services.prepare_review_drafts(ctx.db, max_new=args.max, mode="job" if args.jobs else "people")
    q = services.review_queue(ctx.db)
    print(json.dumps({"drafts_created": n, "in_review": q["total_in_review"], "queue_track_counts": q["track_counts"],
                      "gaps": q["gaps"]}, indent=1))
    return 0


def cmd_sender(args) -> int:
    ctx = _ctx("sender", args)
    from .sender.worker import SenderWorker, invalidate_pending_live

    if args.action == "status":
        lease = ctx.db.one("SELECT * FROM worker_lease WHERE id=1")
        acct = ctx.db.get_control("gmail_account")
        print(json.dumps({"lease": lease, "gmail_account": (acct or {}).get("value"),
                          "pause": ctx.db.is_paused()}, indent=1, default=str))
        return 0
    if args.action == "connect":
        from .sender import gmail_auth

        client = Path(args.client_file or (ctx.paths.secrets / "google_oauth_client.json"))
        if not client.exists():
            print(f"OAuth client file not found: {client}\nSee docs/GMAIL_SETUP.md (Desktop app client).", file=sys.stderr)
            return 2
        creds, account = gmail_auth.run_oauth(client)
        previous = ctx.db.get_control("gmail_account")
        if previous and previous["value"] and previous["value"] != account["email"]:
            n = invalidate_pending_live(ctx.db, f"switched from {previous['value']} to {account['email']}")
            print(f"Sender account changed: {n} pending live item(s) invalidated.")
        gmail_auth.save_credentials(creds, account)
        ctx.db.set_control("gmail_account", account["email"], "connected via OAuth (gmail.send + identity)", "sender")
        ctx.db.set_control("gmail_scopes", json.dumps(account["scopes"]), None, "sender")
        print(f"Connected {account['email']} with scopes {account['scopes']}. Live mode is still OFF.")
        return 0
    if args.action in ("disconnect", "revoke"):
        from .sender import gmail_auth

        msg = "credentials deleted"
        if args.action == "revoke":
            try:
                msg = gmail_auth.revoke()
            except Exception as exc:  # still delete locally
                gmail_auth.delete_credentials()
                msg = f"revoke call failed ({exc.__class__.__name__}); local credentials deleted"
        else:
            gmail_auth.delete_credentials()
        prev = ctx.db.get_control("gmail_account")
        ctx.db.set_control("gmail_account", "", f"disconnected ({args.action})", "sender")
        ctx.db.set_control("live_mode", "0", "Gmail disconnected", "sender")
        n = invalidate_pending_live(ctx.db, f"Gmail {args.action}")
        print(f"{msg}. Pending live items invalidated: {n}. Previous account: {(prev or {}).get('value') or 'none'}.")
        return 0
    if args.action == "run":
        live, account = None, None
        if args.live:
            from .sender import gmail_auth
            from .sender.transports import GmailTransport

            if args.session_only:
                client = Path(args.client_file or (ctx.paths.secrets / "google_oauth_client.json"))
                creds, acct = gmail_auth.run_oauth(client)
                previous = ctx.db.get_control("gmail_account")
                if previous and previous["value"] and previous["value"] != acct["email"]:
                    invalidate_pending_live(ctx.db, f"session account {acct['email']} replaced {previous['value']}")
                ctx.db.set_control("gmail_account", acct["email"], "session-only connection (tokens in memory)", "sender")
            else:
                creds, acct = gmail_auth.load_credentials()
            if not creds:
                print("No Gmail credentials. Run: python -m reachdesk sender connect", file=sys.stderr)
                return 2
            account = (acct or {}).get("email")
            bound = ctx.db.get_control("gmail_account")
            if not bound or bound["value"] != account:
                print("Stored credentials do not match the connected account on record; reconnect.", file=sys.stderr)
                return 2
            live = GmailTransport(creds)
        worker = SenderWorker(ctx.db, ctx.keys, live_transport=live, live_account=account)
        if not worker.acquire_lease():
            print("Another sender worker holds the lease; not starting a second one.", file=sys.stderr)
            return 3
        rec = worker.recover()
        if rec:
            print(f"{rec} item(s) from a previous run are marked 'Unknown — check Sent'. Nothing will be resent.")
        print(f"Sender running ({'LIVE Gmail' if live else 'simulation only'}). Ctrl+C to stop.")
        try:
            while True:
                for r in worker.tick():
                    if r.get("status") not in ("waiting", "skip", "not_leader"):
                        print(json.dumps(r, default=str))
                if args.once:
                    break
                time.sleep(args.interval)
        except KeyboardInterrupt:
            pass
        finally:
            worker.release()
        return 0
    return 1


def cmd_demo(args) -> int:
    from .demo import run_demo

    home = Path(args.home).expanduser().resolve() if args.home else (config.default_home().parent / ".reachdesk-demo")
    out = run_demo(home, reset=args.reset)
    print(json.dumps(out, indent=1, default=str))
    return 0


def cmd_open(args) -> int:
    """Open a fresh one-time sign-in link for the running app in your browser."""
    import socket
    import webbrowser
    from urllib.parse import urlsplit

    paths = config.get_paths(Path(args.home).expanduser().resolve() if args.home else None)
    link_file = paths.runtime / "login-url.txt"
    if not link_file.exists():
        print("No sign-in link yet. Start ReachDesk first (Windows: reachdesk.bat, macOS/Linux: ./reachdesk.sh).")
        return 1
    url = link_file.read_text(encoding="utf-8").strip()
    port = urlsplit(url).port or 8765
    try:
        socket.create_connection(("127.0.0.1", port), timeout=2).close()
    except OSError:
        print(f"ReachDesk is not running on port {port}. Start it first (Windows: reachdesk.bat).")
        return 1
    print("Opening ReachDesk in your browser with a fresh one-time sign-in link.")
    webbrowser.open(url)
    return 0


def cmd_backup(args) -> int:
    ctx = _ctx("cli", args)
    from . import portability

    path = Path(args.out) if args.out else ctx.paths.backups / f"reachdesk-backup-{time.strftime('%Y%m%d-%H%M%S')}.json"
    print(json.dumps(portability.export_backup(ctx.db, path), indent=1))
    return 0


def cmd_restore(args) -> int:
    ctx = _ctx("cli", args)
    from . import portability

    if not args.apply:
        print(json.dumps(portability.preview_restore(ctx.db, Path(args.file)), indent=1, default=str))
        print("\nPreview only. Re-run with --apply to merge (a snapshot is taken first).")
        return 0
    print(json.dumps(portability.restore(ctx.db, Path(args.file), ctx.paths.backups), indent=1, default=str))
    return 0


def cmd_report(args) -> int:
    ctx = _ctx("cli", args)
    from . import services

    r = services.results(ctx.db)
    print(json.dumps({k: v for k, v in r.items() if not isinstance(v, list)}, indent=1, default=str))
    return 0


def cmd_pause(args) -> int:
    ctx = _ctx("cli", args)
    if args.off:
        ctx.db.set_control("pause_all", "0", "resumed from CLI", "cli")
        print("Sending resumed (items still need valid windows and checks).")
    else:
        ctx.db.set_control("pause_all", "1", args.reason or "paused from CLI", "cli")
        print("All sending paused. Messages already handed to Gmail cannot be recalled.")
    return 0


def main(argv: list[str] | None = None) -> int:
    # Never crash on a character the console or a redirected file cannot encode (Windows code pages).
    for stream in (sys.stdout, sys.stderr):
        try:
            stream.reconfigure(errors="backslashreplace")
        except (AttributeError, ValueError):
            pass
    p = argparse.ArgumentParser(prog="reachdesk", description=f"ReachDesk {__version__}: private job outreach desk")
    p.add_argument("--home", help="data directory (default ~/.reachdesk or $REACHDESK_HOME)")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("setup", help="create the data directory, database, signing keys and starter registry")
    s.add_argument("--no-registry", action="store_true")
    s.set_defaults(fn=cmd_setup)
    s = sub.add_parser("serve", help="start the local app on 127.0.0.1")
    s.add_argument("--port", type=int, default=8765)
    s.add_argument("--no-browser", action="store_true")
    s.add_argument("--no-sender", action="store_true", help="do not start the simulation sender worker")
    s.set_defaults(fn=cmd_serve)
    s = sub.add_parser("find", help="find people (default discovery: companies, then people; vacancies optional)")
    s.add_argument("--fields", help="comma list: software,qa,support,data,training (default all)")
    s.add_argument("--roles", help="comma list of target role ids, e.g. java_developer,qa_engineer")
    s.add_argument("--countries", help="comma list of country codes (default all)")
    s.add_argument("--views", help="comma list: india,overseas,remote (default all three)")
    s.add_argument("--types", help="comma list of contact types (default all), e.g. recruiter,engineering_manager")
    s.add_argument("--sources", help="comma list: remoteintech,himalayas,directory_pages,websites,registry,"
                                     "hunter,apollo_search,apollo_enrich,snov,search_api,job_feeds")
    s.add_argument("--domains", help="comma list of company domains")
    s.add_argument("--domains-file", help="file with one domain per line")
    s.add_argument("--directories", help="comma list of directory page URLs")
    s.add_argument("--list-id", help="a saved company list id")
    s.add_argument("--include-jobs", action="store_true", help="also run the optional vacancy feeds")
    s.add_argument("--force", action="store_true", help="re-check companies checked recently")
    s.add_argument("--max-companies", type=int, help="stop after this many companies (0 = no limit)")
    s.add_argument("--resume", help="resume a paused people search run id")
    s.add_argument("--run-id", help="run a queued people search run id")
    s.set_defaults(fn=cmd_find)
    s = sub.add_parser("connectors", help="show every source connector and its status")
    s.set_defaults(fn=cmd_connectors)
    s = sub.add_parser("discover", help="optional job search: vacancy feeds, contacts named in them, coverage")
    s.add_argument("--kinds", help="comma list: greenhouse,lever,ashby,smartrecruiters,jobtech,remotive,arbeitnow")
    s.add_argument("--markets", help="comma list of market codes")
    s.add_argument("--force", action="store_true", help="ignore per-source pacing")
    s.add_argument("--max-sources", type=int)
    s.add_argument("--resume", help="resume a paused run id")
    s.add_argument("--run-id", help="run a queued run id")
    s.add_argument("--tasks", action="store_true", help="also process queued page tasks")
    s.set_defaults(fn=cmd_discover)
    s = sub.add_parser("discover-url", help="fetch one permitted page and record jobs/addresses on it")
    s.add_argument("url")
    s.add_argument("--follow", type=int, default=0, help="follow up to N relevant same-site links")
    s.set_defaults(fn=cmd_discover_url)
    s = sub.add_parser("tasks", help="process queued page tasks (pasted links, employer crawls)")
    s.add_argument("--limit", type=int, default=20)
    s.set_defaults(fn=cmd_tasks)
    s = sub.add_parser("reassess", help="apply the current contact rules to stored addresses (can only withhold)")
    s.set_defaults(fn=cmd_reassess)
    s = sub.add_parser("verify-registry", help="probe all job-board tokens and record results")
    s.set_defaults(fn=cmd_verify_registry)
    s = sub.add_parser("drafts", help="prepare drafts for review (best person per employer; no vacancy needed)")
    s.add_argument("--max", type=int, default=60)
    s.add_argument("--jobs", action="store_true", help="vacancy-specific drafts from the optional job search")
    s.set_defaults(fn=cmd_drafts)
    s = sub.add_parser("sender", help="the dedicated sender (simulation by default)")
    s.add_argument("action", choices=["run", "status", "connect", "disconnect", "revoke"])
    s.add_argument("--live", action="store_true", help="use Gmail for approved LIVE items only")
    s.add_argument("--session-only", action="store_true", help="keep Gmail tokens in memory only (no keyring)")
    s.add_argument("--client-file", help="path to your Desktop OAuth client JSON")
    s.add_argument("--once", action="store_true")
    s.add_argument("--interval", type=float, default=20.0)
    s.set_defaults(fn=cmd_sender)
    s = sub.add_parser("demo", help="isolated demo with fictional data and the fake transport")
    s.add_argument("--reset", action="store_true", help="delete and rebuild the demo folder")
    s.set_defaults(fn=cmd_demo)
    s = sub.add_parser("open", help="open the running app in your browser with a fresh sign-in link")
    s.set_defaults(fn=cmd_open)
    s = sub.add_parser("backup", help="write a versioned JSON backup (no approvals, no credentials)")
    s.add_argument("--out")
    s.set_defaults(fn=cmd_backup)
    s = sub.add_parser("restore", help="preview or merge a backup")
    s.add_argument("file")
    s.add_argument("--apply", action="store_true")
    s.set_defaults(fn=cmd_restore)
    s = sub.add_parser("report", help="print result counts")
    s.set_defaults(fn=cmd_report)
    s = sub.add_parser("pause", help="pause (or --off to resume) all sending")
    s.add_argument("--off", action="store_true")
    s.add_argument("--reason")
    s.set_defaults(fn=cmd_pause)
    from .cloud.cli import register as register_cloud

    register_cloud(sub)
    args = p.parse_args(argv)
    return args.fn(args)
