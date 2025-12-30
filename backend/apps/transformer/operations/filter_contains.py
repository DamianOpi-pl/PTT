"""
Filter lines by text contains/not contains
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class FilterContainsOperation(BaseOperation):
    """Keep lines that contain (or don't contain) specific text"""

    name = "filter_contains"
    description = "Keep lines containing or not containing text"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'search_text',
                'type': 'string',
                'required': True,
                'description': 'Text to search for'
            },
            {
                'name': 'invert',
                'type': 'boolean',
                'default': False,
                'description': 'Keep lines that do NOT contain the text'
            },
            {
                'name': 'case_sensitive',
                'type': 'boolean',
                'default': False,
                'description': 'Case-sensitive matching'
            }
        ]

    def validate_parameters(self):
        """Validate that 'search_text' parameter is provided"""
        if 'search_text' not in self.parameters or not self.parameters['search_text']:
            raise ValueError("Parameter 'search_text' is required for filter_contains operation")

    def execute(self, text: str) -> str:
        """Filter lines by contains/not contains"""
        if not text:
            return text

        lines = text.splitlines()
        search_text = self.parameters['search_text']
        case_sensitive = self.parameters.get('case_sensitive', False)
        invert = self.parameters.get('invert', False)

        result = []
        for line in lines:
            search_line = line if case_sensitive else line.lower()
            search_term = search_text if case_sensitive else search_text.lower()

            contains = search_term in search_line

            # Keep line if: (contains and not invert) OR (not contains and invert)
            if contains != invert:
                result.append(line)

        return '\n'.join(result)
