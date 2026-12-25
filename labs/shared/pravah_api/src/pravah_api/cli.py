"""``pravah-api``: serve the fake API, reset its store, or list the demo tokens.

    uv run pravah-api                         # serve on http://127.0.0.1:8088 (same as `serve`)
    uv run pravah-api serve --insecure        # M11: skip the customer-ownership check
    uv run pravah-api serve --memory --now 2027-01-12T09:00:00+05:30
    uv run pravah-api reset                   # restore the seeded world in the default store
    uv run pravah-api tokens                  # demo tokens for customers and staff
"""
from __future__ import annotations

import argparse
import json
import sys

from . import __version__
from .data import find_data_dir, load_seed
from .store import ERROR_STYLES, Store, default_db_path


def _store(args: argparse.Namespace) -> Store:
    path = ":memory:" if getattr(args, "memory", False) else (args.db or str(default_db_path()))
    return Store(path, args.data, reset=getattr(args, "reset", False), now=getattr(args, "now", None),
                 insecure=True if getattr(args, "insecure", False) else None,
                 error_style=getattr(args, "error_style", None))


def cmd_serve(args: argparse.Namespace) -> int:
    import uvicorn

    from .app import create_app

    store = _store(args)
    if args.timeout_delay is not None:
        store.set_settings(timeout_delay_s=args.timeout_delay)
    info = store.info()
    print(f"Pravah service API {__version__} (fictional, course labs)")
    print(f"  URL       http://{args.host}:{args.port}   docs: http://{args.host}:{args.port}/docs")
    print(f"  store     {info['db']}{' (re-seeded)' if store.reseeded else ''}")
    print(f"  seed      {info['seed']} ({info['seed_digest']})")
    print(f"  clock     {info['now']}")
    print(f"  errors    {info['error_style']}")
    if info["insecure"]:
        print("  WARNING   insecure mode: customers can read and change other customers' data (M11 demo only)")
    print("  tokens    run `pravah-api tokens`; admin routes need the ADMIN token")
    sys.stdout.flush()
    uvicorn.run(create_app(store), host=args.host, port=args.port, log_level=args.log_level)
    return 0


def cmd_reset(args: argparse.Namespace) -> int:
    store = _store(args)
    print(json.dumps(store.reset(), indent=2))
    return 0


def cmd_info(args: argparse.Namespace) -> int:
    print(json.dumps(_store(args).info(), indent=2))
    return 0


def cmd_tokens(args: argparse.Namespace) -> int:
    seed = load_seed(args.data)
    names = {c["customer_id"]: c["name"] for c in seed.customers}
    names.update({s["staff_id"]: f"{s['name']} ({s['role']})" for s in seed.staff})
    if args.json:
        print(json.dumps(seed.tokens, indent=2, ensure_ascii=False))
        return 0
    for t in seed.tokens:
        flag = "  REVOKED" if t.get("revoked") else ""
        print(f"{t['principal_id']:<16} {t['token']:<34} {','.join(t['scopes']):<26} {names.get(t['principal_id'], t.get('label', ''))}{flag}")
    return 0


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="pravah-api", description="Fake Pravah service API for the course labs.")
    parser.add_argument("--version", action="version", version=__version__)
    sub = parser.add_subparsers(dest="command")

    def common(p: argparse.ArgumentParser) -> None:
        p.add_argument("--db", help=f"SQLite file (default: $PRAVAH_API_DB or {default_db_path()})")
        p.add_argument("--data", help="seed folder (default: $PRAVAH_API_DATA or labs/data/pravah/api found upwards)")

    serve = sub.add_parser("serve", help="serve the HTTP API (default command)")
    common(serve)
    serve.add_argument("--host", default="127.0.0.1")
    serve.add_argument("--port", type=int, default=8088)
    serve.add_argument("--memory", action="store_true", help="use a private in-memory store")
    serve.add_argument("--reset", action="store_true", help="restore the seeded world before serving")
    serve.add_argument("--now", help="fixed clock, ISO 8601 (default: the seed's 2027-01-11T10:00:00+05:30)")
    serve.add_argument("--insecure", action="store_true", help="skip the customer-ownership check (M11 demo)")
    serve.add_argument("--error-style", choices=ERROR_STYLES, help="unhelpful: replace error details with a vague message")
    serve.add_argument("--timeout-delay", type=float, help="seconds the server waits before answering a timeout fault")
    serve.add_argument("--log-level", default="info")
    serve.set_defaults(func=cmd_serve)

    for name, func, text in (("reset", cmd_reset, "restore the seeded world"), ("info", cmd_info, "show the store")):
        p = sub.add_parser(name, help=text)
        common(p)
        p.set_defaults(func=func)
    tok = sub.add_parser("tokens", help="list the demo tokens")
    tok.add_argument("--data")
    tok.add_argument("--json", action="store_true")
    tok.set_defaults(func=cmd_tokens)

    argv = list(sys.argv[1:] if argv is None else argv)
    if not argv or argv[0].startswith("-") and argv[0] not in ("-h", "--help", "--version"):
        argv = ["serve", *argv]
    args = parser.parse_args(argv)
    try:
        find_data_dir(getattr(args, "data", None))
    except FileNotFoundError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return 2
    return args.func(args)


if __name__ == "__main__":  # pragma: no cover
    sys.exit(main())
