import hashlib
import hmac
import json
import time
from pathlib import Path

from itsdangerous import URLSafeTimedSerializer, BadSignature

BASE = Path(__file__).resolve().parent.parent

AUTH_FILE = BASE / "config" / "guest_auth.json"
SECRET_FILE = BASE / "config" / "guest_session_secret"

SESSION_MAX_AGE = 12 * 60 * 60


def verify_password(password):
    config = json.loads(
        AUTH_FILE.read_text(encoding="utf-8")
    )

    salt = bytes.fromhex(config["salt"])
    expected = bytes.fromhex(config["hash"])

    actual = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt,
        config["iterations"]
    )

    return hmac.compare_digest(actual, expected)


def get_serializer():
    secret = SECRET_FILE.read_text(
        encoding="utf-8"
    ).strip()

    return URLSafeTimedSerializer(
        secret,
        salt="pi-dashboard-guest-session"
    )


def create_session():
    return get_serializer().dumps({
        "authenticated": True,
        "issued": int(time.time())
    })


def verify_session(token):
    if not token:
        return False

    try:
        data = get_serializer().loads(
            token,
            max_age=SESSION_MAX_AGE
        )

        return data.get("authenticated") is True

    except (BadSignature, ValueError, FileNotFoundError):
        return False
