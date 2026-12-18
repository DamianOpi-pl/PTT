from ..base import BaseOperation
from ..registry import registry


@registry.register
class TitleCaseOperation(BaseOperation):
    name = "title_case"
    description = "Capitalize the first letter of each word"

    def execute(self, text: str) -> str:
        import re
        # Capitalize first letter of each word, but don't capitalize after apostrophes
        # (Python's str.title() incorrectly capitalizes "don't" → "Don'T")
        return re.sub(r"(?<!['’\w])(\w)", lambda m: m.group().upper(), text.lower())
