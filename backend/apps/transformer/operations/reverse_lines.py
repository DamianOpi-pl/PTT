from ..base import BaseOperation
from ..registry import registry


@registry.register
class ReverseLinesOperation(BaseOperation):
    name = "reverse_lines"
    description = "Reverse the order of lines"

    def execute(self, text: str) -> str:
        if not text:
            return text
        return '\n'.join(reversed(text.splitlines()))
