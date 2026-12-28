from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app.routers import settings as settings_router

router = APIRouter(prefix="/api/auth", tags=["auth"])


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1)
    password: str = Field(..., min_length=1)


class LoginResponse(BaseModel):
    token: str
    user: dict
    role: str
    username: str


@router.post("/login", response_model=LoginResponse)
def login(payload: LoginRequest):
    # Look up user in settings USERS store
    username = payload.username.strip()
    password = payload.password
    # Search in USERS._items
    for item in settings_router.USERS._items:
        if item["username"].lower() == username.lower():
            stored_pw = item.get("password", "")
            if password == stored_pw or (not stored_pw and password == "changeme"):
                user = settings_router.USERS._public(item)
                role = user.get("role", "Report User")
                return LoginResponse(
                    token="dev-token",
                    user=user,
                    role=role,
                    username=user.get("username", username),
                )
    raise HTTPException(status_code=401, detail="Invalid username or password")
