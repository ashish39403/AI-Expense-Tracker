import { useState } from "react";
import { Bot, MessageSquarePlus, Sparkles, Trash2, X } from "lucide-react";
import { toast } from "sonner";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { AICoachChat } from "./ai-coach-chat";
import type { AIConversationSummary } from "./api";
import type { ExpenseCoachChatState } from "./use-ai-coach-chat";

type AICoachWidgetProps = { chat: ExpenseCoachChatState; email: string };

export function AICoachWidget({ chat, email }: AICoachWidgetProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [conversationToDelete, setConversationToDelete] = useState<AIConversationSummary | null>(null);

  async function confirmDeleteConversation() {
    if (!conversationToDelete) return;
    try {
      await chat.deleteConversation(conversationToDelete.id);
      toast.success("Conversation deleted.");
      setConversationToDelete(null);
    } catch (deleteError) {
      toast.error(deleteError instanceof Error ? deleteError.message : "Couldn't delete this conversation.");
    }
  }

  return (
    <>
      <Dialog open={isOpen} onOpenChange={setIsOpen}>
        <div className="ai-widget-launcher-wrap">
          <DialogTrigger asChild>
            <Button className="ai-widget-launcher" aria-label="Open Moneva expense coach">
              <span className="ai-widget-launcher-orb"><Sparkles aria-hidden="true" /></span>
              <span>Ask your coach</span>
            </Button>
          </DialogTrigger>
        </div>
        <DialogContent className="ai-widget-dialog" showCloseButton={false}>
          <header className="ai-widget-header">
            <div className="ai-widget-identity">
              <span className="ai-widget-mark"><Bot aria-hidden="true" /></span>
              <DialogHeader className="ai-widget-title-group">
                <DialogTitle>Expense coach</DialogTitle>
                <DialogDescription>Answers based on your records</DialogDescription>
              </DialogHeader>
            </div>
            <div className="ai-widget-header-actions">
              <Badge variant="secondary" className="ai-readonly-badge"><span className="ai-readonly-dot" />Read-only</Badge>
              {chat.conversations.length > 0 && (
                <select
                  className="ai-conversation-select"
                  aria-label="Choose a saved conversation"
                  value={chat.conversationId ?? ""}
                  disabled={chat.isSending || chat.isLoadingHistory || chat.isDeletingConversation}
                  onChange={(event) => {
                    const selectedId = Number(event.target.value);
                    if (selectedId) void chat.openConversation(selectedId);
                    else chat.startNewChat();
                  }}
                >
                  <option value="">New chat</option>
                  {chat.conversations.map((conversation) => (
                    <option key={conversation.id} value={conversation.id}>{conversation.title}</option>
                  ))}
                </select>
              )}
              {chat.conversationId !== null && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  className="ai-delete-chat-button"
                  onClick={() => setConversationToDelete(chat.conversations.find((item) => item.id === chat.conversationId) ?? null)}
                  disabled={chat.isSending || chat.isLoadingHistory || chat.isDeletingConversation}
                  aria-label="Delete this conversation"
                  title="Delete conversation"
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              )}
              <Button variant="ghost" size="icon-sm" onClick={chat.startNewChat} disabled={chat.isSending || chat.isLoadingHistory || chat.isDeletingConversation} aria-label="Start a new chat" title="New chat"><MessageSquarePlus aria-hidden="true" /></Button>
              <DialogClose asChild><Button variant="ghost" size="icon-sm" aria-label="Close expense coach"><X aria-hidden="true" /></Button></DialogClose>
            </div>
          </header>
          <div className="ai-widget-chat-shell">
            <AICoachChat chat={chat} email={email} layout="widget" />
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog
        open={conversationToDelete !== null}
        onOpenChange={(open) => {
          if (!open && !chat.isDeletingConversation) setConversationToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this conversation?</AlertDialogTitle>
            <AlertDialogDescription>
              {`\"${conversationToDelete?.title ?? "This conversation"}\" and all of its messages will be permanently deleted from your account.`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={chat.isDeletingConversation}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={chat.isDeletingConversation}
              onClick={(event) => {
                event.preventDefault();
                void confirmDeleteConversation();
              }}
            >
              {chat.isDeletingConversation ? "Deleting..." : "Delete conversation"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
