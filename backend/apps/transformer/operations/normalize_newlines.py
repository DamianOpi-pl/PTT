"""
Normalize newlines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class NormalizeNewlinesOperation(BaseOperation):
    """Normalize line endings (LF or CRLF)"""

    name = "normalize_newlines"
    description = "Normalize line endings to LF (Unix) or CRLF (Windows)"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'newline_type',
                'type': 'choice',
                'choices': ['LF', 'CRLF'],
                'default': 'LF',
                'description': 'Type of newline: LF (Unix \\n) or CRLF (Windows \\r\\n)'
            }
        ]

    def execute(self, text: str) -> str:
        """Normalize newlines"""
        if not text:
            return text

        newline_type = self.parameters.get('newline_type', 'LF')

        # First normalize all to LF
        normalized = text.replace('\r\n', '\n').replace('\r', '\n')

        # Then convert to desired format
        if newline_type == 'CRLF':
            return normalized.replace('\n', '\r\n')
        else:
            return normalized
