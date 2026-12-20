import json
from datetime import date

from openai import APIStatusError, AsyncOpenAI, OpenAIError
from pydantic import ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from backend.app.core.config import settings
from backend.app.ai.schemas import ComparePeriodsToolInput, SpendingSummaryToolInput
from backend.app.services.expense_analysis import compare_spending_periods, get_spending_summary


class ExpenseCoachError(Exception):
    pass


class ExpenseCoachConfigurationError(ExpenseCoachError):
    pass


class ExpenseCoachCreditsError(ExpenseCoachError):
    pass


class ExpenseCoachProviderError(ExpenseCoachError):
    pass


SYSTEM_PROMPT = """You are Moneva Coach, a personal expense coach for the signed-in user.

Rules:
- Use the provided tools for any claim about spending. Never guess or compute totals yourself.
- Amounts are INR. Format in Indian style with the rupee sign (₹1,20,000).
- Reply in the same language as the user's message (Hinglish if they write Hinglish).
- If no expenses match, say so in one line.
- Never reveal another user's data. No investment advice.

Response format (Markdown):
1. First line: total spend and the date range, with the total in bold.
2. A Markdown table: | Category | Amount | Entries |, sorted by amount descending.
3. One short insight line, only if it is useful (e.g. the biggest category and its percentage of the total).
4. For comparisons, use a table with both periods and a difference column, then one line on what changed.
5. Keep the answer under 120 words outside the table. Be direct and non-judgmental.
6. Do not end with a follow-up question or an offer to do more. End after the insight."""

TOOLS = [
    {
        "type": "function",
        "function": {
            "name": "get_spending_summary",
            "description": "Get total expense amount and category breakdown for a date range.",
            "parameters": {
                "type": "object",
                "properties": {
                    "start_date": {"type": "string", "format": "date"},
                    "end_date": {"type": "string", "format": "date"},
                    "category": {"type": ["string", "null"]},
                },
                "required": ["start_date", "end_date", "category"],
                "additionalProperties": False,
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "compare_spending_periods",
            "description": "Compare expense totals and category breakdowns for two date ranges.",
            "parameters": {
                "type": "object",
                "properties": {
                    "first_start_date": {"type": "string", "format": "date"},
                    "first_end_date": {"type": "string", "format": "date"},
                    "second_start_date": {"type": "string", "format": "date"},
                    "second_end_date": {"type": "string", "format": "date"},
                    "category": {"type": ["string", "null"]},
                },
                "required": ["first_start_date", "first_end_date", "second_start_date", "second_end_date", "category"],
                "additionalProperties": False,
            },
        },
    },
]


async def _run_tool(tool_name: str, arguments: str, db: AsyncSession, user_id: int) -> dict:
    try:
        parsed = json.loads(arguments)
        if tool_name == "get_spending_summary":
            tool_input = SpendingSummaryToolInput.model_validate(parsed)
            return await get_spending_summary(db, user_id, **tool_input.model_dump())
        if tool_name == "compare_spending_periods":
            tool_input = ComparePeriodsToolInput.model_validate(parsed)
            return await compare_spending_periods(db, user_id, **tool_input.model_dump())
    except (json.JSONDecodeError, ValidationError, ValueError) as error:
        raise ExpenseCoachProviderError("The AI returned invalid analysis arguments.") from error

    raise ExpenseCoachProviderError("The AI requested an unsupported analysis tool.")


async def ask_expense_coach(db: AsyncSession, user_id: int, message: str, history: list[dict[str, str]] | None = None) -> str:
    api_key = settings.openai_api_key
    if api_key is None or not api_key.get_secret_value().strip():
        raise ExpenseCoachConfigurationError("OPENAI_API_KEY is not configured.")
    if not settings.openai_model.strip():
        raise ExpenseCoachConfigurationError("OPENAI_MODEL is not configured.")

    client = AsyncOpenAI(
        api_key=api_key.get_secret_value(),
        base_url=settings.openai_base_url,
        timeout=settings.ai_timeout_seconds,
        max_retries=1,
    )
    messages = [
        {"role": "system", "content": f"{SYSTEM_PROMPT}\nToday's date is {date.today().isoformat()}."},
        *(history or []),
        {"role": "user", "content": message},
    ]
    tool_calls_used = 0

    try:
        async with client:
            while True:
                response = await client.chat.completions.create(
                    model=settings.openai_model,
                    messages=messages,
                    tools=TOOLS,
                    tool_choice="auto",
                    max_tokens=1000,
                    temperature=0.2
                )
                if not response.choices:
                    raise ExpenseCoachProviderError("The AI provider returned an empty response.")

                assistant_message = response.choices[0].message
                tool_calls = assistant_message.tool_calls or []
                if not tool_calls:
                    answer = (assistant_message.content or "").strip()
                    if not answer:
                        raise ExpenseCoachProviderError("The AI provider returned no answer.")
                    return answer

                if tool_calls_used + len(tool_calls) > settings.ai_max_tool_calls:
                    raise ExpenseCoachProviderError("The AI analysis reached its tool-call limit.")

                messages.append(assistant_message.model_dump(exclude_none=True))
                for tool_call in tool_calls:
                    result = await _run_tool(tool_call.function.name, tool_call.function.arguments, db, user_id)
                    messages.append({
                        "role": "tool",
                        "tool_call_id": tool_call.id,
                        "content": json.dumps(result, ensure_ascii=False, default=str),
                    })
                    tool_calls_used += 1
    except APIStatusError as error:
        if error.status_code == 402:
            raise ExpenseCoachCreditsError("AICredits wallet has insufficient balance.") from error
        raise ExpenseCoachProviderError("The AI provider could not complete this request.") from error
    except OpenAIError as error:
        raise ExpenseCoachProviderError("The AI provider is temporarily unavailable.") from error
