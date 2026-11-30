import json
import logging
import os
import time
from datetime import date, datetime, time as dt_time, timedelta
from pathlib import Path
from threading import Lock
from zoneinfo import ZoneInfo

import httpx
import icalendar
import recurring_ical_events

BASE = Path(__file__).resolve().parent.parent
CONFIG = BASE / "config" / "ical_feeds.json"
TIMEZONE = ZoneInfo(os.environ.get("PI_DASHBOARD_TIMEZONE", "UTC"))

CACHE_SECONDS = 900
_cache = {}
_lock = Lock()


def local_datetime(value):
    if isinstance(value, datetime):
        if value.tzinfo is None:
            return value.replace(tzinfo=TIMEZONE)
        return value.astimezone(TIMEZONE)

    if isinstance(value, date):
        return datetime.combine(
            value, dt_time.min, tzinfo=TIMEZONE
        )

    raise ValueError("Unsupported calendar date")


def get_ical_events(year, month):
    key = (year, month)

    with _lock:
        saved = _cache.get(key)
        if saved and time.monotonic() - saved["time"] < CACHE_SECONDS:
            return saved["data"]

    feeds = json.loads(CONFIG.read_text(encoding="utf-8"))

    first = date(year, month, 1)
    grid_start = first - timedelta(
        days=(first.weekday() + 1) % 7
    )

    if month == 12:
        next_month = date(year + 1, 1, 1)
    else:
        next_month = date(year, month + 1, 1)

    last = next_month - timedelta(days=1)
    grid_end = last + timedelta(
        days=6 - ((last.weekday() + 1) % 7)
    )

    start = datetime.combine(
        grid_start, dt_time.min, tzinfo=TIMEZONE
    )
    end = datetime.combine(
        grid_end + timedelta(days=1),
        dt_time.min,
        tzinfo=TIMEZONE
    )

    events = []
    calendars = []
    failures = []

    for feed in feeds:
        name = feed["name"]
        color = feed["color"]

        try:
            response = httpx.get(
                feed["url"],
                timeout=25,
                follow_redirects=True
            )
            response.raise_for_status()

            calendar = icalendar.Calendar.from_ical(
                response.content
            )

            occurrences = recurring_ical_events.of(
                calendar
            ).between(start, end)

            for event in occurrences:
                raw_start = event.decoded("DTSTART")

                try:
                    raw_end = event.decoded("DTEND")
                except KeyError:
                    try:
                        duration = event.decoded("DURATION")
                    except KeyError:
                        duration = (
                            timedelta(days=1)
                            if isinstance(raw_start, date)
                            and not isinstance(raw_start, datetime)
                            else timedelta(0)
                        )
                    raw_end = raw_start + duration

                start_dt = local_datetime(raw_start)
                end_dt = local_datetime(raw_end)

                all_day = (
                    isinstance(raw_start, date)
                    and not isinstance(raw_start, datetime)
                )

                uid = str(event.get("UID", "event"))

                events.append({
                    "id": (
                        f"{name}:{uid}:"
                        f"{start_dt.isoformat()}"
                    ),
                    "title": str(
                        event.get("SUMMARY", "(No title)")
                    ),
                    "calendar": name,
                    "color": color,
                    "start": start_dt.isoformat(),
                    "end": end_dt.isoformat(),
                    "allDay": all_day,
                })

            calendars.append({
                "name": name,
                "color": color
            })

        except Exception:
            logging.exception(
                "Unable to retrieve iCal feed: %s", name
            )
            failures.append(name)

    if failures and not calendars:
        with _lock:
            saved = _cache.get(key)
            if saved:
                return saved["data"]
        raise RuntimeError("All iCal feeds unavailable")

    events.sort(key=lambda item: (
        item["start"][:10],
        not item["allDay"],
        item["start"]
    ))

    result = {
        "year": year,
        "month": month,
        "calendars": calendars,
        "events": events,
        "failedFeeds": failures,
        "updated": datetime.now(TIMEZONE).isoformat()
    }

    if not failures:
        with _lock:
            _cache[key] = {
                "time": time.monotonic(),
                "data": result
            }

    return result
