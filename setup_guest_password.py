import getpass
import hashlib
import json
import os
import secrets
from pathlib import Path

BASE = Path(__file__).resolve().parent
CONFIG_DIR = BASE / "config"
AUTH_FILE = CONFIG_DIR / "guest_auth.json"
SECRET_FILE = CONFIG_DIR / "guest_session_secret"

password = getpass.getpass("Create dashboard password: ")
confirm = getpass.getpass("Confirm dashboard password: ")

if password != confirm:
    raise SystemExit("Passwords do not match")

if len(password) < 12:
    raise SystemExit("Use at least 12 characters")

salt = secrets.token_bytes(16)
iterations = 600_000

password_hash = hashlib.pbkdf2_hmac(
    "sha256",
    password.encode("utf-8"),
    salt,
    iterations
)

data = {
    "algorithm": "pbkdf2_sha256",
    "iterations": iterations,
    "salt": salt.hex(),
    "hash": password_hash.hex()
}

CONFIG_DIR.mkdir(parents=True, exist_ok=True)

# Create or update the password hash with owner-only access.
fd = os.open(
    AUTH_FILE,
    os.O_WRONLY | os.O_CREAT | os.O_TRUNC,
    0o600
)

with os.fdopen(fd, "w", encoding="utf-8") as file:
    json.dump(data, file)
    file.flush()
    os.fsync(file.fileno())

os.chmod(AUTH_FILE, 0o600)

# Generate a signing secret only if one does not exist.
# Preserve existing secrets so current sessions remain valid
# when the password is updated.
if not SECRET_FILE.exists():
    try:
        fd = os.open(
            SECRET_FILE,
            os.O_WRONLY | os.O_CREAT | os.O_EXCL,
            0o600
        )
    except FileExistsError:
        pass
    else:
        with os.fdopen(fd, "w", encoding="utf-8") as file:
            file.write(secrets.token_urlsafe(48))
            file.flush()
            os.fsync(file.fileno())

if SECRET_FILE.exists():
    os.chmod(SECRET_FILE, 0o600)

print("Guest Mode password and session secret configured.")
