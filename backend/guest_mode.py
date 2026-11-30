import json
import os
from pathlib import Path
from threading import Lock

BASE = Path(__file__).resolve().parent.parent
DATA_FILE = BASE / "config" / "guest_mode.json"

_lock = Lock()

DEFAULTS = {
    "mode": "normal",
    "message": "",
    "cat_care": "",
    "guest_info": "",
    "alexa_commands": "",
}


def get_guest_settings():
    with _lock:
        if not DATA_FILE.exists():
            return DEFAULTS.copy()

        data = json.loads(
            DATA_FILE.read_text(encoding="utf-8")
        )

        return {**DEFAULTS, **data}


def save_guest_settings(updates):
    with _lock:
        if DATA_FILE.exists():
            current = {
                **DEFAULTS,
                **json.loads(
                    DATA_FILE.read_text(encoding="utf-8")
                ),
            }
        else:
            current = DEFAULTS.copy()

        allowed = set(DEFAULTS)

        for key, value in updates.items():
            if key not in allowed:
                continue

            if key == "mode":
                if value not in ("normal", "guest"):
                    raise ValueError("Invalid dashboard mode")
            elif not isinstance(value, str):
                raise ValueError("Settings must be text")

            current[key] = value

        DATA_FILE.parent.mkdir(
            parents=True,
            exist_ok=True
        )

        temp_file = DATA_FILE.with_suffix(".tmp")

        with open(temp_file, "w", encoding="utf-8") as file:
            json.dump(current, file, indent=2)
            file.flush()
            os.fsync(file.fileno())

        os.chmod(temp_file, 0o600)
        os.replace(temp_file, DATA_FILE)

        return current
