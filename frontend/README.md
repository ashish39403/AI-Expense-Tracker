# Moneva frontend

This is the React + TypeScript frontend for the FastAPI Expense Tracker. It uses the shadcn/ui Radix preset, Tailwind CSS, Recharts, and the shared theme tokens in `src/index.css`.

## Run it

1. Start the backend and make sure its PostgreSQL tables have been migrated.
2. From this folder, install packages with `rtk npm install`.
3. Copy `.env.example` to `.env` if the API is not at `http://127.0.0.1:8000`; set `VITE_API_BASE_URL` to the backend origin.
4. Start Vite with `rtk npm run dev`.

The backend CORS allowlist must include the exact Vite origin shown in the browser address bar. The backend defaults allow `localhost` and `127.0.0.1` on Vite ports `5173` and `5174`.

## Backend route mapping

| Frontend action | FastAPI endpoint |
| --- | --- |
| Sign up | `POST /auth/signup` |
| Sign in | `POST /auth/login` |
| Restore and verify signed-in account | `GET /auth/me` |
| List/filter expenses with `limit` and `offset` | `GET /expenses` |
| Load one expense | `GET /expenses/{expense_id}` |
| Create an expense | `POST /expenses` |
| Edit an expense | `PATCH /expenses/{expense_id}` |
| Delete an expense | `DELETE /expenses/{expense_id}` |
| Send a coach message or continue a conversation | `POST /ai/chat` |
| List saved coach conversations | `GET /ai/conversations` |
| Load a saved conversation and its messages | `GET /ai/conversations/{conversation_id}` |

The frontend has no seed records or mock API. Dashboard totals, charts, category summaries, and transaction rows are derived from the authenticated API response. Empty accounts show empty states. API and validation errors are shown in the UI.

The backend returns at most 100 expenses per page. The dashboard loads a page of 100 and offers **Load older expenses** when that page is full. Summary labels make clear that totals are based on loaded records.

## Structure

- `src/features/auth/` handles signup, login, and `/auth/me`.
- `src/features/expenses/` holds the backend-matched expense types, API methods, and category icon mapping.
- `src/features/ai-coach/` contains the authenticated chat client, saved conversation history, and Markdown answer renderer.
- `src/features/dashboard/` composes the responsive dashboard and CRUD UI.
- `src/components/ui/` contains the local shadcn components.
- `src/lib/api-client.ts` adds the base URL, bearer token, and readable FastAPI errors to requests.
