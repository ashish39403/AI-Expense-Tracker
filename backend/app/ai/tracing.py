from langsmith import Client, configure

from backend.app.ai.pii import redact_pii_value
from backend.app.core.config import settings


def configure_langsmith() -> None:
    if not settings.langsmith_tracing:
        configure(enabled=False)
        return

    if (
        settings.langsmith_api_key is None
        or not settings.langsmith_api_key.get_secret_value().strip()
    ):
        raise RuntimeError("LANGSMITH_API_KEY is required when LANGSMITH_TRACING is enabled.")

    client = Client(
        api_key=settings.langsmith_api_key.get_secret_value(),
        api_url=settings.langsmith_endpoint,
        hide_inputs=redact_pii_value,
        hide_outputs=redact_pii_value,
        hide_metadata=redact_pii_value,
    )
    configure(
        client=client,
        enabled=True,
        project_name=settings.langsmith_project,
    )
