"""
Trim lines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class TrimLinesOperation(BaseOperation):
    """Trim whitespace from each line"""

    name = "trim_lines"
    description = "Trim whitespace from the beginning and end of each line"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'trim_type',
                'type': 'choice',
                'choices': ['both', 'left', 'right'],
                'default': 'both',
                'description': 'Which side to trim: both, left, or right'
            }
        ]

    def execute(self, text: str) -> str:
        """Trim lines"""
        if not text:
            return text

        lines = text.splitlines()
        trim_type = self.parameters.get('trim_type', 'both')

        if trim_type == 'left':
            result = [line.lstrip() for line in lines]
        elif trim_type == 'right':
            result = [line.rstrip() for line in lines]
        else:  # both
            result = [line.strip() for line in lines]

        return '\n'.join(result)
