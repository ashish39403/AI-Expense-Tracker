# Moneva — Expense Tracker

A learning-focused full-stack expense tracker with a React frontend, FastAPI API, PostgreSQL storage, bearer-token authentication, and an AI expense coach. The coach analyzes the signed-in user's expenses and saves conversations in PostgreSQL.

## Setup on Windows

1. Install PostgreSQL and create a database, for example `expense_tracker_db`.
2. Copy `.env.example` to `.env` and set your PostgreSQL username, password, host, port, and database name. Keep `.env` private; Git ignores it.
3. From the project root, install backend dependencies with `rtk uv sync`.
4. Generate a JWT secret with `rtk uv run python -c "import secrets; print(secrets.token_urlsafe(48))"` and paste the result into `JWT_SECRET_KEY` in `.env`.
5. If the PostgreSQL password contains URL-reserved characters such as `@`, encode them in `DATABASE_URL`. For a beginner setup, a password made of letters and numbers avoids that issue.

For the AI Expense Coach, add these values to the project-root `.env` after creating an AICredits API key. Keep the key private:

```env
OPENAI_API_KEY=your_aicredits_api_key
OPENAI_BASE_URL=https://api.aicredits.in/v1
OPENAI_MODEL=anthropic/claude-haiku-5.5
```

The OpenAI-compatible Python client is included in the backend dependencies and installed by `rtk uv sync`. The model name is configurable; use a model enabled for your AICredits key that supports tool calling.

The URL must use the async driver: `postgresql+asyncpg://username:password@localhost:5432/database_name`.

## Create the database tables

After `.env` contains the PostgreSQL connection details, apply the checked-in migrations:

```powershell
rtk uv run alembic -c backend/alembic.ini upgrade head
```

Alembic records the applied revision in its `alembic_version` table. For future schema changes, update the models, generate a new revision, review it, then apply it with the same `upgrade head` command.

## Run the API

```powershell
rtk uv run uvicorn backend.app.main:app --reload
```

Open `http://127.0.0.1:8000/docs` for the interactive API docs. Signup, then use `/auth/login` with form fields `username` (your email) and `password`. Click **Authorize** in Swagger UI and use the returned bearer token for protected routes.

The local React app runs on `http://localhost:5173` by default. Development CORS allows that origin and the equivalent `127.0.0.1` origin on Vite ports `5173` and `5174`. If you change the frontend port or edit `.env`, update `CORS_ORIGINS` and restart the API.

## API overview

- `POST /auth/signup` - create an account.
- `POST /auth/login` - verify credentials and receive a short-lived access token.
- `GET /auth/me` - return the signed-in account.
- `POST /expenses` - create an expense for the signed-in account.
- `GET /expenses` - list only the signed-in account's expenses. Supports `category`, `start_date`, `end_date`, `limit`, and `offset` query parameters.
- `GET /expenses/{expense_id}` - read one owned expense.
- `PATCH /expenses/{expense_id}` - update selected fields on one owned expense.
- `DELETE /expenses/{expense_id}` - delete one owned expense.
- `POST /ai/chat` - send a message to the authenticated user's read-only expense coach. An optional `conversation_id` continues a saved chat; the response includes `conversation_id` and `answer`.
- `GET /ai/conversations` - list the signed-in user's saved conversations.
- `GET /ai/conversations/{conversation_id}` - load one owned conversation and its messages.

## Run tests

```powershell
rtk uv run pytest backend/tests
```

The API tests use a temporary in-memory SQLite database, so they do not change the PostgreSQL database.

## Learning structure

- `backend/app/core/` loads settings and contains password/token security helpers.
- `backend/app/db/` creates the async engine, session factory, and database base.
- `backend/app/models.py` defines the user, expense, conversation, and message tables and relationships.
- `backend/app/schemas.py` validates API input and shapes API output.
- `backend/app/api/dependencies.py` supplies the database session and authenticated user to routes.
- `backend/app/api/routes/` contains authentication, expense, and AI conversation endpoints.
- `backend/app/main.py` creates the FastAPI app and registers routes and CORS.
- `backend/migrations/` contains Alembic's migration environment and generated revisions.
- `backend/tests/` exercises authentication, CRUD, ownership, filters, pagination, and validation.
- `frontend/` contains the React dashboard; see [`frontend/README.md`](frontend/README.md) for setup and endpoint mapping.
