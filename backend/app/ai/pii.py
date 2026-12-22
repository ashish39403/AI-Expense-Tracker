import re
from collections.abc import Mapping, Sequence
from typing import Any


PII_PATTERNS = {
    "email": re.compile(r"\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b", re.IGNORECASE),
    "aadhaar": re.compile(r"(?<!\d)(?:\d{4}[\s-]?){2}\d{4}(?!\d)"),
    "pan": re.compile(r"\b[A-Z]{5}\d{4}[A-Z]\b", re.IGNORECASE),
    "indian_phone": re.compile(r"(?<!\d)(?:\+91[\s().-]*)?[6-9](?:[\s.-]*\d){9}(?!\d)"),
    "upi_id": re.compile(
        r"\b[A-Z0-9._-]{2,64}@(oksbi|okaxis|okicici|okhdfcbank|ybl|ibl|upi|paytm|axl)\b",
        re.IGNORECASE,
    ),
}
CARD_NUMBER_PATTERN = re.compile(r"(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)")


def _is_valid_card_number(value: str) -> bool:
    digits = re.sub(r"\D", "", value)
    if not 13 <= len(digits) <= 19:
        return False

    checksum = 0
    for index, digit in enumerate(reversed(digits)):
        number = int(digit)
        if index % 2:
            number *= 2
            if number > 9:
                number -= 9
        checksum += number

    return checksum % 10 == 0


def detect_pii_types(value: str) -> set[str]:
    detected_types = {
        pii_type
        for pii_type, pattern in PII_PATTERNS.items()
        if pattern.search(value)
    }
    if any(_is_valid_card_number(match.group()) for match in CARD_NUMBER_PATTERN.finditer(value)):
        detected_types.add("credit_card")
    return detected_types


def redact_pii(value: str) -> str:
    redacted_value = value
    for pii_type, pattern in PII_PATTERNS.items():
        redacted_value = pattern.sub(f"[REDACTED_{pii_type.upper()}]", redacted_value)
    return CARD_NUMBER_PATTERN.sub(
        lambda match: "[REDACTED_CREDIT_CARD]" if _is_valid_card_number(match.group()) else match.group(),
        redacted_value,
    )


def redact_pii_value(value: Any) -> Any:
    if isinstance(value, str):
        return redact_pii(value)
    if isinstance(value, Mapping):
        return {key: redact_pii_value(item) for key, item in value.items()}
    if isinstance(value, Sequence) and not isinstance(value, (str, bytes, bytearray)):
        return [redact_pii_value(item) for item in value]
    return value
