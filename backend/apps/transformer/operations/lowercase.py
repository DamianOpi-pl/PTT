from ..base import BaseOperation
from ..registry import registry


@registry.register
class LowercaseOperation(BaseOperation):
    name = "lowercase"
    description = "Convert all text to lowercase"

    def execute(self, text: str) -> str:
        return text.lower()
