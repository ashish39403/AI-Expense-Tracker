from datetime import date, datetime, timedelta, timezone

from fastapi import APIRouter, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from backend.app.api.dependencies import CurrentUser, DatabaseSession
from backend.app.challenges.schemas import NoSpendChallengeCreate, NoSpendChallengeResponse, NoSpendCheckInCreate
from backend.app.models import NoSpendChallenge, NoSpendCheckIn, User


router = APIRouter(prefix="/challenges", tags=["No-Spend Challenges"])
APP_TIMEZONE = timezone(timedelta(hours=5, minutes=30))


def app_today() -> date:
    return datetime.now(APP_TIMEZONE).date()


@router.get("", response_model=list[NoSpendChallengeResponse])
async def list_challenges(db: DatabaseSession, current_user: CurrentUser) -> list[NoSpendChallenge]:
    challenges = list((await db.scalars(
        select(NoSpendChallenge)
        .options(selectinload(NoSpendChallenge.check_ins))
        .where(NoSpendChallenge.user_id == current_user.id)
        .order_by(NoSpendChallenge.created_at.desc(), NoSpendChallenge.id.desc())
    )).all())
    today = app_today()
    changed = False
    for challenge in challenges:
        if challenge.status == "active" and challenge.end_date < today:
            challenge.status = "completed"
            changed = True
    if changed:
        await db.commit()
    return challenges


@router.post("", response_model=NoSpendChallengeResponse, status_code=status.HTTP_201_CREATED)
async def create_challenge(payload: NoSpendChallengeCreate, db: DatabaseSession, current_user: CurrentUser) -> NoSpendChallenge:
    today = app_today()
    await db.scalar(select(User.id).where(User.id == current_user.id).with_for_update())
    active_challenges = list((await db.scalars(
        select(NoSpendChallenge).where(NoSpendChallenge.user_id == current_user.id, NoSpendChallenge.status == "active")
    )).all())
    for active in active_challenges:
        if active.end_date < today:
            active.status = "completed"
    if any(active.end_date >= today for active in active_challenges):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="Finish or end your active challenge before starting another.")

    challenge = NoSpendChallenge(
        user_id=current_user.id,
        duration_days=payload.duration_days,
        category=payload.category.strip() if payload.category else None,
        start_date=today,
        end_date=today + timedelta(days=payload.duration_days - 1),
        status="active",
    )
    db.add(challenge)
    await db.commit()
    await db.refresh(challenge, attribute_names=["check_ins"])
    return challenge


@router.post("/{challenge_id}/check-ins", response_model=NoSpendChallengeResponse)
async def save_check_in(challenge_id: int, payload: NoSpendCheckInCreate, db: DatabaseSession, current_user: CurrentUser) -> NoSpendChallenge:
    challenge = await db.scalar(
        select(NoSpendChallenge)
        .options(selectinload(NoSpendChallenge.check_ins))
        .where(NoSpendChallenge.id == challenge_id, NoSpendChallenge.user_id == current_user.id)
        .with_for_update()
    )
    if challenge is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Challenge not found.")
    today = app_today()
    if challenge.status == "active" and challenge.end_date < today:
        challenge.status = "completed"
        await db.commit()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This challenge has ended. Start another challenge to keep going.")
    if challenge.status != "active":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This challenge is no longer active.")
    if payload.checkin_date < challenge.start_date or payload.checkin_date > challenge.end_date or payload.checkin_date > today:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Check-ins must be for a challenge day that has started and is not in the future.")

    check_in = next((item for item in challenge.check_ins if item.checkin_date == payload.checkin_date), None)
    if check_in is None:
        check_in = NoSpendCheckIn(challenge_id=challenge.id, checkin_date=payload.checkin_date, result=payload.result)
        db.add(check_in)
    else:
        check_in.result = payload.result
    await db.commit()
    await db.refresh(challenge, attribute_names=["check_ins"])
    return challenge


@router.post("/{challenge_id}/end", response_model=NoSpendChallengeResponse)
async def end_challenge(challenge_id: int, db: DatabaseSession, current_user: CurrentUser) -> NoSpendChallenge:
    challenge = await db.scalar(
        select(NoSpendChallenge)
        .options(selectinload(NoSpendChallenge.check_ins))
        .where(NoSpendChallenge.id == challenge_id, NoSpendChallenge.user_id == current_user.id)
    )
    if challenge is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Challenge not found.")
    if challenge.status == "active":
        challenge.status = "cancelled"
        await db.commit()
        await db.refresh(challenge, attribute_names=["check_ins"])
    return challenge
