"""
Sort lines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class SortLinesOperation(BaseOperation):
    """Sort lines alphabetically"""

    name = "sort_lines"
    description = "Sort lines in alphabetical order"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'reverse',
                'type': 'boolean',
                'default': False,
                'description': 'Sort in reverse order (Z to A)'
            },
            {
                'name': 'case_insensitive',
                'type': 'boolean',
                'default': False,
                'description': 'Ignore case when sorting'
            }
        ]

    def execute(self, text: str) -> str:
        """Sort lines"""
        if not text:
            return text

        lines = text.splitlines()
        reverse = self.parameters.get('reverse', False)
        case_insensitive = self.parameters.get('case_insensitive', False)

        if case_insensitive:
            lines.sort(key=str.lower, reverse=reverse)
        else:
            lines.sort(reverse=reverse)

        return '\n'.join(lines)
