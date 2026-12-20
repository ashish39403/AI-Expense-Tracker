import { apiRequest } from "@/lib/api-client";

export type AIChartData = {
  start_date: string;
  end_date: string;
  total_spent: string;
  by_category: { category: string; total_spent: string; expense_count: number }[];
};
export type AIExpenseActionData = {
  type: "delete_expense";
  status: "pending" | "confirmed" | "cancelled" | "expired" | "unavailable";
  expires_at: string;
  expense: { id: number; amount: string; category: string; description: string; date: string };
};
export type AIChatResponse = { conversation_id: number; message_id: number; answer: string; chart_data: AIChartData | null; action_data: AIExpenseActionData | null; expenses_changed: boolean };
export type AIConversationSummary = { id: number; title: string; created_at: string; updated_at: string };
export type AIConversationDetail = AIConversationSummary & { messages: { id: number; role: "user" | "assistant"; content: string; chart_data: AIChartData | null; action_data: AIExpenseActionData | null; created_at: string }[] };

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
  confirmExpenseDeletion(token: string, conversationId: number, messageId: number) {
    return apiRequest<{ action_data: AIExpenseActionData }>(`/ai/conversations/${conversationId}/messages/${messageId}/confirm-delete`, { method: "POST" }, token);
  },
  cancelExpenseDeletion(token: string, conversationId: number, messageId: number) {
    return apiRequest<{ action_data: AIExpenseActionData }>(`/ai/conversations/${conversationId}/messages/${messageId}/cancel-delete`, { method: "POST" }, token);
  },
};
