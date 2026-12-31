from typing import Annotated

from pydantic import AfterValidator, BeforeValidator, StringConstraints


def clean_text(value: object) -> object:
    return " ".join(value.split()) if isinstance(value, str) else value


Heading = Annotated[str, BeforeValidator(clean_text),
                    StringConstraints(min_length=2, max_length=80),
                    AfterValidator(str.upper)]
Description = Annotated[str, BeforeValidator(clean_text),
                        StringConstraints(min_length=10, max_length=500)]
Detail = Annotated[str, BeforeValidator(clean_text),
                   StringConstraints(min_length=2, max_length=120)]
Colour = Annotated[str, StringConstraints(pattern=r"^#[0-9A-Fa-f]{6}$")]