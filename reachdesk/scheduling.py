"""Schedule planning (used before approval) and dispatch-window rules (used by the sender).

UTC internally. Recipient-local working hours on local weekdays (local weekends respected). Daily/hourly ceilings,
minimum spacing and the employer cooldown apply across every batch. The approved window for an item is a single
recipient-local working day; anything later needs a fresh approval.
"""
from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from .data import geo
from .util import clock

UTC = ZoneInfo("UTC")


@dataclass
class PlannedSlot:
    scheduled_utc: datetime
    window_start_utc: datetime
    window_end_utc: datetime
    tz: str
    tz_basis: str
    tz_certain: bool

    def as_dict(self, user_tz: str) -> dict:
        utz = ZoneInfo(user_tz)
        rtz = ZoneInfo(self.tz)
        return {
            "scheduled_utc": clock.iso(self.scheduled_utc),
            "window_start_utc": clock.iso(self.window_start_utc),
            "window_end_utc": clock.iso(self.window_end_utc),
            "recipient_tz": self.tz,
            "tz_basis": self.tz_basis,
            "tz_certain": self.tz_certain,
            "user_local": self.scheduled_utc.astimezone(utz).strftime("%a %d %b %Y %H:%M %Z"),
            "recipient_local": self.scheduled_utc.astimezone(rtz).strftime("%a %d %b %Y %H:%M %Z"),
            "window_recipient_local": f"{self.window_start_utc.astimezone(rtz).strftime('%H:%M')}–"
                                      f"{self.window_end_utc.astimezone(rtz).strftime('%H:%M %Z')}",
        }


def resolve_tz(contact: dict | None, job: dict | None, user_tz: str, employer: dict | None = None) -> tuple[str, str, bool]:
    """Pick the recipient time zone from evidence: contact location, then job location, then the contact's
    country, then the employer's headquarters country (marked uncertain)."""
    contact = contact or {}
    job = job or {}
    employer = employer or {}
    if not contact.get("timezone") and contact.get("location"):
        from .discovery.classify import parse_location

        loc = parse_location(contact["location"])
        if loc.get("tz"):
            return loc["tz"], f"recipient location '{contact['location']}'" + ("" if loc.get("tz_certain") else
                                                                                " (country default; uncertain)"),                 bool(loc.get("tz_certain"))
    if contact.get("timezone"):
        basis = contact.get("tz_basis") or "contact location"
        return contact["timezone"], basis, "uncertain" not in basis
    from .util.text import jloads

    for loc in jloads(job.get("locations"), []) if isinstance(job.get("locations"), str) else (job.get("locations") or []):
        if loc.get("tz"):
            return loc["tz"], f"job location '{loc.get('raw')}'" + ("" if loc.get("tz_certain") else " (country default; uncertain)"), bool(loc.get("tz_certain"))
    c = job.get("primary_country") or contact.get("country")
    tz, certain = geo.country_tz(c)
    if tz:
        return tz, f"country default for {geo.country_name(c)}" + ("" if certain else " (multi-zone; uncertain)"), certain
    hq = employer.get("hq_country")
    tz, certain = geo.country_tz(hq)
    if tz:
        return tz, f"employer headquarters in {geo.country_name(hq)}; the recipient may be elsewhere (uncertain)", False
    return user_tz, "recipient location unknown; using your time zone", False


def _parse_hhmm(s: str) -> time:
    h, m = s.split(":")
    return time(int(h), int(m))


def day_window(day: date, tz: str, work_hours: dict, weekend: list[int]) -> tuple[datetime, datetime] | None:
    if day.weekday() in weekend:
        return None
    z = ZoneInfo(tz)
    start = datetime.combine(day, _parse_hhmm(work_hours.get("start", "09:30")), tzinfo=z)
    end = datetime.combine(day, _parse_hhmm(work_hours.get("end", "16:30")), tzinfo=z)
    return start.astimezone(UTC), end.astimezone(UTC)


def _user_day(dt: datetime, user_tz: str) -> date:
    return dt.astimezone(ZoneInfo(user_tz)).date()


class Planner:
    def __init__(self, settings: dict, busy: list[dict], now: datetime | None = None):
        """busy: [{'at': datetime, 'employer_id': str}] for already scheduled or dispatched items (all batches)."""
        self.s = settings
        self.busy = sorted(busy, key=lambda b: b["at"])
        self.now = now or clock.now()
        self.user_tz = settings.get("user_timezone", "Asia/Kolkata")
        self.daily_cap = int(settings.get("daily_cap", 10))
        self.hourly_cap = int(settings.get("hourly_cap", 3))
        self.spacing = timedelta(minutes=int(settings.get("min_spacing_minutes", 7)))
        self.cooldown = timedelta(days=int(settings.get("employer_cooldown_days", 14)))
        self.work_hours = settings.get("work_hours_local", {"start": "09:30", "end": "16:30"})

    def _ok(self, t: datetime, employer_id: str | None) -> tuple[bool, datetime | None]:
        same_day = sum(1 for b in self.busy if _user_day(b["at"], self.user_tz) == _user_day(t, self.user_tz))
        if same_day >= self.daily_cap:
            return False, None
        near = [b for b in self.busy if abs((b["at"] - t).total_seconds()) < 3600]
        if len(near) >= self.hourly_cap:
            latest = max(b["at"] for b in near)
            return False, latest + timedelta(minutes=61)
        for b in self.busy:
            if abs((b["at"] - t).total_seconds()) < self.spacing.total_seconds():
                return False, b["at"] + self.spacing
        if employer_id:
            for b in self.busy:
                if b.get("employer_id") == employer_id and abs((b["at"] - t).total_seconds()) < self.cooldown.total_seconds():
                    return False, None
        return True, None

    def place(self, *, employer_id: str | None, tz: str, tz_basis: str, tz_certain: bool, country: str | None,
              earliest: datetime | None = None, horizon_days: int = 21) -> PlannedSlot | None:
        start_cursor = max(self.now + timedelta(minutes=10), earliest or self.now)
        weekend = geo.weekend_days(country)
        local_today = start_cursor.astimezone(ZoneInfo(tz)).date()
        for offset in range(horizon_days):
            day = local_today + timedelta(days=offset)
            win = day_window(day, tz, self.work_hours, weekend)
            if not win:
                continue
            w_start, w_end = win
            t = max(w_start, start_cursor)
            t = t.replace(second=0, microsecond=0)
            guard = 0
            while t < w_end - timedelta(minutes=5) and guard < 500:
                guard += 1
                ok, nxt = self._ok(t, employer_id)
                if ok:
                    self.busy.append({"at": t, "employer_id": employer_id})
                    self.busy.sort(key=lambda b: b["at"])
                    return PlannedSlot(t, t, w_end, tz, tz_basis, tz_certain)
                if nxt is None:
                    break  # day full or employer cooldown: try next day
                t = max(nxt, t + timedelta(minutes=1)).replace(second=0, microsecond=0)
        return None


def window_status(now: datetime, item: dict) -> str:
    start = clock.parse_iso(item["window_start_utc"])
    end = clock.parse_iso(item["window_end_utc"])
    sched = clock.parse_iso(item["scheduled_utc"])
    if now < max(start, sched):
        return "early"
    if now > end:
        return "missed"
    return "open"
