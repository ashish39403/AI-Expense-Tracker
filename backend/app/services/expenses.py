from datetime import date
from decimal import Decimal
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models import Expense
from backend.app.schemas import ExpenseCreate, ExpenseUpdate


async def get_user_expense(db: AsyncSession, user_id: int, expense_id: int) -> Expense | None:
    return await db.scalar(select(Expense).where(Expense.id == expense_id, Expense.user_id == user_id))


async def list_user_expenses(
    db: AsyncSession,
    user_id: int,
    category: str | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = 20,
    offset: int = 0,
) -> list[Expense]:
    statement = select(Expense).where(Expense.user_id == user_id)
    if category:
        statement = statement.where(Expense.category == category)
    if start_date:
        statement = statement.where(Expense.date >= start_date)
    if end_date:
        statement = statement.where(Expense.date <= end_date)
    statement = statement.order_by(Expense.date.desc(), Expense.id.desc()).limit(limit).offset(offset)
    return list((await db.scalars(statement)).all())


async def search_user_expenses(
    db: AsyncSession,
    user_id: int,
    category: str | None = None,
    amount: Decimal | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    description: str | None = None,
) -> list[Expense]:
    statement = select(Expense).where(Expense.user_id == user_id)
    if category:
        statement = statement.where(func.lower(Expense.category) == category.casefold())
    if amount is not None:
        statement = statement.where(Expense.amount == amount)
    if start_date:
        statement = statement.where(Expense.date >= start_date)
    if end_date:
        statement = statement.where(Expense.date <= end_date)
    if description:
        statement = statement.where(Expense.description.ilike(f"%{description}%"))
    statement = statement.order_by(Expense.date.desc(), Expense.id.desc()).limit(10)
    return list((await db.scalars(statement)).all())


async def create_user_expense(
    db: AsyncSession,
    user_id: int,
    payload: ExpenseCreate,
    *,
    commit: bool = True,
) -> Expense:
    expense = Expense(**payload.model_dump(), user_id=user_id)
    db.add(expense)
    if commit:
        await db.commit()
        await db.refresh(expense)
    else:
        await db.flush()
    return expense


async def update_user_expense(
    db: AsyncSession,
    user_id: int,
    expense_id: int,
    payload: ExpenseUpdate,
    *,
    commit: bool = True,
) -> Expense | None:
    expense = await get_user_expense(db, user_id, expense_id)
    if expense is None:
        return None
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(expense, field, value)
    if commit:
        await db.commit()
        await db.refresh(expense)
    else:
        await db.flush()
    return expense


async def delete_user_expense(
    db: AsyncSession,
    user_id: int,
    expense_id: int,
    *,
    commit: bool = True,
) -> Expense | None:
    expense = await get_user_expense(db, user_id, expense_id)
    if expense is None:
        return None
    await db.delete(expense)
    if commit:
        await db.commit()
    else:
        await db.flush()
    return expense
