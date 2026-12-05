"""Demo team sign-in. Enough for a prototype, not a production identity system."""
import hashlib
import hmac
import secrets
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field

from .config import Settings
from .docstore import DocStore

router = APIRouter(prefix="/auth", tags=["auth"])
RESET_LIFETIME = timedelta(minutes=15)


def _hash(password: str, salt: str) -> str:
    return hashlib.pbkdf2_hmac("sha256", password.encode(), bytes.fromhex(salt), 200_000).hex()


def password_record(password: str) -> dict:
    salt = secrets.token_hex(16)
    return {"salt": salt, "hash": _hash(password, salt)}


def password_problem(password: str) -> str | None:
    if len(password) < 8:
        return "Use at least 8 characters."
    if not any(c.isupper() for c in password) or not any(c.isdigit() for c in password):
        return "Add one uppercase letter and one number."
    return None


def seed_user(store: DocStore, settings: Settings) -> None:
    email = settings.demo_email.strip().lower()
    if email and settings.demo_password and not store.get("user", email):
        store.put("user", email, {"email": email, "name": settings.demo_name,
                                  **password_record(settings.demo_password)})


def current_user(request: Request, authorization: str = Header("")) -> dict:
    token = authorization.removeprefix("Bearer ").strip()
    store: DocStore = request.app.state.docs
    session = store.get("session", token) if token else None
    user = store.get("user", session["email"]) if session else None
    if not user:
        raise HTTPException(401, "Please sign in.")
    return user


class Credentials(BaseModel):
    email: str = Field(min_length=3, max_length=200)
    password: str = Field(min_length=1, max_length=200)


class EmailOnly(BaseModel):
    email: str = Field(min_length=3, max_length=200)


class Reset(BaseModel):
    token: str = Field(min_length=1, max_length=100)
    password: str = Field(max_length=200)


@router.post("/sign-in")
def sign_in(body: Credentials, request: Request):
    store: DocStore = request.app.state.docs
    user = store.get("user", body.email.strip().lower())
    if not user or not hmac.compare_digest(user["hash"], _hash(body.password, user["salt"])):
        raise HTTPException(401, "Email or password is incorrect.")
    token = secrets.token_urlsafe(32)
    store.put("session", token, {"token": token, "email": user["email"]})
    return {"token": token, "email": user["email"], "name": user["name"]}


@router.post("/sign-out", status_code=204)
def sign_out(request: Request, authorization: str = Header(""), user: dict = Depends(current_user)):
    request.app.state.docs.delete("session", authorization.removeprefix("Bearer ").strip())


@router.post("/forgot")
def forgot(body: EmailOnly, request: Request):
    """No email is sent. With PROTOTYPE_PASSWORD_RESET=true the token that an email
    would have carried is returned instead; never enable that with real accounts."""
    store: DocStore = request.app.state.docs
    reply = {"message": "If this email is registered, a reset link will be sent.", "preview_token": None}
    email = body.email.strip().lower()
    if request.app.state.settings.prototype_password_reset and store.get("user", email):
        token = secrets.token_urlsafe(24)
        expires = datetime.now(timezone.utc) + RESET_LIFETIME
        store.put("reset", token, {"email": email, "expires": expires.isoformat()})
        reply["preview_token"] = token
    return reply


@router.post("/reset", status_code=204)
def reset(body: Reset, request: Request):
    store: DocStore = request.app.state.docs
    ticket = store.get("reset", body.token)
    if not ticket or datetime.fromisoformat(ticket["expires"]) < datetime.now(timezone.utc):
        raise HTTPException(400, "This reset link is no longer valid. Request a new one.")
    problem = password_problem(body.password)
    if problem:
        raise HTTPException(422, problem)
    user = store.get("user", ticket["email"])
    store.put("user", user["email"], {**user, **password_record(body.password)})
    store.delete("reset", body.token)
    for session in store.all("session"):
        if session["email"] == user["email"]:
            store.delete("session", session["token"])
