from datetime import date as Date
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class UserCreate(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class UserResponse(BaseModel):
    id: int
    email: EmailStr
    display_name: str | None = None
    avatar_url: str | None = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class ProfileUpdate(BaseModel):
    display_name: str | None = Field(default=None, max_length=80)


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


class ExpenseCreate(BaseModel):
    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    category: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=2000)
    date: Date


class ExpenseUpdate(BaseModel):
    amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    date: Date | None = None

    @model_validator(mode="after")
    def require_non_null_changes(self):
        changes = self.model_dump(exclude_unset=True)
        if not changes or any(value is None for value in changes.values()):
            raise ValueError("Provide at least one non-null field to update")
        return self


class ExpenseResponse(ExpenseCreate):
    id: int
    user_id: int
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class CategoryDistributionItem(BaseModel):
    category: str
    amount: Decimal
    entry_count: int


class CategoryDistributionResponse(BaseModel):
    start_date: Date
    end_date: Date
    total: Decimal
    categories: list[CategoryDistributionItem]


class DailyExpenseSummary(BaseModel):
    date: Date
    total: Decimal
    expense_count: int


class ExpenseCalendarResponse(BaseModel):
    start_date: Date
    end_date: Date
    total: Decimal
    expense_count: int
    days: list[DailyExpenseSummary]
