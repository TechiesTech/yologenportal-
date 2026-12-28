import re


_CAMEL_CASE_BOUNDARY = re.compile(
    r"(?<=[a-z0-9])(?=[A-Z][a-z])|(?<=[A-Z])(?=[A-Z][a-z])")


def normalize_text(value: object) -> str | None:
    if value is None:
        return None

    text = _CAMEL_CASE_BOUNDARY.sub(" ", str(value).strip())
    text = " ".join(text.replace("_", " ").split())
    if not text:
        return None
    titled = text.title()
    return re.sub(
        r"'(S|T|RE|VE|LL|D|M)\b",
        lambda match: f"'{match.group(1).lower()}",
        titled,
    )
