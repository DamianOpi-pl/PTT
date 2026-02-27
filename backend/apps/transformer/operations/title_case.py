from ..base import BaseOperation
from ..registry import registry


@registry.register
class TitleCaseOperation(BaseOperation):
    name = "title_case"
    description = "Capitalize the first letter of each word"

    def execute(self, text: str) -> str:
        return text.title()
