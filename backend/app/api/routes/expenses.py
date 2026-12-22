from datetime import date

from fastapi import APIRouter, HTTPException, Query, Response, status
from sqlalchemy import func, select

from backend.app.api.dependencies import CurrentUser, DatabaseSession
from backend.app.models import Expense
from backend.app.schemas import CategoryDistributionResponse, ExpenseCalendarResponse, ExpenseCreate, ExpenseResponse, ExpenseUpdate
from backend.app.services.expenses import create_user_expense, delete_user_expense, get_user_expense, list_user_expenses, update_user_expense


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


@router.get("/calendar", response_model=ExpenseCalendarResponse)
async def expense_calendar(
    db: DatabaseSession,
    current_user: CurrentUser,
    start_date: date,
    end_date: date,
) -> ExpenseCalendarResponse:
    if start_date > end_date or (end_date - start_date).days > 31:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT, detail="Choose a date range of at most 32 calendar days.")

    statement = (
        select(Expense.date, func.sum(Expense.amount), func.count(Expense.id))
        .where(Expense.user_id == current_user.id, Expense.date >= start_date, Expense.date <= end_date)
        .group_by(Expense.date)
        .order_by(Expense.date)
    )
    rows = (await db.execute(statement)).all()
    days = [{"date": day, "total": total, "expense_count": count} for day, total, count in rows]
    return ExpenseCalendarResponse(
        start_date=start_date,
        end_date=end_date,
        total=sum((row["total"] for row in days), start=0),
        expense_count=sum(row["expense_count"] for row in days),
        days=days,
    )


async def find_owned_expense(expense_id: int, user_id: int, db: DatabaseSession) -> Expense:
    expense = await get_user_expense(db, user_id, expense_id)
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    return expense


@router.post("", response_model=ExpenseResponse, status_code=status.HTTP_201_CREATED)
async def create_expense(payload: ExpenseCreate, db: DatabaseSession, current_user: CurrentUser):
    return await create_user_expense(db, current_user.id, payload)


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

    return await list_user_expenses(db, current_user.id, category, start_date, end_date, limit, offset)


@router.get("/{expense_id}", response_model=ExpenseResponse)
async def get_expense(expense_id: int, db: DatabaseSession, current_user: CurrentUser):
    return await find_owned_expense(expense_id, current_user.id, db)


@router.patch("/{expense_id}", response_model=ExpenseResponse)
async def update_expense(expense_id: int, payload: ExpenseUpdate, db: DatabaseSession, current_user: CurrentUser):
    expense = await update_user_expense(db, current_user.id, expense_id, payload)
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    return expense


@router.delete("/{expense_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_expense(expense_id: int, db: DatabaseSession, current_user: CurrentUser):
    expense = await delete_user_expense(db, current_user.id, expense_id)
    if expense is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Expense not found")
    return Response(status_code=status.HTTP_204_NO_CONTENT)
