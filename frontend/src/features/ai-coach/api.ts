import { apiRequest } from "@/lib/api-client";

export type AIChatResponse = { conversation_id: number; answer: string };
export type AIConversationSummary = { id: number; title: string; created_at: string; updated_at: string };
export type AIConversationDetail = AIConversationSummary & { messages: { id: number; role: "user" | "assistant"; content: string; created_at: string }[] };

export const aiCoachApi = {
  chat(token: string, message: string, conversationId: number | null) {
    return apiRequest<AIChatResponse>("/ai/chat", { method: "POST", body: JSON.stringify({ message, conversation_id: conversationId }) }, token);
  },
  listConversations(token: string) {
    return apiRequest<AIConversationSummary[]>("/ai/conversations", {}, token);
  },
  getConversation(token: string, conversationId: number) {
    return apiRequest<AIConversationDetail>(`/ai/conversations/${conversationId}`, {}, token);
  },
  deleteConversation(token: string, conversationId: number) {
    return apiRequest<void>(`/ai/conversations/${conversationId}`, { method: "DELETE" }, token);
  },
};
