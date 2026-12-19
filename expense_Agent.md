# Expense Coach Agent — HLD and LLD

> This document describes the AI expense coach in this app. It does not describe the full FastAPI or React application.

## 1. What we are building

The Expense Coach lets a signed-in user ask questions about their own expense history. It uses real records from the existing PostgreSQL database, explains the results in everyday language, and can offer simple ways to think about spending patterns.

Example questions:

- “How much did I spend on food this month?”
- “Which category was highest last month?”
- “Compare my spending this month with the previous month.”
- “What changed in my spending recently?”

The first version is **read-only**. It can analyze expenses, but it cannot add, edit, or delete them.

## 2. Decisions from our discussion

- Build a personal expense guide/coach for the authenticated user.
- Use the existing FastAPI, SQLAlchemy, and PostgreSQL backend.
- Call the model from the backend with the OpenAI Python SDK's async client, routed through AICredits.
- Keep `OPENAI_API_KEY`, `OPENAI_BASE_URL`, and `OPENAI_MODEL` in the project-root `.env`.
- Use AICredits' OpenAI-compatible Chat Completions endpoint and select a model that supports tool calling.
- Use the SDK directly for V1. LangChain is optional; it is not required for a small agent with a few tools.
- Do not add a vector database or RAG. Expense data is structured and should be queried with SQL.

The provider is AICredits. The current model is `anthropic/claude-haiku-5.5` and can be changed in `.env`. The app stores conversations and messages in PostgreSQL, scoped to their authenticated owner; recent messages are supplied as context for follow-up questions.

## 3. Tech stack

| Area | Choice | What it does |
| --- | --- | --- |
| API | Existing FastAPI | Receives authenticated chat requests. |
| Authentication | Existing bearer-token dependency | Identifies the signed-in user. |
| Data access | Existing SQLAlchemy async session | Reads that user's expense records and calculates summaries. |
| Agent/model client | OpenAI Python SDK async client | Sends the question and tool definitions to the selected model. |
| Model endpoint | AICredits OpenAI-compatible API | Routes the request using its base URL, key, and model identifier. |
| Data store | Existing PostgreSQL | Source of truth for expenses and owner-scoped AI conversations/messages. |
| Frontend | Existing React app | Sends the question and displays the answer and loading/error states. |

The SDK is configured with the AICredits API key, base URL, and model name. AICredits documents OpenAI-compatible Chat Completions and tool calls. Model IDs use a provider/model form, such as `anthropic/claude-haiku-5.5`; change this setting if you select another model. Tool-calling support still depends on the selected model.

## 4. High-level design (HLD)

```mermaid
flowchart LR
    U[Signed-in user] --> F[React chat UI]
    F -->|Bearer token + question| R[POST /ai/chat]
    R --> A[FastAPI auth dependency]
    A --> S[Expense Coach service]
    S -->|Question + safe tool definitions| L[AICredits model API]
    L -->|Tool call request| S
    S --> T[Read-only expense analysis tools]
    T --> Q[SQLAlchemy queries scoped to current user]
    Q --> DB[(PostgreSQL expenses)]
    T -->|Aggregated results| S
    S -->|Tool result + question| L
    L -->|Natural-language answer| S
    S --> R
    R --> F
```

### Main parts

1. **React chat UI** sends a question to the backend. It does not call the model provider directly.
2. **AI route** requires the same bearer-token authentication as the expense routes.
3. **Expense Coach service** runs the bounded model/tool loop and formats the answer.
4. **Read-only tools** calculate approved summaries using SQLAlchemy. They never accept a user ID from the model.
5. **PostgreSQL** remains the source of truth. The model only receives the small result needed to answer the question.

## 5. Low-level design (LLD)

### 5.1 Request flow

1. The user enters a question in the React chat UI.
2. React sends the question to `POST /ai/chat` with the user's bearer token.
3. FastAPI validates the token and obtains the trusted `current_user.id`.
4. The route passes the question, database session, and trusted user ID to the Expense Coach service.
5. The service sends the question and a small set of tool descriptions to the model.
6. The model can request a supported tool, such as a spending summary.
7. The backend validates the tool arguments, runs the matching SQLAlchemy query with `current_user.id`, and returns aggregate results to the model.
8. The model writes a plain-language answer using those results.
9. FastAPI returns the answer to React.

The model may choose a tool and its date/category arguments. It never chooses whose expenses to query: the backend always supplies the authenticated user's ID.

### 5.2 API contract

**Route:** `POST /ai/chat`  
**Authentication:** Required bearer token

Request:

```json
{
  "message": "How much did I spend on food this month?",
  "conversation_id": 12
}
```

`conversation_id` is optional; omit it to start a new saved conversation. The response includes the conversation ID and answer. `GET /ai/conversations` lists the current user's saved chats, and `GET /ai/conversations/{conversation_id}` loads one owned chat with its messages.

Response:

```json
{
  "conversation_id": 12,
  "answer": "You spent ₹4,200 on food this month."
}
```

The saved messages are returned by the conversation detail endpoint.

### 5.3 First read-only tools

| Tool | Purpose | Inputs the model may provide | Backend restriction |
| --- | --- | --- | --- |
| `get_spending_summary` | Sum spending over a date range; optionally group it by category. | Start date, end date, optional category/grouping. | Query always includes the authenticated user's ID. |
| `compare_spending_periods` | Compare totals or category totals for two date ranges. | Two date ranges, optional category. | Both queries always use the authenticated user's ID. |

These are application functions backed by normal, validated SQLAlchemy queries. They are not arbitrary SQL execution. The tools return compact values such as totals, category names, and date ranges—not the whole expense table.

### 5.4 Agent loop limits

For V1, keep each request bounded:

- Only expose the two read-only tools above.
- Limit the number of tool calls per question (proposed maximum: 3).
- Set a request timeout and a maximum answer length.
- Validate dates and categories before querying.
- Stop with a clear error if the model requests an unknown tool or invalid arguments.
- Do not let the model call signup, login, expense CRUD, or unrestricted database tools.

The model's answer should say when the account has no matching expenses or when the available records are insufficient. It should not invent totals or claim guaranteed financial results.

### 5.5 Code locations

These are the AI modules in the backend layout.

```text
backend/app/
├── api/
│   └── routes/
│       └── ai.py                 # Authenticated POST /ai/chat route
├── core/
│   └── config.py                 # Add AI provider settings
├── services/
│   ├── expense_coach.py          # Model/tool loop and answer creation
│   └── expense_analysis.py       # User-scoped SQLAlchemy summaries
└── schemas_ai.py                 # Chat request/response validation
```

The existing `schemas.py` is a file, so `schemas_ai.py` keeps the first version simple. It can become a `schemas/` package later if the schema set grows.

### 5.6 Configuration

Add these backend-only settings to the project-root `.env` when implementing the feature. The backend reads this file when you run its commands from the project root:

```env
OPENAI_API_KEY=your_aicredits_api_key
OPENAI_BASE_URL=https://api.aicredits.in/v1
OPENAI_MODEL=anthropic/claude-haiku-5.5
```

- Keep the real key only in the ignored root `.env`; never add it to React's `VITE_` variables or commit it.
- Use AICredits' documented base URL and select a model ID from its catalog.
- Confirm that the selected model supports tool calling before using it for the coach.
- If the key/model is missing, return a clear configuration error from the AI route; the rest of the API should still start.

## 6. Security and data boundaries

- The AI route requires authentication.
- Every expense query filters by the trusted `current_user.id`.
- A conversation or request body cannot override the user ID.
- The model receives only the aggregate results needed for the question.
- The agent is read-only in V1.
- The API key stays on the backend.
- The coach explains spending patterns; it is not an investment or guaranteed financial-advice service.

## 7. Failure behavior

| Situation | Expected behavior |
| --- | --- |
| Missing/expired token | Return the normal authentication error. |
| No matching expense records | Tell the user no matching records were found. |
| Invalid period or category | Return a clear validation message; do not query with invalid input. |
| Provider timeout/unavailable | Return a friendly temporary error; do not show provider secrets or raw traceback. |
| Provider returns an unsupported tool call | Stop safely and return a retryable error. |
| User asks outside expense coaching | Briefly explain what the coach can help with. |

## 8. Remaining work

- Stream answers to the UI.
- Add AI route and provider failure tests.
- Add more analysis tools only when a concrete user need exists.
- Evaluate LangChain if the agent gains many tools or complex orchestration, or if learning LangChain becomes a separate goal.
- Add LangGraph for workflows that need explicit state, branching, retries, or resumable steps.

## References

- [OpenAI Python SDK](https://github.com/openai/openai-python)
- [AICredits quickstart](https://aicredits.in/docs/quickstart)
- [AICredits tool calling](https://aicredits.in/docs/tool-calling)
- [AICredits model catalog](https://aicredits.in/docs/models)
- [LangChain tools and runtime context](https://docs.langchain.com/oss/python/langchain/tools)
- [LangChain OpenAI integration and base URL notes](https://reference.langchain.com/python/langchain-openai/chat_models/base)
