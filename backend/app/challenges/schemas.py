from datetime import date as Date
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field


class NoSpendChallengeCreate(BaseModel):
    duration_days: Literal[3, 7, 14]
    category: str | None = Field(default=None, min_length=1, max_length=100)


class NoSpendCheckInCreate(BaseModel):
    checkin_date: Date
    result: Literal["no_spend", "spent"]


class NoSpendCheckInResponse(BaseModel):
    id: int
    checkin_date: Date
    result: Literal["no_spend", "spent"]
    model_config = ConfigDict(from_attributes=True)


class NoSpendChallengeResponse(BaseModel):
    id: int
    duration_days: int
    category: str | None
    start_date: Date
    end_date: Date
    status: Literal["active", "completed", "cancelled"]
    created_at: datetime
    check_ins: list[NoSpendCheckInResponse]
    model_config = ConfigDict(from_attributes=True)
