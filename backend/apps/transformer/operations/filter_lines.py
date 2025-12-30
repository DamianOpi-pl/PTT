"""
Filter lines operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class FilterLinesOperation(BaseOperation):
    """Keep only lines containing specified keywords"""

    name = "filter_lines"
    description = "Keep only lines that contain specified keywords"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'keywords',
                'type': 'string',
                'required': True,
                'description': 'Keywords to filter by (comma-separated)'
            },
            {
                'name': 'case_sensitive',
                'type': 'boolean',
                'default': False,
                'description': 'Case-sensitive matching'
            },
            {
                'name': 'match_all',
                'type': 'boolean',
                'default': False,
                'description': 'Line must contain all keywords (AND logic), otherwise any keyword (OR logic)'
            }
        ]

    def validate_parameters(self):
        """Validate that 'keywords' parameter is provided"""
        if 'keywords' not in self.parameters or not self.parameters['keywords']:
            raise ValueError("Parameter 'keywords' is required for filter_lines operation")

    def execute(self, text: str) -> str:
        """Filter lines containing keywords"""
        if not text:
            return text

        lines = text.splitlines()
        keywords_str = self.parameters['keywords']
        case_sensitive = self.parameters.get('case_sensitive', False)
        match_all = self.parameters.get('match_all', False)

        # Parse keywords (comma-separated)
        keywords = [k.strip() for k in keywords_str.split(',') if k.strip()]

        if not keywords:
            return text

        result = []
        for line in lines:
            search_line = line if case_sensitive else line.lower()
            search_keywords = keywords if case_sensitive else [k.lower() for k in keywords]

            if match_all:
                # Line must contain ALL keywords
                if all(kw in search_line for kw in search_keywords):
                    result.append(line)
            else:
                # Line must contain ANY keyword
                if any(kw in search_line for kw in search_keywords):
                    result.append(line)

        return '\n'.join(result)
