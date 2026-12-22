import { useEffect, useState } from "react";

import { ApiError } from "@/lib/api-client";
import { aiCoachApi, type AIChartData, type AIConversationSummary, type AIExpenseActionData } from "./api";

export type CoachMessage = { id: string; role: "user" | "assistant"; text: string; chartData?: AIChartData | null; actionData?: AIExpenseActionData | null };

export type ExpenseCoachChatState = {
  messages: CoachMessage[];
  conversations: AIConversationSummary[];
  conversationId: number | null;
  draft: string;
  error: string | null;
  isSending: boolean;
  isLoadingHistory: boolean;
  isDeletingConversation: boolean;
  expenseChangeVersion: number;
  resolvingActionId: number | null;
  setDraft: (value: string) => void;
  sendMessage: (value: string) => Promise<void>;
  startNewChat: () => void;
  openConversation: (id: number) => Promise<void>;
  deleteConversation: (id: number) => Promise<void>;
  resolveExpenseDeletion: (messageId: number, resolution: "confirm" | "cancel") => Promise<void>;
};

function createPendingMessageId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }

  return `pending-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function useAICoachChat(token: string, onSessionExpired: () => void): ExpenseCoachChatState {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [conversations, setConversations] = useState<AIConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);
  const [expenseChangeVersion, setExpenseChangeVersion] = useState(0);
  const [resolvingActionId, setResolvingActionId] = useState<number | null>(null);

  useEffect(() => {
    let isCurrent = true;
    async function restoreLatestConversation() {
      try {
        const list = await aiCoachApi.listConversations(token);
        if (!isCurrent) return;
        setConversations(list);
        if (list.length > 0) {
          const latest = await aiCoachApi.getConversation(token, list[0].id);
          if (!isCurrent) return;
          setConversationId(latest.id);
          setMessages(latest.messages.map((item) => ({ id: String(item.id), role: item.role, text: item.content, chartData: item.chart_data, actionData: item.action_data })));
        }
      } catch (loadError) {
        if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
        else if (isCurrent) setError(loadError instanceof Error ? loadError.message : "Couldn't load chat history.");
      } finally {
        if (isCurrent) setIsLoadingHistory(false);
      }
    }
    void restoreLatestConversation();
    return () => { isCurrent = false; };
  }, [token, onSessionExpired]);

  async function openConversation(id: number) {
    if (isSending || isDeletingConversation) return;
    setError(null);
    setIsLoadingHistory(true);
    try {
      const detail = await aiCoachApi.getConversation(token, id);
      setConversationId(detail.id);
      setMessages(detail.messages.map((item) => ({ id: String(item.id), role: item.role, text: item.content, chartData: item.chart_data, actionData: item.action_data })));
    } catch (loadError) {
      if (loadError instanceof ApiError && loadError.status === 401) onSessionExpired();
      else setError(loadError instanceof Error ? loadError.message : "Couldn't load this conversation.");
    } finally {
      setIsLoadingHistory(false);
    }
  }

  async function sendMessage(value: string) {
    const message = value.trim();
    if (!message || isSending || isLoadingHistory || isDeletingConversation) return;
    setError(null);
    setDraft("");
    const pendingMessageId = createPendingMessageId();
    setMessages((current) => [...current, { id: pendingMessageId, role: "user", text: message }]);
    setIsSending(true);
    try {
      const response = await aiCoachApi.chat(token, message, conversationId);
      setConversationId(response.conversation_id);
      setMessages((current) => [...current, { id: String(response.message_id), role: "assistant", text: response.answer, chartData: response.chart_data, actionData: response.action_data }]);
      if (response.expenses_changed) setExpenseChangeVersion((value) => value + 1);
      void aiCoachApi.listConversations(token).then(setConversations).catch((historyError) => {
        if (historyError instanceof ApiError && historyError.status === 401) onSessionExpired();
      });
    } catch (requestError) {
      setMessages((current) => current.filter((item) => item.id !== pendingMessageId));
      if (requestError instanceof ApiError && requestError.status === 401) onSessionExpired();
      else {
        setDraft(message);
        setError(requestError instanceof Error ? requestError.message : "The expense coach couldn't answer right now.");
      }
    } finally {
      setIsSending(false);
    }
  }

  function startNewChat() {
    if (isSending || isLoadingHistory || isDeletingConversation) return;
    setConversationId(null);
    setMessages([]);
    setDraft("");
    setError(null);
  }

  async function deleteConversation(id: number) {
    if (isSending || isLoadingHistory || isDeletingConversation) return;
    setIsDeletingConversation(true);
    setError(null);
    try {
      await aiCoachApi.deleteConversation(token, id);
      setConversations((current) => current.filter((conversation) => conversation.id !== id));
      if (conversationId === id) {
        setConversationId(null);
        setMessages([]);
        setDraft("");
      }
    } catch (deleteError) {
      if (deleteError instanceof ApiError && deleteError.status === 401) onSessionExpired();
      throw deleteError;
    } finally {
      setIsDeletingConversation(false);
    }
  }

  async function resolveExpenseDeletion(messageId: number, resolution: "confirm" | "cancel") {
    if (!conversationId || resolvingActionId !== null) return;
    setResolvingActionId(messageId);
    setError(null);
    try {
      const result = resolution === "confirm"
        ? await aiCoachApi.confirmExpenseDeletion(token, conversationId, messageId)
        : await aiCoachApi.cancelExpenseDeletion(token, conversationId, messageId);
      setMessages((current) => current.map((item) => item.id === String(messageId) ? { ...item, actionData: result.action_data } : item));
      if (result.action_data.status === "confirmed") setExpenseChangeVersion((value) => value + 1);
    } catch (actionError) {
      if (actionError instanceof ApiError && (actionError.status === 404 || actionError.status === 410)) {
        const status = actionError.status === 410 ? "expired" : "unavailable";
        setMessages((current) => current.map((item) => item.id === String(messageId) && item.actionData ? { ...item, actionData: { ...item.actionData, status } } : item));
      }
      if (actionError instanceof ApiError && actionError.status === 401) onSessionExpired();
      setError(actionError instanceof Error ? actionError.message : "Couldn't resolve this expense action.");
    } finally {
      setResolvingActionId(null);
    }
  }

  return { messages, conversations, conversationId, draft, error, isSending, isLoadingHistory, isDeletingConversation, expenseChangeVersion, resolvingActionId, setDraft, sendMessage, startNewChat, openConversation, deleteConversation, resolveExpenseDeletion };
}
