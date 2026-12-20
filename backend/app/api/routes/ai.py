from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import selectinload
from fastapi import APIRouter, HTTPException, Response, status

from backend.app.api.dependencies import CurrentUser, DatabaseSession
from backend.app.models import AIConversation, AIMessage
from backend.app.ai.schemas import AIActionResponse, AIConversationDetailResponse, AIConversationResponse, ChatRequest, ChatResponse
from backend.app.ai.expense_coach import (
    ExpenseCoachConfigurationError,
    ExpenseCoachCreditsError,
    ExpenseCoachProviderError,
    ask_expense_coach,
)
from backend.app.services.expenses import delete_user_expense


router = APIRouter(prefix="/ai", tags=["AI Expense Coach"])


@router.post("/chat", response_model=ChatResponse)
async def chat_with_expense_coach(payload: ChatRequest, db: DatabaseSession, current_user: CurrentUser) -> ChatResponse:
    conversation: AIConversation | None = None
    history: list[dict[str, str]] = []
    if payload.conversation_id is not None:
        conversation = await db.scalar(
            select(AIConversation)
            .where(AIConversation.id == payload.conversation_id, AIConversation.user_id == current_user.id)
        )
        if conversation is None:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
        previous_messages = (await db.scalars(
            select(AIMessage)
            .where(AIMessage.conversation_id == conversation.id)
            .order_by(AIMessage.created_at.desc(), AIMessage.id.desc())
            .limit(20)
        )).all()
        history = [{"role": item.role, "content": item.content} for item in reversed(previous_messages)]

    try:
        coach_response = await ask_expense_coach(db, current_user.id, payload.message, history)
    except ExpenseCoachConfigurationError as error:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(error)) from error
    except ExpenseCoachCreditsError as error:
        raise HTTPException(status_code=status.HTTP_402_PAYMENT_REQUIRED, detail=str(error)) from error
    except ExpenseCoachProviderError as error:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(error)) from error

    if conversation is None:
        conversation = AIConversation(user_id=current_user.id, title=payload.message[:120])
        db.add(conversation)
        await db.flush()

    assistant_message = AIMessage(conversation_id=conversation.id, role="assistant", content=coach_response.text, chart_data=coach_response.chart_data, action_data=coach_response.action_data)
    db.add_all([AIMessage(conversation_id=conversation.id, role="user", content=payload.message), assistant_message])
    await db.flush()
    conversation.updated_at = func.now()
    await db.commit()
    return ChatResponse(conversation_id=conversation.id, message_id=assistant_message.id, answer=coach_response.text, chart_data=coach_response.chart_data, action_data=coach_response.action_data, expenses_changed=coach_response.expenses_changed)


@router.get("/conversations", response_model=list[AIConversationResponse])
async def list_conversations(db: DatabaseSession, current_user: CurrentUser) -> list[AIConversation]:
    conversations = await db.scalars(
        select(AIConversation)
        .where(AIConversation.user_id == current_user.id)
        .order_by(AIConversation.updated_at.desc(), AIConversation.id.desc())
        .limit(50)
    )
    return list(conversations.all())


@router.get("/conversations/{conversation_id}", response_model=AIConversationDetailResponse)
async def get_conversation(conversation_id: int, db: DatabaseSession, current_user: CurrentUser) -> AIConversation:
    conversation = await db.scalar(
        select(AIConversation)
        .options(selectinload(AIConversation.messages))
        .where(AIConversation.id == conversation_id, AIConversation.user_id == current_user.id)
    )
    if conversation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")
    return conversation


async def resolve_delete_action(
    conversation_id: int,
    message_id: int,
    resolution: str,
    db: DatabaseSession,
    current_user: CurrentUser,
) -> AIActionResponse:
    message = await db.scalar(
        select(AIMessage)
        .join(AIConversation, AIConversation.id == AIMessage.conversation_id)
        .where(
            AIMessage.id == message_id,
            AIMessage.conversation_id == conversation_id,
            AIMessage.role == "assistant",
            AIConversation.user_id == current_user.id,
        )
    )
    if message is None or not message.action_data or message.action_data.get("type") != "delete_expense":
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Pending expense deletion not found.")

    action_data = dict(message.action_data)
    current_status = action_data.get("status")
    if current_status == resolution:
        return AIActionResponse(action_data=action_data)
    if current_status != "pending":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This deletion request has already been resolved.")

    expires_at = datetime.fromisoformat(action_data["expires_at"])
    if expires_at.tzinfo is None:
        expires_at = expires_at.replace(tzinfo=timezone.utc)
    if expires_at <= datetime.now(timezone.utc):
        action_data["status"] = "expired"
        message.action_data = action_data
        await db.commit()
        raise HTTPException(status_code=status.HTTP_410_GONE, detail="This deletion confirmation expired. Ask the coach to prepare it again.")

    if resolution == "confirmed":
        expense = await delete_user_expense(db, current_user.id, int(action_data["expense"]["id"]), commit=False)
        if expense is None:
            action_data["status"] = "unavailable"
            message.action_data = action_data
            await db.commit()
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="This expense no longer exists in your account.")

    action_data["status"] = resolution
    message.action_data = action_data
    await db.commit()
    return AIActionResponse(action_data=action_data)


@router.post("/conversations/{conversation_id}/messages/{message_id}/confirm-delete", response_model=AIActionResponse)
async def confirm_expense_deletion(conversation_id: int, message_id: int, db: DatabaseSession, current_user: CurrentUser) -> AIActionResponse:
    return await resolve_delete_action(conversation_id, message_id, "confirmed", db, current_user)


@router.post("/conversations/{conversation_id}/messages/{message_id}/cancel-delete", response_model=AIActionResponse)
async def cancel_expense_deletion(conversation_id: int, message_id: int, db: DatabaseSession, current_user: CurrentUser) -> AIActionResponse:
    return await resolve_delete_action(conversation_id, message_id, "cancelled", db, current_user)


@router.delete("/conversations/{conversation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_conversation(conversation_id: int, db: DatabaseSession, current_user: CurrentUser) -> Response:
    conversation = await db.scalar(
        select(AIConversation).where(
            AIConversation.id == conversation_id,
            AIConversation.user_id == current_user.id,
        )
    )
    if conversation is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Conversation not found.")

    await db.delete(conversation)
    await db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
