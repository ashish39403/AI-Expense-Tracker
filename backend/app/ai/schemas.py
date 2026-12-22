from datetime import date as Date
from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from backend.app.ai.input_validation import MAX_CHAT_MESSAGE_LENGTH, validate_chat_message


class ChatRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    message: str = Field(strict=True, min_length=1, max_length=MAX_CHAT_MESSAGE_LENGTH)
    conversation_id: int | None = Field(default=None, gt=0, strict=True)

    @field_validator("message")
    @classmethod
    def validate_message(cls, value: str) -> str:
        return validate_chat_message(value)


class ExpenseChartCategory(BaseModel):
    category: str
    total_spent: str
    expense_count: int


class ExpenseChartData(BaseModel):
    start_date: Date
    end_date: Date
    total_spent: str
    by_category: list[ExpenseChartCategory]


class ChatResponse(BaseModel):
    conversation_id: int
    message_id: int
    answer: str
    chart_data: ExpenseChartData | None = None
    action_data: dict | None = None
    expenses_changed: bool = False


class AIActionResponse(BaseModel):
    action_data: dict


class AIMessageResponse(BaseModel):
    id: int
    role: str
    content: str
    chart_data: ExpenseChartData | None = None
    action_data: dict | None = None
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AIConversationResponse(BaseModel):
    id: int
    title: str
    created_at: datetime
    updated_at: datetime
    model_config = ConfigDict(from_attributes=True)


class AIConversationDetailResponse(AIConversationResponse):
    messages: list[AIMessageResponse]


class SpendingSummaryToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    start_date: Date
    end_date: Date
    category: str | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date > self.end_date:
            raise ValueError("start_date must be on or before end_date")
        return self


class ComparePeriodsToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first_start_date: Date
    first_end_date: Date
    second_start_date: Date
    second_end_date: Date
    category: str | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_date_ranges(self):
        if self.first_start_date > self.first_end_date:
            raise ValueError("first_start_date must be on or before first_end_date")
        if self.second_start_date > self.second_end_date:
            raise ValueError("second_start_date must be on or before second_end_date")
        return self


class FindExpensesToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    category: str | None = Field(default=None, min_length=1, max_length=100)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    start_date: Date | None = None
    end_date: Date | None = None
    description: str | None = Field(default=None, min_length=1, max_length=2000)

    @model_validator(mode="after")
    def validate_search(self):
        if not any((self.category, self.amount, self.start_date, self.end_date, self.description)):
            raise ValueError("Provide at least one expense search filter")
        if self.start_date and self.end_date and self.start_date > self.end_date:
            raise ValueError("start_date must be on or before end_date")
        return self


class CreateExpenseToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    amount: Decimal = Field(gt=0, max_digits=10, decimal_places=2)
    category: str = Field(min_length=1, max_length=100)
    description: str = Field(default="", max_length=2000)
    date: Date


class UpdateExpenseToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expense_id: int = Field(gt=0)
    amount: Decimal | None = Field(default=None, gt=0, max_digits=10, decimal_places=2)
    category: str | None = Field(default=None, min_length=1, max_length=100)
    description: str | None = Field(default=None, max_length=2000)
    date: Date | None = None

    @model_validator(mode="after")
    def validate_changes(self):
        changes = self.model_dump(exclude_unset=True, exclude={"expense_id"})
        if not any(value is not None for value in changes.values()):
            raise ValueError("Provide at least one non-null expense field to update")
        return self


class PrepareExpenseDeletionToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    expense_id: int = Field(gt=0)
