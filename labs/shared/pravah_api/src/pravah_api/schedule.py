"""Opening hours, drop-off slots and seeded demand for the six service centres.

Rules come from ``docs/service-centres.md``: drop-off slots every 30 minutes from 09:00 to 17:00,
Monday to Saturday; no bookings on Sundays or on the four closure days; during the 14 days before
Diwali, slots run from 08:00 to 18:00. Demand (slots already taken by customers outside the seed
data) is seeded in ``slots.json`` for the default fortnight and generated deterministically for any
other date, so a moved clock still gives a believable calendar.
"""
from __future__ import annotations

import hashlib
import re
from datetime import date, datetime, time, timedelta, timezone
from typing import Any

IST = timezone(timedelta(hours=5, minutes=30))
WEEKDAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
MONTHS = ("January", "February", "March", "April", "May", "June", "July", "August", "September",
          "October", "November", "December")
SLOT_ID_RE = re.compile(r"^(PNQ|BLR|HYD)-([A-Z]{3})-(\d{8})-(\d{4})$")


def long_date(d: date) -> str:
    return f"{WEEKDAYS[d.weekday()]} {d.day} {MONTHS[d.month - 1]} {d.year}"


def _hash01(*parts: str) -> float:
    h = hashlib.sha256("|".join(parts).encode()).digest()
    return int.from_bytes(h[:8], "big") / 2**64


class Calendar:
    def __init__(self, seed: Any) -> None:
        self.centres: dict[str, dict[str, Any]] = seed.centre_index
        hours = seed.centres["hours"]
        self.slot_minutes = int(hours["slot_minutes"])
        self.normal = hours["normal"]
        self.festive_hours = hours["festive"]
        self.closed = {d["date"]: d["name"] for d in seed.centres["closed_dates"]}
        self.festive = [(date.fromisoformat(w["from"]), date.fromisoformat(w["to"]), w["name"])
                        for w in seed.centres["festive_windows"]]
        win = seed.slots["window"]
        self.window = (date.fromisoformat(win["from"]), date.fromisoformat(win["to"]))
        self.capacity = {code: int(c["capacity_per_slot"]) for code, c in self.centres.items()}
        self.seeded = seed.slots["background"]

    # ------------------------------------------------------------------ days and times
    def closed_reason(self, day: date) -> str | None:
        name = self.closed.get(day.isoformat())
        if name:
            return f"{name}: all service centres are closed"
        if day.weekday() == 6:
            return ("Sunday: periodic services and other visits are not booked on Sundays "
                    "(Sunday hours at Baner, HSR Layout and Gachibowli are for urgent repairs, "
                    "roadside drop-offs and deliveries only)")
        return None

    def festive_window(self, day: date) -> str | None:
        for start, end, name in self.festive:
            if start <= day <= end:
                return name
        return None

    def slot_times(self, day: date) -> list[str]:
        if self.closed_reason(day):
            return []
        hours = self.festive_hours if self.festive_window(day) else self.normal
        first = datetime.combine(day, time.fromisoformat(hours["first_slot"]))
        last = datetime.combine(day, time.fromisoformat(hours["last_slot"]))
        out = []
        while first <= last:
            out.append(first.strftime("%H:%M"))
            first += timedelta(minutes=self.slot_minutes)
        return out

    # ------------------------------------------------------------------ slot ids
    @staticmethod
    def slot_id(centre: str, day: date, hhmm: str) -> str:
        return f"{centre}-{day:%Y%m%d}-{hhmm.replace(':', '')}"

    def parse_slot_id(self, slot_id: str) -> tuple[str, date, str]:
        m = SLOT_ID_RE.match(slot_id or "")
        if not m:
            raise ValueError("bad format")
        centre = f"{m.group(1)}-{m.group(2)}"
        if centre not in self.centres:
            raise ValueError("unknown centre")
        day = datetime.strptime(m.group(3), "%Y%m%d").date()
        hhmm = f"{m.group(4)[:2]}:{m.group(4)[2:]}"
        return centre, day, hhmm

    @staticmethod
    def start_of(day: date, hhmm: str) -> datetime:
        return datetime.combine(day, time.fromisoformat(hhmm), tzinfo=IST)

    # ------------------------------------------------------------------ demand
    def in_window(self, day: date) -> bool:
        return self.window[0] <= day <= self.window[1]

    def seeded_background(self, centre: str, day: date, hhmm: str) -> int:
        """Slots taken by customers outside the seed data (0 to capacity)."""
        times = self.slot_times(day)
        if hhmm not in times:
            return 0
        if self.in_window(day):
            digits = self.seeded.get(centre, {}).get(day.isoformat())
            return int(digits[times.index(hhmm)]) if digits else 0
        return self.generated_background(centre, day, hhmm)

    def generated_background(self, centre: str, day: date, hhmm: str) -> int:
        cap = self.capacity[centre]
        p = 0.8 if day.weekday() == 5 else 0.45
        if self.festive_window(day):
            p = min(0.95, p + 0.4)
        p += {"PNQ-BNR": 0.1, "BLR-WFD": 0.1, "HYD-KDP": -0.1}.get(centre, 0.0)
        return max(0, min(cap, int(cap * p + _hash01(centre, day.isoformat(), hhmm))))
