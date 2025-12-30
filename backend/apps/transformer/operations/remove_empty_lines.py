"""
Remove empty lines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class RemoveEmptyLinesOperation(BaseOperation):
    """Remove empty or whitespace-only lines"""

    name = "remove_empty_lines"
    description = "Remove empty or whitespace-only lines"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'remove_whitespace_only',
                'type': 'boolean',
                'default': True,
                'description': 'Also remove lines that contain only whitespace'
            }
        ]

    def execute(self, text: str) -> str:
        """Remove empty lines"""
        if not text:
            return text

        lines = text.splitlines()
        remove_whitespace_only = self.parameters.get('remove_whitespace_only', True)

        if remove_whitespace_only:
            result = [line for line in lines if line.strip()]
        else:
            result = [line for line in lines if line]

        return '\n'.join(result)
