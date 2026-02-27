from ..base import BaseOperation
from ..registry import registry


@registry.register
class UppercaseOperation(BaseOperation):
    name = "uppercase"
    description = "Convert all text to uppercase"

    def execute(self, text: str) -> str:
        return text.upper()
