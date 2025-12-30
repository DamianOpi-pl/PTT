"""
Remove duplicate lines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class RemoveDuplicatesOperation(BaseOperation):
    """Remove duplicate lines from text"""

    name = "remove_duplicates"
    description = "Remove duplicate lines from text"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'keep_order',
                'type': 'boolean',
                'default': True,
                'description': 'Keep original order of lines'
            },
            {
                'name': 'case_insensitive',
                'type': 'boolean',
                'default': False,
                'description': 'Ignore case when comparing lines'
            },
            {
                'name': 'trim_before_compare',
                'type': 'boolean',
                'default': False,
                'description': 'Trim whitespace before comparing'
            }
        ]

    def execute(self, text: str) -> str:
        """Remove duplicate lines"""
        if not text:
            return text

        lines = text.splitlines()
        keep_order = self.parameters.get('keep_order', True)
        case_insensitive = self.parameters.get('case_insensitive', False)
        trim_before_compare = self.parameters.get('trim_before_compare', False)

        seen = set()
        result = []

        for line in lines:
            # Prepare line for comparison
            compare_line = line
            if trim_before_compare:
                compare_line = compare_line.strip()
            if case_insensitive:
                compare_line = compare_line.lower()

            # Check if we've seen this line
            if compare_line not in seen:
                seen.add(compare_line)
                result.append(line)

        # Sort if not keeping order
        if not keep_order:
            result.sort()

        return '\n'.join(result)
