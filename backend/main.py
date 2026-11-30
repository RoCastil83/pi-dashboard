from fastapi.concurrency import run_in_threadpool
from backend.ical_calendar import get_ical_events as get_calendar_events
from backend.todoist import get_todoist_tasks
from backend.guest_api import router as guest_router
from calendar import monthrange
from datetime import datetime, timedelta, date, time, timezone
from threading import Lock

from pathlib import Path
from zoneinfo import ZoneInfo

import httpx
import os

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

app = FastAPI(title="Pi Dashboard", version="0.2.0")

app.include_router(guest_router)

TIMEZONE_NAME = os.environ.get("PI_DASHBOARD_TIMEZONE", "UTC")
TIMEZONE = ZoneInfo(TIMEZONE_NAME)

@app.get("/api/status")
def status():
    return {
        "status": "online",
        "server_time": datetime.now(TIMEZONE).isoformat(),
        "timezone": TIMEZONE_NAME,
        "integrations": {
            "google_calendar": "pending",
            "todoist": "pending",
            "weather": "pending"
        }
    }
# ==========================================
# WEATHER API - OPEN METEO
# ==========================================

WEATHER_LAT = float(os.environ.get("PI_DASHBOARD_LATITUDE", "0"))
WEATHER_LON = float(os.environ.get("PI_DASHBOARD_LONGITUDE", "0"))

weather_cache = {
    "data": None,
    "updated": None
}


def weather_description(code):
    if code == 0:
        return "Clear"
    if code in (1, 2):
        return "Partly cloudy"
    if code == 3:
        return "Cloudy"
    if code in (45, 48):
        return "Foggy"
    if code in (51, 53, 55, 56, 57):
        return "Drizzle"
    if code in (61, 63, 65, 66, 67, 80, 81, 82):
        return "Rainy"
    if code in (71, 73, 75, 77, 85, 86):
        return "Snowy"
    if code in (95, 96, 99):
        return "Thunderstorms"
    return "Unknown"


@app.get("/api/weather")
async def get_weather():
    now = datetime.now(TIMEZONE)

    if (
        weather_cache["data"] is not None
        and weather_cache["updated"] is not None
        and now - weather_cache["updated"] < timedelta(minutes=15)
    ):
        return weather_cache["data"]

    params = {
        "latitude": WEATHER_LAT,
        "longitude": WEATHER_LON,
        "current": "temperature_2m,apparent_temperature,weather_code,is_day",
        "hourly": "temperature_2m,weather_code,is_day",
        "daily": "sunrise,sunset,temperature_2m_max,temperature_2m_min,weather_code",
        "timezone": TIMEZONE_NAME,
        "forecast_days": 2,
        "temperature_unit": "celsius",
    }

    try:
        async with httpx.AsyncClient(timeout=12) as client:
            response = await client.get(
                "https://api.open-meteo.com/v1/forecast",
                params=params
            )
            response.raise_for_status()
            data = response.json()

        current = data["current"]
        hourly = data["hourly"]

        current_hour = now.replace(
            minute=0,
            second=0,
            microsecond=0,
            tzinfo=None
        )

        upcoming = []

        for index, timestamp in enumerate(hourly["time"]):
            forecast_hour = datetime.fromisoformat(timestamp)

            if forecast_hour > current_hour:
                code = hourly["weather_code"][index]

                upcoming.append({
                    "time": timestamp,
                    "temperature": round(
                        hourly["temperature_2m"][index]
                    ),
                    "code": code,
                    "description": weather_description(code),
                    "is_day": bool(hourly["is_day"][index])
                })

            if len(upcoming) == 2:
                break

        result = {
            "temperature": round(current["temperature_2m"]),
            "feels_like": round(current["apparent_temperature"]),
            "code": current["weather_code"],
            "description": weather_description(
                current["weather_code"]
            ),
            "is_day": bool(current["is_day"]),
            "upcoming": upcoming,
            "sunrise": data["daily"]["sunrise"][0],
            "sunset": data["daily"]["sunset"][0],
            "tomorrow": {
            "max": round(data["daily"]["temperature_2m_max"][1]),
            "min": round(data["daily"]["temperature_2m_min"][1]),
            "code": data["daily"]["weather_code"][1],
            "description": weather_description(
            data["daily"]["weather_code"][1]
    ),
},
  "updated": now.isoformat()
        }

        weather_cache["data"] = result
        weather_cache["updated"] = now

        return result

    except (httpx.HTTPError, KeyError, ValueError, TypeError):
        if weather_cache["data"] is not None:
            return weather_cache["data"]

        raise HTTPException(
            status_code=503,
            detail="Weather temporarily unavailable"
        )


# ==========================================
# GOOGLE CALENDAR API
# ==========================================

@app.get("/api/calendar")
async def calendar_events(
    year: int | None = None,
    month: int | None = None
):
    now = datetime.now(TIMEZONE)

    year = year if year is not None else now.year
    month = month if month is not None else now.month

    if not (2000 <= year <= 2100 and 1 <= month <= 12):
        raise HTTPException(
            status_code=400,
            detail="Invalid year or month"
        )

    try:
        return await run_in_threadpool(
            get_calendar_events, year, month
        )
    except Exception:
        import logging
        logging.exception("Google Calendar synchronization failed")

        raise HTTPException(
            status_code=503,
            detail="Calendar temporarily unavailable"
        )
# ==========================================
# TODOIST API
# ==========================================

@app.get("/api/todoist")
async def todoist_endpoint():
    try:
        return await run_in_threadpool(get_todoist_tasks)
    except Exception:
        import logging
        logging.exception("Todoist synchronization failed")

        raise HTTPException(
            status_code=503,
            detail="Todoist temporarily unavailable"
        )
# ==========================================
# FRONTEND - KEEP THIS SECTION
# ==========================================
FRONTEND_DIST = (
    Path(__file__).resolve().parent.parent
    / "frontend"
    / "dist"
)

# ==========================================
# IPHONE REMOTE PAGE
# ==========================================

from fastapi.responses import FileResponse

@app.get("/remote", include_in_schema=False)
def remote_page():
    index_file = FRONTEND_DIST / "index.html"

    if not index_file.is_file():
        raise HTTPException(
            status_code=503,
            detail="Frontend not built"
        )

    return FileResponse(index_file)


# ==========================================
# FRONTEND STATIC FILES - KEEP LAST
# ==========================================

if FRONTEND_DIST.exists():
    app.mount(
        "/",
        StaticFiles(
            directory=FRONTEND_DIST,
            html=True
        ),
        name="frontend"
    )
