from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import CheckConstraint, JSON, Date, DateTime, ForeignKey, Numeric, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from backend.app.db.session import Base


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(320), unique=True, index=True, nullable=False)
    display_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    avatar_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    hashed_password: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    expenses: Mapped[list["Expense"]] = relationship(back_populates="owner", cascade="all, delete-orphan", passive_deletes=True)
    conversations: Mapped[list["AIConversation"]] = relationship(back_populates="owner", cascade="all, delete-orphan", passive_deletes=True)
    no_spend_challenges: Mapped[list["NoSpendChallenge"]] = relationship(back_populates="owner", cascade="all, delete-orphan", passive_deletes=True)


class Expense(Base):
    __tablename__ = "expenses"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    amount: Mapped[Decimal] = mapped_column(Numeric(10, 2), nullable=False)
    category: Mapped[str] = mapped_column(String(100), nullable=False, index=True)
    description: Mapped[str] = mapped_column(Text, nullable=False, default="")
    date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), nullable=False)
    owner: Mapped[User] = relationship(back_populates="expenses")


class AIConversation(Base):
    __tablename__ = "ai_conversations"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), onupdate=func.now(), index=True, nullable=False)
    owner: Mapped[User] = relationship(back_populates="conversations")
    messages: Mapped[list["AIMessage"]] = relationship(back_populates="conversation", cascade="all, delete-orphan", passive_deletes=True, order_by="AIMessage.id")


class AIMessage(Base):
    __tablename__ = "ai_messages"

    id: Mapped[int] = mapped_column(primary_key=True)
    conversation_id: Mapped[int] = mapped_column(ForeignKey("ai_conversations.id", ondelete="CASCADE"), index=True, nullable=False)
    role: Mapped[str] = mapped_column(String(20), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    chart_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    action_data: Mapped[dict | None] = mapped_column(JSON, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    conversation: Mapped[AIConversation] = relationship(back_populates="messages")


class NoSpendChallenge(Base):
    __tablename__ = "no_spend_challenges"
    __table_args__ = (
        CheckConstraint("duration_days IN (3, 7, 14)", name="ck_no_spend_challenge_duration"),
        CheckConstraint("status IN ('active', 'completed', 'cancelled')", name="ck_no_spend_challenge_status"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False)
    duration_days: Mapped[int] = mapped_column(nullable=False)
    category: Mapped[str | None] = mapped_column(String(100), nullable=True)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="active", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    owner: Mapped[User] = relationship(back_populates="no_spend_challenges")
    check_ins: Mapped[list["NoSpendCheckIn"]] = relationship(back_populates="challenge", cascade="all, delete-orphan", passive_deletes=True, order_by="NoSpendCheckIn.checkin_date")


class NoSpendCheckIn(Base):
    __tablename__ = "no_spend_check_ins"
    __table_args__ = (
        UniqueConstraint("challenge_id", "checkin_date", name="uq_no_spend_checkin_day"),
        CheckConstraint("result IN ('no_spend', 'spent')", name="ck_no_spend_checkin_result"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    challenge_id: Mapped[int] = mapped_column(ForeignKey("no_spend_challenges.id", ondelete="CASCADE"), index=True, nullable=False)
    checkin_date: Mapped[date] = mapped_column(Date, nullable=False)
    result: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    challenge: Mapped[NoSpendChallenge] = relationship(back_populates="check_ins")
