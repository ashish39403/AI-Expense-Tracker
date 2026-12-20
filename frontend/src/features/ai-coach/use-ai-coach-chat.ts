import { useEffect, useState } from "react";

import { ApiError } from "@/lib/api-client";
import { aiCoachApi, type AIChartData, type AIConversationSummary } from "./api";

export type CoachMessage = { id: string; role: "user" | "assistant"; text: string; chartData?: AIChartData | null };

export type ExpenseCoachChatState = {
  messages: CoachMessage[];
  conversations: AIConversationSummary[];
  conversationId: number | null;
  draft: string;
  error: string | null;
  isSending: boolean;
  isLoadingHistory: boolean;
  isDeletingConversation: boolean;
  setDraft: (value: string) => void;
  sendMessage: (value: string) => Promise<void>;
  startNewChat: () => void;
  openConversation: (id: number) => Promise<void>;
  deleteConversation: (id: number) => Promise<void>;
};

export function useAICoachChat(token: string, onSessionExpired: () => void): ExpenseCoachChatState {
  const [messages, setMessages] = useState<CoachMessage[]>([]);
  const [conversations, setConversations] = useState<AIConversationSummary[]>([]);
  const [conversationId, setConversationId] = useState<number | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isDeletingConversation, setIsDeletingConversation] = useState(false);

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
          setMessages(latest.messages.map((item) => ({ id: String(item.id), role: item.role, text: item.content })));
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
      setMessages(detail.messages.map((item) => ({ id: String(item.id), role: item.role, text: item.content, chartData: item.chart_data })));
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
    const pendingMessageId = crypto.randomUUID();
    setMessages((current) => [...current, { id: pendingMessageId, role: "user", text: message }]);
    setIsSending(true);
    try {
      const response = await aiCoachApi.chat(token, message, conversationId);
      setConversationId(response.conversation_id);
      setMessages((current) => [...current, { id: crypto.randomUUID(), role: "assistant", text: response.answer, chartData: response.chart_data }]);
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

  return { messages, conversations, conversationId, draft, error, isSending, isLoadingHistory, isDeletingConversation, setDraft, sendMessage, startNewChat, openConversation, deleteConversation };
}
