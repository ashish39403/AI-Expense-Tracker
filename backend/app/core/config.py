from pathlib import Path

from pydantic import Field, SecretStr
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str
    jwt_secret_key: SecretStr = Field(min_length=32)
    access_token_expire_minutes: int = Field(default=30, gt=0)
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173", "http://localhost:5174", "http://127.0.0.1:5174"])
    openai_api_key: SecretStr | None = None
    openai_base_url: str = "https://api.aicredits.in/v1"
    openai_model: str = "anthropic/claude-haiku-5.5"
    ai_timeout_seconds: int = Field(default=30, gt=0, le=120)
    ai_max_tool_calls: int = Field(default=3, gt=0, le=8)
    langsmith_tracing: bool = False
    langsmith_api_key: SecretStr | None = None
    langsmith_project: str = "moneva-expense-coach-dev"
    langsmith_endpoint: str = "https://api.smith.langchain.com"
    media_directory: Path = Path("media")

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")


settings = Settings()
