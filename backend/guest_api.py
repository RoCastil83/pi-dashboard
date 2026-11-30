import time
import os
from collections import defaultdict
from threading import Lock

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel, Field

from backend.guest_auth import (
    verify_password,
    create_session,
    verify_session,
)
from backend.guest_mode import (
    get_guest_settings,
    save_guest_settings,
)

router = APIRouter(prefix="/api/guest", tags=["guest"])

COOKIE_NAME = "pi_guest_session"

_attempts = defaultdict(list)
_attempt_lock = Lock()


class LoginRequest(BaseModel):
    password: str


class SettingsUpdate(BaseModel):
    message: str = Field(max_length=5000)
    cat_care: str = Field(max_length=5000)
    guest_info: str = Field(max_length=5000)
    alexa_commands: str = Field(max_length=5000)


class ModeUpdate(BaseModel):
    mode: str


def require_auth(request: Request):
    token = request.cookies.get(COOKIE_NAME)

    if not verify_session(token):
        raise HTTPException(
            status_code=401,
            detail="Authentication required"
        )


def check_origin(request: Request):
    origin = request.headers.get("origin")

    allowed_origin = os.environ.get("PI_DASHBOARD_ALLOWED_ORIGIN", "")
    if origin != allowed_origin:
        raise HTTPException(
            status_code=403,
            detail="Invalid request origin"
        )

@router.post("/login")
def login(data: LoginRequest, request: Request, response: Response):
    check_origin(request)

    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()

    with _attempt_lock:
        recent = [
            t for t in _attempts[client_ip]
            if now - t < 900
        ]

        if len(recent) >= 5:
            raise HTTPException(
                status_code=429,
                detail="Too many login attempts"
            )

        _attempts[client_ip] = recent

    if not verify_password(data.password):
        with _attempt_lock:
            _attempts[client_ip].append(now)

        raise HTTPException(
            status_code=401,
            detail="Invalid password"
        )

    with _attempt_lock:
        _attempts.pop(client_ip, None)

    response.set_cookie(
        key=COOKIE_NAME,
        value=create_session(),
        httponly=True,
        secure=True,
        samesite="strict",
        max_age=12 * 60 * 60,
        path="/api/guest",
    )

    return {"authenticated": True}


@router.post("/logout")
def logout(request: Request, response: Response):
    check_origin(request)
    response.delete_cookie(
        COOKIE_NAME,
        path="/api/guest",
        secure=True,
        httponly=True,
        samesite="strict",
    )
    return {"authenticated": False}


@router.get("/settings")
def settings(request: Request):
    require_auth(request)
    return get_guest_settings()


@router.put("/settings")
def update_settings(data: SettingsUpdate, request: Request):
    check_origin(request)
    require_auth(request)

    return save_guest_settings(
        data.model_dump()
    )


@router.post("/mode")
def update_mode(data: ModeUpdate, request: Request):
    check_origin(request)
    require_auth(request)

    if data.mode not in ("normal", "guest"):
        raise HTTPException(
            status_code=400,
            detail="Invalid mode"
        )

    return save_guest_settings({
        "mode": data.mode
    })


@router.get("/display")
def display():
    data = get_guest_settings()

    if data["mode"] != "guest":
        return {"mode": "normal"}

    return {
        "mode": "guest",
        "message": data["message"],
        "cat_care": data["cat_care"],
        "guest_info": data["guest_info"],
        "alexa_commands": data["alexa_commands"],
    }
