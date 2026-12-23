from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.app.api.routes import ai, auth, challenges, expenses
from backend.app.ai.tracing import configure_langsmith
from backend.app.core.config import settings
from backend.app.db.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    configure_langsmith()
    yield
    await engine.dispose()


api = FastAPI(title="Expense Tracker API", version="1.0.0", lifespan=lifespan)
api.include_router(auth.router)
api.include_router(expenses.router)
api.include_router(challenges.router)
api.include_router(ai.router)


@api.get("/", tags=["Health"])
async def root():
    return {"message": "Expense Tracker API is running !"}


# Keep CORS outside FastAPI's error handling so browser clients can read
# development API errors (including database errors) instead of masking them.
app = CORSMiddleware(
    app=api,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
