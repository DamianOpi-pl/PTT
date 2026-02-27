from ..base import BaseOperation
from ..registry import registry


@registry.register
class JoinLinesOperation(BaseOperation):
    name = "join_lines"
    description = "Join all lines into a single line with a delimiter"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'delimiter',
                'type': 'string',
                'default': ', ',
                'description': 'Delimiter to join lines with'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        delimiter = self.parameters.get('delimiter', ', ')
        return delimiter.join(text.splitlines())
