from datetime import date

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select

from backend.app.api.dependencies import CurrentUser, DatabaseSession
from backend.app.models import Expense
from backend.app.schemas import CategoryDistributionResponse, ExpenseCreate, ExpenseResponse, ExpenseUpdate


router = APIRouter(prefix="/expenses", tags=["Expenses"])


@router.get("/category-distribution", response_model=CategoryDistributionResponse)
async def category_distribution(
    db: DatabaseSession,
    current_user: CurrentUser,
    start_date: date,
    end_date: date,
) -> CategoryDistributionResponse:
    if start_date > end_date:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="start_date must be on or before end_date")

    statement = (
        select(Expense.category, func.sum(Expense.amount), func.count(Expense.id))
        .where(Expense.user_id == current_user.id, Expense.date >= start_date, Expense.date <= end_date)
        .group_by(Expense.category)
        .order_by(func.sum(Expense.amount).desc())
    )
    rows = (await db.execute(statement)).all()
    categories = [{"category": name, "amount": amount, "entry_count": count} for name, amount, count in rows]
    total = sum((row["amount"] for row in categories), start=0)
    return CategoryDistributionResponse(start_date=start_date, end_date=end_date, total=total, categories=categories)


async def find_owned_expense(expense_id: int, user_id: int, db: DatabaseSession) -> Expense:
    expense = await db.scalar(select(Expense).where(Expense.id == expense_id, Expense.user_id == user_id))
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    return expense


@router.post("", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_expense(payload: ExpenseCreate, db: DatabaseSession, current_user: CurrentUser):
    expense = Expense(**payload.model_dump(), user_id=current_user.id)
    db.add(expense)
    await db.commit()
    await db.refresh(expense)
    return expense


@router.get("", response_model=list[ExpenseResponse])
async def list_expenses(
    db: DatabaseSession,
    current_user: CurrentUser,
    category: str | None = Query(default=None, min_length=1, max_length=100),
    start_date: date | None = None,
    end_date: date | None = None,
    limit: int = Query(default=20, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="start_date must be on or before end_date")

    statement = select(Expense).where(Expense.user_id == current_user.id)
    if category:
        statement = statement.where(Expense.category == category)
    if start_date:
        statement = statement.where(Expense.date >= start_date)
    if end_date:
        statement = statement.where(Expense.date <= end_date)
    statement = statement.order_by(Expense.date.desc(), Expense.id.desc()).limit(limit).offset(offset)
    result = await db.scalars(statement)
    return list(result.all())


@router.get("/{expense_id}", response_model=ExpenseResponse)
async def get_expense(expense_id: int, db: DatabaseSession, current_user: CurrentUser):
    return await find_owned_expense(expense_id, current_user.id, db)


@router.patch("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(expense_id: int, payload: ExpenseUpdate, db: DatabaseSession, current_user: CurrentUser):
    expense = await find_owned_expense(expense_id, current_user.id, db)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(expense, field, value)
    await db.commit()
    await db.refresh(expense)
    return expense


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(expense_id: int, db: DatabaseSession, current_user: CurrentUser):
    expense = await find_owned_expense(expense_id, current_user.id, db)
    await db.delete(expense)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
