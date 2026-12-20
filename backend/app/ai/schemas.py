from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class ChatRequest(BaseModel):
    message: str = Field(min_length=1, max_length=1200)
    conversation_id: int | None = Field(default=None, gt=0)

    @field_validator("message")
    @classmethod
    def strip_message(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("Message cannot be blank")
        return value


class ExpenseChartCategory(BaseModel):
    category: str
    total_spent: str
    expense_count: int


class ExpenseChartData(BaseModel):
    start_date: date
    end_date: date
    total_spent: str
    by_category: list[ExpenseChartCategory]


class ChatResponse(BaseModel):
    conversation_id: int
    answer: str
    chart_data: ExpenseChartData | None = None


class AIMessageResponse(BaseModel):
    id: int
    role: str
    content: str
    chart_data: ExpenseChartData | None = None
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

    start_date: date
    end_date: date
    category: str | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_date_range(self):
        if self.start_date > self.end_date:
            raise ValueError("start_date must be on or before end_date")
        return self


class ComparePeriodsToolInput(BaseModel):
    model_config = ConfigDict(extra="forbid")

    first_start_date: date
    first_end_date: date
    second_start_date: date
    second_end_date: date
    category: str | None = Field(default=None, min_length=1, max_length=100)

    @model_validator(mode="after")
    def validate_date_ranges(self):
        if self.first_start_date > self.first_end_date:
            raise ValueError("first_start_date must be on or before first_end_date")
        if self.second_start_date > self.second_end_date:
            raise ValueError("second_start_date must be on or before second_end_date")
        return self
