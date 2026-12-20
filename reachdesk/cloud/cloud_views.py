"""Cloud-only routes: owner sign-in, Gmail web connection (handed to the sender), backups, laptop import, and the
cloud versions of a few desktop routes (no child processes; work is queued for the server's own services)."""
from __future__ import annotations

import base64
import os
import re

from .. import portability
from ..util import clock
from ..util.text import jdumps, jloads, random_id
from . import auth as owner_auth
from . import schedules


def _json_post(w, environ, sr, sess=None):
    """Shared checks for /api/auth POSTs: exact origin, same-origin fetch, JSON; CSRF when a session exists."""
    problem = w.same_origin_post(environ)
    if problem:
        return None, w.json(sr, 403, {"error": problem})
    if sess is not None:
        import secrets

        if not secrets.compare_digest(environ.get("HTTP_X_REACHDESK_CSRF", ""), sess["csrf"]):
            return None, w.json(sr, 403, {"error": "missing or wrong CSRF token"})
    body = w.read_json(environ)
    if not isinstance(body, dict):
        return None, w.json(sr, 400, {"error": "JSON object expected"})
    return body, None


def auth_routes(w, environ, sr, method, path, sess, token, cookies):
    a = w.app.auth
    client = w.client(environ)
    try:
        if method == "GET" and path == "/api/auth/status":
            return w.json(sr, 200, {"owner": a.owner_exists(), "signed_in": bool(sess), "recent": a.is_recent(sess),
                                    "method": (sess or {}).get("auth_method"), "csrf": (sess or {}).get("csrf"),
                                    "trusted": bool((sess or {}).get("trusted")), "rp_id": w.cfg.rp_id})
        if method == "GET" and path == "/api/auth/devices":
            if not sess:
                return w.json(sr, 401, {"error": "not signed in", "signin": True})
            return w.json(sr, 200, a.describe(sess["id_hash"]))
        if method != "POST":
            return w.json(sr, 404, {"error": "not found"})
        needs_session = path in ("/api/auth/reauth/begin", "/api/auth/reauth/finish", "/api/auth/logout",
                                 "/api/auth/logout_all", "/api/auth/passkeys/add/begin", "/api/auth/passkeys/add/finish",
                                 "/api/auth/passkeys/revoke", "/api/auth/recovery_codes")
        if needs_session and not sess:
            return w.json(sr, 401, {"error": "not signed in", "signin": True})
        body, bad = _json_post(w, environ, sr, sess if needs_session else None)
        if bad:
            return bad
        chal = cookies.get(w.cookie_challenge)
        label = str(body.get("label") or "")[:60]
        trusted = body.get("trusted") is True
        if path == "/api/auth/login/begin":
            opts, cookie = a.begin_login(client=client)
            return w.json(sr, 200, {"options": jloads(opts)}, [w._cookie(w.cookie_challenge, cookie, 300)])
        if path == "/api/auth/login/finish":
            out = a.finish_login(cookie=chal, credential=body.get("credential") or {}, client=client, trusted=trusted,
                                 label=label)
            return w.json(sr, 200, {"ok": True}, [w.session_cookie(out["token"], out["session"]),
                                                  w.clear_cookie(w.cookie_challenge)])
        if path == "/api/auth/enroll/begin":
            opts, cookie = a.begin_registration(client=client, enrollment_code=str(body.get("code") or ""))
            return w.json(sr, 200, {"options": jloads(opts)}, [w._cookie(w.cookie_challenge, cookie, 300)])
        if path in ("/api/auth/enroll/finish", "/api/auth/passkeys/add/finish"):
            out = a.finish_registration(cookie=chal, credential=body.get("credential") or {}, client=client,
                                        label=label or "passkey", trusted=trusted)
            headers = [w.clear_cookie(w.cookie_challenge)]
            if path == "/api/auth/enroll/finish":
                headers.append(w.session_cookie(out["token"], out["session"]))
            else:
                a.logout(out["token"])   # adding a passkey while signed in keeps the current session
            return w.json(sr, 200, {"ok": True, "recovery_codes": out.get("recovery_codes")}, headers)
        if path == "/api/auth/passkeys/add/begin":
            opts, cookie = a.begin_registration(client=client, session=sess)
            return w.json(sr, 200, {"options": jloads(opts)}, [w._cookie(w.cookie_challenge, cookie, 300)])
        if path == "/api/auth/recovery":
            out = a.recovery_login(code=str(body.get("code") or ""), client=client)
            return w.json(sr, 200, {"ok": True, "codes_left": out["codes_left"],
                                    "note": "Signed in with a recovery code for one hour. Add a new passkey now."},
                          [w.session_cookie(out["token"], out["session"])])
        if path == "/api/auth/reauth/begin":
            opts, cookie = a.begin_login(client=client, purpose="reauth", session=sess)
            return w.json(sr, 200, {"options": jloads(opts)}, [w._cookie(w.cookie_challenge, cookie, 300)])
        if path == "/api/auth/reauth/finish":
            a.finish_login(cookie=chal, credential=body.get("credential") or {}, client=client, purpose="reauth", session=sess)
            return w.json(sr, 200, {"ok": True}, [w.clear_cookie(w.cookie_challenge)])
        if path == "/api/auth/logout":
            a.logout(token)
            return w.json(sr, 200, {"ok": True}, [w.clear_cookie(w.cookie_session)])
        if path == "/api/auth/logout_all":
            n = a.logout_everywhere()
            return w.json(sr, 200, {"ok": True, "sessions_ended": n}, [w.clear_cookie(w.cookie_session)])
        if path == "/api/auth/passkeys/revoke":
            a.revoke_passkey(sess, str(body.get("id") or ""))
            return w.json(sr, 200, {"ok": True})
        if path == "/api/auth/recovery_codes":
            return w.json(sr, 200, {"recovery_codes": a.regenerate_recovery_codes(sess)})
    except owner_auth.AuthError as e:
        msg = str(e)
        return w.json(sr, e.status, {"error": "Confirm it's you to continue" if msg == "reauth_required" else msg,
                                     **({"reauth": True} if msg == "reauth_required" else {})})
    return w.json(sr, 404, {"error": "not found"})


def register(app) -> None:
    db, cfg = app.db, app.cfg
    R = app.route

    def err(status, msg):
        from ..server.app import ApiError
        return ApiError(status, msg)

    # ----------------------------------------------------------------------------- session (cloud)
    @R("GET", r"/api/session")
    def session(sess, m, q, b):
        from .. import __version__

        return {"csrf": sess["csrf"], "version": __version__, "user": db.get_setting("user_name"),
                "user_timezone": db.get_setting("user_timezone"), "secure_store": True, "mode": "cloud",
                "auth_method": sess.get("auth_method"), "trusted": bool(sess.get("trusted")),
                "gmail_enabled_on_server": cfg.gmail_enabled, "origin": cfg.public_origin}

    # ----------------------------------------------------------------------------- Find people without child processes
    @R("POST", r"/api/find/run", {"fields": "list[str]", "roles": "list[str]", "countries": "list[str]", "views": "list[str]",
                                  "contact_types": "list[str]", "sources": "list[str]", "include_jobs": "bool",
                                  "domains": "list[str]", "list_id": "str", "employer_ids": "list[str]",
                                  "directory_urls": "list[str]", "force": "bool", "caps": "dict", "max_companies": "int",
                                  "name": "str"})
    def find_run(sess, m, q, b):
        if b.get("include_jobs"):
            raise err(400, "Saved searches find people; job search stays separate (Job search page).")
        try:
            out = schedules.create(db, {k: v for k, v in b.items() if k != "name"}, name=b.get("name"), repeat=False,
                                   run_now=True)
        except schedules.ScheduleError as exc:
            raise err(400, str(exc))
        return {"run_id": out["run_id"], "schedule_id": out["schedule"]["id"], "queued": True,
                "note": "Queued on the server. You can close this page; nothing is drafted or sent by a search."}

    @R("POST", r"/api/find/resume", {"run_id": ("str", True)})
    def find_resume(sess, m, q, b):
        n = db.execute("UPDATE runs SET pause_requested=0, status=CASE WHEN status='paused' THEN 'queued' ELSE status END "
                       "WHERE id=? AND kind='people'", (b["run_id"],))
        if not n:
            raise err(404, "unknown people search")
        return {"resumed": True, "queued": True}

    @R("POST", r"/api/discover/run", {"kinds": "list[str]", "markets": "list[str]", "force": "bool", "max_sources": "int"})
    def discover_run(sess, m, q, b):
        if not (db.get_setting("job_search") or {}).get("enabled"):
            raise err(400, "Job search is optional and off. Turn it on in Job search to use vacancy feeds; Find people "
                           "works without it.")
        params = {k: v for k, v in {"kinds": b.get("kinds"), "markets": b.get("markets"), "force": b.get("force"),
                                     "max_sources": b.get("max_sources")}.items() if v}
        rid = random_id("run")
        db.execute("INSERT INTO runs(id, kind, started_at, status, params, queued_at) VALUES(?,?,?,?,?,?)",
                   (rid, "refresh", clock.now_iso(), "queued", jdumps(params), clock.now_iso()))
        return {"run_id": rid, "queued": True}

    @R("POST", r"/api/discover/resume", {"run_id": ("str", True)})
    def discover_resume(sess, m, q, b):
        db.execute("UPDATE runs SET pause_requested=0, status='queued' WHERE id=? AND status='paused'", (b["run_id"],))
        return {"queued": True}

    # ----------------------------------------------------------------------------- sending controls
    @R("POST", r"/api/sender/(?P<action>start|stop|start_live)", {})
    def sender_ctl(sess, m, q, b):
        a = m["action"]
        if a == "stop":
            db.set_control("pause_all", "1", "sender stopped from the app", "user")
            return {"stopped": True, "note": "All sending is paused. The sender service keeps running and dispatches nothing."}
        if a == "start_live" and (db.get_control("live_mode") or {}).get("value") != "1":
            raise err(400, "turn on live mode first")
        return {"started": False, "note": "The sender runs as a server service all the time. It uses Gmail only for "
                                          "approved LIVE items once live mode is on and Gmail is connected."}

    @R("POST", r"/api/controls/live_mode", {"on": ("bool", True)})
    def live_mode(sess, m, q, b):
        if b["on"]:
            problems = []
            if not cfg.gmail_enabled:
                problems.append("Gmail sending is switched off on this server (REACHDESK_GMAIL_ENABLED=0)")
            if jloads(db.scalar("SELECT value FROM meta WHERE key='restore_lockdown'"), None):
                problems.append("finish the post-restore review first (Settings → Backups)")
            if not (db.get_control("gmail_account") or {}).get("value"):
                problems.append("connect Gmail first (Settings → Gmail)")
            if not db.get_setting("caps_confirmed"):
                problems.append("confirm your daily and hourly ceilings")
            if not db.get_setting("profile_confirmed_at"):
                problems.append("confirm your profile facts")
            if not db.one("SELECT 1 AS x FROM policy_checks WHERE region='GMAIL' AND user_confirmed_at IS NOT NULL"):
                problems.append("read and confirm the Gmail policy notes (Settings → Rules)")
            if problems:
                raise err(400, "Live mode needs: " + "; ".join(problems))
        db.set_control("live_mode", "1" if b["on"] else "0", "set by you", "user")
        return {"live_mode": b["on"], "note": "Existing simulation approvals stay simulations. Live sending needs a new live batch."}

    # ----------------------------------------------------------------------------- Gmail (the sender owns the token)
    @R("GET", r"/api/gmail/status")
    def gmail_status(sess, m, q, b):
        acct = db.get_control("gmail_account") or {}
        pending = jloads((db.get_control("gmail_pending") or {}).get("value"), None)
        hl = db.get_control("gmail_health") or {}
        return {"account": acct.get("value") or None, "detail": acct.get("reason"), "connected_at": acct.get("updated_at"),
                "scopes": jloads((db.get_control("gmail_scopes") or {}).get("value"), []),
                "health": hl.get("value"), "health_detail": hl.get("reason"), "checked_at": hl.get("updated_at"),
                "last_authorized_at": (db.get_control("gmail_last_auth") or {}).get("value"),
                "pending": pending, "enabled_on_server": cfg.gmail_enabled, "expected_account": cfg.owner_gmail,
                "redirect_uri": cfg.oauth_redirect_uri, "secure_store": True,
                "live_mode": (db.get_control("live_mode") or {}).get("value") == "1",
                "requests": db.all("SELECT kind, created_at, processed_at, result FROM sender_requests ORDER BY created_at "
                                   "DESC LIMIT 5"),
                "explain": ["ReachDesk asks only for gmail.send plus your basic identity (openid, email).",
                            "The sender service exchanges the code and keeps the token; this web service never sees it.",
                            "Google's send permission does not limit recipients; ReachDesk's sender enforces the approved "
                            "address. Disconnect or revoke at any time."]}

    @R("POST", r"/api/gmail/connect", {})
    def gmail_connect(sess, m, q, b):
        from .gmail_web import create_connect_request

        if not cfg.gmail_enabled:
            raise err(400, "Gmail is switched off on this server. Set REACHDESK_GMAIL_ENABLED=1 in /etc/reachdesk/"
                           "reachdesk.env after reading docs/GMAIL_SETUP.md, then restart.")
        url = create_connect_request(db, sess["id_hash"])
        return {"url": url, "note": "Google's page opens next. Live mode stays off after connecting."}

    @R("POST", r"/api/gmail/confirm", {"confirm": ("bool", True)})
    def gmail_confirm(sess, m, q, b):
        from .gmail_web import confirm_pending

        return confirm_pending(db, b["confirm"])

    @R("POST", r"/api/gmail/(?P<action>disconnect|revoke|check)", {})
    def gmail_request(sess, m, q, b):
        from ..sender.worker import invalidate_pending_live

        a = m["action"]
        if a in ("disconnect", "revoke"):
            prev = (db.get_control("gmail_account") or {}).get("value")
            # Fail safe now; the sender deletes (and for revoke, revokes) the token on its next tick.
            db.set_control("gmail_account", "", f"disconnected ({a}) by you", "user")
            db.set_control("live_mode", "0", "Gmail disconnected", "user")
            db.execute("DELETE FROM controls WHERE key='gmail_pending'")
            n = invalidate_pending_live(db, f"Gmail {a}")
        else:
            prev, n = None, 0
        rid = random_id("sreq")
        db.execute("INSERT INTO sender_requests(id, kind, created_at) VALUES(?,?,?)", (rid, a, clock.now_iso()))
        return {"requested": a, "pending_live_items_invalidated": n, "previous_account": prev,
                "note": "The sender handles this within a minute." if a != "check" else "Checking the connection…"}

    # ----------------------------------------------------------------------------- restore lockdown
    @R("POST", r"/api/restore_lockdown/lift", {"checked_sent_folder": ("bool", True), "recorded_newer_outcomes": ("bool", True)})
    def lift_lockdown(sess, m, q, b):
        if not (b["checked_sent_folder"] and b["recorded_newer_outcomes"]):
            raise err(400, "Confirm both checks first.")
        lock = jloads(db.scalar("SELECT value FROM meta WHERE key='restore_lockdown'"), None)
        if not lock:
            return {"ok": True, "note": "Nothing to lift."}
        db.execute("DELETE FROM meta WHERE key='restore_lockdown'")
        db.audit("user", "restore.lockdown_lifted", None, None, lock)
        return {"ok": True, "note": "Live approvals are possible again. Sending is still paused until you resume it."}

    # ----------------------------------------------------------------------------- backups and exports
    @R("GET", r"/api/backups")
    def backups(sess, m, q, b):
        from . import backup

        return backup.status(db, cfg)

    @R("POST", r"/api/backups/now", {})
    def backup_now(sess, m, q, b):
        db.set_control("backup_requested", clock.now_iso(), "requested from the app", "user")
        return {"requested": True, "note": "The backup service writes an encrypted archive within ten minutes."}

    @R("POST", r"/api/backups/recovery_key", {"replace": "bool"})
    def backup_key(sess, m, q, b):
        from . import backup

        return backup.create_recipient_key(cfg, replace=bool(b.get("replace")), db=db)

    @R("GET", r"/api/backups/download/(?P<name>reachdesk-dr-[0-9TZ\-]+\.rdbk)")
    def backup_download(sess, m, q, b):
        from . import backup

        data = backup.read_archive(cfg, m["name"])
        db.audit("user", "backup.downloaded", None, None, {"file": m["name"]})
        return ("__download__", m["name"], "application/octet-stream", data)

    @R("POST", r"/api/backup", {"redacted": "bool"})
    def export_json(sess, m, q, b):
        stamp = clock.now().strftime("%Y%m%d-%H%M%S")
        exports = app.ctx.paths.exports
        if b.get("redacted"):
            out = portability.redacted_export(db, exports / f"reachdesk-redacted-{stamp}.json")
        else:
            out = portability.export_backup(db, exports / f"reachdesk-export-{stamp}.json")
        name = os.path.basename(out["path"])
        return {**out, "path": name, "download": f"/api/exports/download/{name}",
                "note": "A readable export (no approvals, keys or tokens). Keep it private."}

    @R("GET", r"/api/exports/download/(?P<name>reachdesk-(?:export|redacted)-[0-9\-]+\.json)")
    def export_download(sess, m, q, b):
        f = app.ctx.paths.exports / m["name"]
        if not f.exists():
            raise err(404, "not found")
        db.audit("user", "export.downloaded", None, None, {"file": m["name"]})
        return ("__download__", m["name"], "application/json", f.read_bytes())

    # ----------------------------------------------------------------------------- import from the laptop
    @R("POST", r"/api/import_laptop/inspect", {"filename": ("str", True), "data_b64": ("str", True)})
    def laptop_inspect(sess, m, q, b):
        from . import importer

        raw = base64.b64decode(b["data_b64"], validate=True)
        token = importer.stage_upload(app.ctx.paths.runtime, raw, b["filename"])
        rep = importer.dry_run(db, importer.staged_path(app.ctx.paths.runtime, token))
        return {**rep, "token": token}

    @R("POST", r"/api/import_laptop/apply", {"token": ("str", True)})
    def laptop_apply(sess, m, q, b):
        from . import importer

        if not re.fullmatch(r"imp-[0-9a-f]{20}", b["token"]):
            raise err(400, "inspect the file first")
        return importer.apply(db, importer.staged_path(app.ctx.paths.runtime, b["token"]), app.ctx.paths.backups)
