from unicodedata import category

from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator

from backend.app.ai.pii import detect_pii_types


MAX_ASSISTANT_OUTPUT_LENGTH = 12000
ALLOWED_CONTROL_CHARACTERS = {"\n", "\r", "\t"}


class AssistantTextOutput(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    content: str = Field(min_length=1, max_length=MAX_ASSISTANT_OUTPUT_LENGTH)

    @field_validator("content")
    @classmethod
    def validate_content(cls, value: str) -> str:
        normalized_value = value.strip()
        if not normalized_value:
            raise ValueError("Assistant response cannot be blank.")
        if any(
            category(character) == "Cc" and character not in ALLOWED_CONTROL_CHARACTERS
            for character in normalized_value
        ):
            raise ValueError("Assistant response contains unsupported control characters.")
        return normalized_value


class AssistantOutputValidationError(Exception):
    pass


class AssistantOutputContainsPIIError(AssistantOutputValidationError):
    pass


def validate_assistant_text(content: object) -> str:
    try:
        output = AssistantTextOutput.model_validate({"content": content})
    except ValidationError as error:
        raise AssistantOutputValidationError("The assistant response failed output validation.") from error

    if detect_pii_types(output.content):
        raise AssistantOutputContainsPIIError("The assistant response contains sensitive personal information.")

    return output.content
