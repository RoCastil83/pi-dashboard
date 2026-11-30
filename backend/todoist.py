import os
import time
from pathlib import Path
from threading import Lock

import httpx
from dotenv import dotenv_values

BASE = Path(__file__).resolve().parent.parent
CONFIG = BASE / "config" / "todoist.env"

CACHE_SECONDS = 300
_cache = {"data": None, "updated": 0}
_lock = Lock()


def get_todoist_tasks():
    with _lock:
        if (
            _cache["data"] is not None
            and time.monotonic() - _cache["updated"] < CACHE_SECONDS
        ):
            return _cache["data"]

    token = dotenv_values(CONFIG).get("TODOIST_API_TOKEN")

    if not token:
        raise RuntimeError("Todoist API token missing")

    headers = {
        "Authorization": f"Bearer {token}"
    }

    tasks = []
    cursor = None

    with httpx.Client(timeout=20) as client:
        while True:
            params = {"limit": 100}
            if cursor:
                params["cursor"] = cursor

            response = client.get(
                "https://api.todoist.com/api/v1/tasks",
                headers=headers,
                params=params,
            )
            response.raise_for_status()
            payload = response.json()

            for task in payload.get("results", []):
                if task.get("checked") or task.get("is_completed"):
                    continue

                due = task.get("due") or {}

                tasks.append({
                    "id": task["id"],
                    "title": task.get("content", ""),
                    "due": due.get("date"),
                    "project_id": task.get("project_id"),
                    "labels": task.get("labels", []),
                })

            cursor = payload.get("next_cursor")
            if not cursor:
                break

    tasks.sort(key=lambda task: (
        task["due"] is None,
        task["due"] or "",
        task["title"].lower(),
    ))

    result = {
        "list": "Todoist",
        "tasks": tasks,
        "count": len(tasks),
    }

    with _lock:
        _cache["data"] = result
        _cache["updated"] = time.monotonic()

    return result
