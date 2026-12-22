from unicodedata import category


MAX_CHAT_MESSAGE_LENGTH = 1200
ALLOWED_CONTROL_CHARACTERS = {"\n", "\r", "\t"}


def validate_chat_message(message: str) -> str:
    normalized_message = message.strip()

    if not normalized_message:
        raise ValueError("Message cannot be blank.")

    if any(
        category(character) == "Cc" and character not in ALLOWED_CONTROL_CHARACTERS
        for character in normalized_message
    ):
        raise ValueError("Message contains unsupported control characters.")

    return normalized_message
