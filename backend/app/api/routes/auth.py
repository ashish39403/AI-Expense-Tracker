import asyncio
import uuid
from typing import Annotated

from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, UploadFile, status
from fastapi.responses import FileResponse
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from backend.app.api.dependencies import CurrentUser, DatabaseSession
from backend.app.core.config import settings
from backend.app.core.security import create_access_token, hash_password, verify_password
from backend.app.models import User
from backend.app.schemas import PasswordChange, ProfileUpdate, TokenResponse, UserCreate, UserResponse


router = APIRouter(prefix="/auth", tags=["Authentication"])


@router.post("/signup", response_model=UserResponse, status_code=status.HTTP_201_CREATED)
async def signup(payload: UserCreate, db: DatabaseSession):
    email = str(payload.email).lower()
    existing_user = await db.scalar(select(User).where(User.email == email))
    if existing_user is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

    user = User(email=email, hashed_password=hash_password(payload.password))
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")
    await db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(form: Annotated[OAuth2PasswordRequestForm, Depends()], db: DatabaseSession):
    email = form.username.strip().lower()
    user = await db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Incorrect email or password", headers={"WWW-Authenticate": "Bearer"})
    return TokenResponse(access_token=create_access_token(user.id))


@router.get("/me", response_model=UserResponse)
async def read_current_user(current_user: CurrentUser):
    return current_user


@router.patch("/me/profile", response_model=UserResponse)
async def update_profile(payload: ProfileUpdate, db: DatabaseSession, current_user: CurrentUser):
    display_name = payload.display_name.strip() if payload.display_name is not None else ""
    current_user.display_name = display_name or None
    await db.commit()
    await db.refresh(current_user)
    return current_user


@router.put("/me/avatar", response_model=UserResponse)
async def upload_avatar(
    db: DatabaseSession,
    current_user: CurrentUser,
    file: UploadFile = File(...),
):
    content = await file.read(3 * 1024 * 1024 + 1)
    if len(content) > 3 * 1024 * 1024:
        raise HTTPException(status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, detail="Profile images must be 3 MB or smaller.")

    signatures = (
        ("image/jpeg", ".jpg", lambda data: data.startswith(b"\xff\xd8\xff")),
        ("image/png", ".png", lambda data: data.startswith(b"\x89PNG\r\n\x1a\n")),
        ("image/webp", ".webp", lambda data: data.startswith(b"RIFF") and data[8:12] == b"WEBP"),
    )
    image_type = next((item for item in signatures if item[2](content)), None)
    if image_type is None:
        raise HTTPException(status_code=status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, detail="Choose a JPEG, PNG, or WebP image.")

    _, extension, _ = image_type
    avatar_name = f"{uuid.uuid4().hex}{extension}"
    avatar_directory = settings.media_directory / "avatars"
    await asyncio.to_thread(avatar_directory.mkdir, parents=True, exist_ok=True)
    avatar_path = avatar_directory / avatar_name
    await asyncio.to_thread(avatar_path.write_bytes, content)

    previous_url = current_user.avatar_url
    current_user.avatar_url = f"/media/avatars/{avatar_name}"
    try:
        await db.commit()
    except Exception:
        await db.rollback()
        await asyncio.to_thread(avatar_path.unlink, missing_ok=True)
        raise
    await db.refresh(current_user)

    if previous_url and previous_url.startswith("/media/avatars/"):
        previous_path = (settings.media_directory / previous_url.removeprefix("/media/")).resolve()
        avatar_root = avatar_directory.resolve()
        if previous_path.parent == avatar_root:
            await asyncio.to_thread(previous_path.unlink, missing_ok=True)
    return current_user


@router.get("/me/avatar", response_class=FileResponse)
async def read_avatar(current_user: CurrentUser):
    if not current_user.avatar_url or not current_user.avatar_url.startswith("/media/avatars/"):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile photo not found.")
    avatar_path = settings.media_directory / "avatars" / Path(current_user.avatar_url).name
    if not avatar_path.is_file():
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Profile photo not found.")
    return FileResponse(avatar_path)


@router.patch("/me/password", status_code=status.HTTP_204_NO_CONTENT)
async def change_password(payload: PasswordChange, db: DatabaseSession, current_user: CurrentUser):
    if not verify_password(payload.current_password, current_user.hashed_password):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect.")
    current_user.hashed_password = hash_password(payload.new_password)
    await db.commit()
