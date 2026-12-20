import { lazy, Suspense, type FormEvent, type KeyboardEvent } from "react";
import { Bot, ChartNoAxesCombined, RotateCcw, Send, Sparkles } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { InputGroup, InputGroupButton, InputGroupTextarea } from "@/components/ui/input-group";
import { Message, MessageAvatar, MessageContent, MessageFooter, MessageHeader } from "@/components/ui/message";
import { MessageScroller, MessageScrollerButton, MessageScrollerContent, MessageScrollerItem, MessageScrollerProvider, MessageScrollerViewport } from "@/components/ui/message-scroller";
import type { ExpenseCoachChatState } from "./use-ai-coach-chat";

const ExpenseChatChart = lazy(() => import("./expense-chat-chart").then((module) => ({ default: module.ExpenseChatChart })));

const AssistantMarkdown = lazy(() => import("./assistant-markdown").then((module) => ({ default: module.AssistantMarkdown })));

type AICoachChatProps = { chat: ExpenseCoachChatState; email: string; layout: "page" | "widget" };

const suggestions = [
  { label: "This month's spending", message: "How much have I spent this month, and which categories are highest?", icon: Sparkles },
  { label: "Compare with last month", message: "Compare my spending this month with last month.", icon: RotateCcw },
  { label: "Biggest category", message: "Which category did I spend the most on recently?", icon: ChartNoAxesCombined },
  { label: "Recent patterns", message: "What patterns do you notice in my recent expenses?", icon: Bot },
];

export function AICoachChat({ chat, email, layout }: AICoachChatProps) {
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void chat.sendMessage(chat.draft);
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void chat.sendMessage(chat.draft);
    }
  }

  const friendlyName = email.split("@")[0]?.split(/[._-]/)[0] || "there";

  return (
    <div className={`ai-chat-body ai-chat-body--${layout}`}>
      {chat.isLoadingHistory ? (
        <div className="ai-history-loading" role="status" aria-live="polite">
          <span className="ai-history-spinner" aria-hidden="true" />
          <span>Loading conversation…</span>
        </div>
      ) : chat.messages.length === 0 ? (
        <div className={`ai-welcome-state${layout === "widget" ? " ai-welcome-state--widget" : ""}`}>
          <div className="ai-orb-wrap" aria-hidden="true"><div className="ai-orb"><Sparkles /></div></div>
          <p className="ai-welcome-kicker"><span className="ai-live-dot" />Your account is connected</p>
          <h2>Hi {friendlyName}, what would you like to understand?</h2>
          <p className="ai-welcome-description">I can summarize and compare your actual expenses. Start with one of these, or ask in your own words.</p>
          <div className="ai-suggestions" aria-label="Suggested questions">
            {suggestions.map(({ label, message, icon: Icon }) => (
              <Button key={label} variant="outline" className="ai-suggestion" onClick={() => void chat.sendMessage(message)} disabled={chat.isSending || chat.isLoadingHistory}>
                <span className="ai-suggestion-icon" aria-hidden="true"><Icon /></span>{label}
              </Button>
            ))}
          </div>
        </div>
      ) : (
        <MessageScrollerProvider autoScroll>
          <MessageScroller className="ai-message-scroller" aria-label="Conversation">
            <MessageScrollerViewport>
              <MessageScrollerContent className="ai-message-list">
                {chat.messages.map((message, index) => (
                  <MessageScrollerItem key={message.id} messageId={message.id} scrollAnchor={message.role === "user"}>
                    <Message align={message.role === "user" ? "end" : "start"} className="ai-message-row">
                      <MessageAvatar className={message.role === "assistant" ? "ai-message-avatar ai-message-avatar--assistant" : "ai-message-avatar ai-message-avatar--user"}>
                        <Avatar><AvatarFallback>{message.role === "assistant" ? <Sparkles aria-hidden="true" /> : email.slice(0, 1).toUpperCase()}</AvatarFallback></Avatar>
                      </MessageAvatar>
                      <MessageContent className="ai-message-content">
                        <MessageHeader>{message.role === "assistant" ? "Moneva Coach" : "You"}</MessageHeader>
                        <Bubble variant={message.role === "assistant" ? "tinted" : "secondary"} align={message.role === "user" ? "end" : "start"} className="ai-message-bubble">
                          <BubbleContent className={message.role === "assistant" ? "ai-markdown-content" : "whitespace-pre-wrap"}>
                            {message.role === "assistant" ? (
                              <Suspense fallback={<span className="whitespace-pre-wrap">{message.text}</span>}>
                                <AssistantMarkdown content={message.text} />
                              </Suspense>
                            ) : message.text}
                          </BubbleContent>
                        </Bubble>
                        {message.role === "assistant" && message.chartData && (
                          <Suspense fallback={<div className="ai-expense-chart-loading" role="status">Loading chart…</div>}>
                            <ExpenseChatChart data={message.chartData} />
                          </Suspense>
                        )}
                        {index === chat.messages.length - 1 && message.role === "assistant" && <MessageFooter>Based on your expense records</MessageFooter>}
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                ))}
                {chat.isSending && (
                  <MessageScrollerItem messageId="assistant-thinking">
                    <Message align="start" className="ai-message-row">
                      <MessageAvatar className="ai-message-avatar ai-message-avatar--assistant"><Avatar><AvatarFallback><Sparkles aria-hidden="true" /></AvatarFallback></Avatar></MessageAvatar>
                      <MessageContent className="ai-message-content"><MessageHeader>Moneva Coach</MessageHeader><Bubble variant="tinted" className="ai-message-bubble"><BubbleContent><span className="ai-thinking"><span /><span /><span /></span><span className="sr-only">Checking your expense records</span></BubbleContent></Bubble></MessageContent>
                    </Message>
                  </MessageScrollerItem>
                )}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}

      {chat.error && <Alert variant="destructive" className="ai-chat-error"><AlertTitle>Couldn't get an answer</AlertTitle><AlertDescription>{chat.error}</AlertDescription></Alert>}

      <form className="ai-chat-composer" onSubmit={handleSubmit}>
        <InputGroup className="ai-input-group">
          <InputGroupTextarea value={chat.draft} onChange={(event) => chat.setDraft(event.target.value)} onKeyDown={handleKeyDown} maxLength={1200} rows={1} placeholder={chat.isLoadingHistory ? "Loading saved conversation..." : "Ask about your expenses..."} aria-label="Ask your expense coach" disabled={chat.isSending || chat.isLoadingHistory} />
          <InputGroupButton className="ai-send-button" type="submit" variant="default" size="icon-sm" disabled={!chat.draft.trim() || chat.isSending || chat.isLoadingHistory} aria-label="Send question">
            <Send aria-hidden="true" />
          </InputGroupButton>
        </InputGroup>
        <div className="ai-composer-meta"><span>Enter to send · Shift+Enter for a new line</span><span>{chat.draft.length}/1200</span></div>
        <p className="ai-coach-scope">The coach can read and summarize your expenses. It can't change them.</p>
      </form>
    </div>
  );
}
