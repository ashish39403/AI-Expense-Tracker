from datetime import date
from decimal import Decimal

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.models import Expense


async def get_spending_summary(
    db: AsyncSession,
    user_id: int,
    start_date: date,
    end_date: date,
    category: str | None = None,
) -> dict:
    filters = [Expense.user_id == user_id, Expense.date >= start_date, Expense.date <= end_date]
    if category:
        filters.append(func.lower(Expense.category) == category.strip().lower())

    total = await db.scalar(select(func.coalesce(func.sum(Expense.amount), 0)).where(*filters))
    count = await db.scalar(select(func.count(Expense.id)).where(*filters))
    breakdown_query = (
        select(Expense.category, func.sum(Expense.amount), func.count(Expense.id))
        .where(*filters)
        .group_by(Expense.category)
        .order_by(func.sum(Expense.amount).desc())
    )
    breakdown_rows = (await db.execute(breakdown_query)).all()

    return {
        "start_date": start_date.isoformat(),
        "end_date": end_date.isoformat(),
        "category_filter": category,
        "total_spent": f"{Decimal(total):.2f}",
        "expense_count": count or 0,
        "by_category": [
            {"category": name, "total_spent": f"{Decimal(amount):.2f}", "expense_count": row_count}
            for name, amount, row_count in breakdown_rows
        ],
    }


async def compare_spending_periods(
    db: AsyncSession,
    user_id: int,
    first_start_date: date,
    first_end_date: date,
    second_start_date: date,
    second_end_date: date,
    category: str | None = None,
) -> dict:
    first = await get_spending_summary(db, user_id, first_start_date, first_end_date, category)
    second = await get_spending_summary(db, user_id, second_start_date, second_end_date, category)
    difference = Decimal(second["total_spent"]) - Decimal(first["total_spent"])

    return {
        "first_period": first,
        "second_period": second,
        "difference_second_minus_first": f"{difference:.2f}",
    }
