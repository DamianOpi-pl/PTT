"""
Find and replace operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class FindReplaceOperation(BaseOperation):
    """Find and replace text (plain text, not regex)"""

    name = "find_replace"
    description = "Find and replace text (plain text)"

    @classmethod
    def get_parameter_schema(cls):
        hint = r'Use \n (newline), \t (tab), \\ (backslash)'
        return [
            {
                'name': 'find',
                'type': 'string',
                'required': True,
                'description': 'Text to find',
                'hint': hint,
            },
            {
                'name': 'replace',
                'type': 'string',
                'default': '',
                'description': 'Text to replace with',
                'hint': hint,
            },
            {
                'name': 'case_sensitive',
                'type': 'boolean',
                'default': True,
                'description': 'Case-sensitive matching'
            }
        ]

    def _decode_escapes(self, s: str) -> str:
        """Decode \\n, \\t, \\r, \\\\ into their real characters."""
        sentinel = '\x00'
        return (
            s
            .replace('\\\\', sentinel)
            .replace('\\n', '\n')
            .replace('\\t', '\t')
            .replace('\\r', '\r')
            .replace(sentinel, '\\')
        )

    def validate_parameters(self):
        """Validate that 'find' parameter is provided"""
        if 'find' not in self.parameters:
            raise ValueError("Parameter 'find' is required for find_replace operation")

    def execute(self, text: str) -> str:
        """Find and replace text"""
        if not text:
            return text

        find = self._decode_escapes(self.parameters['find'])
        replace = self._decode_escapes(self.parameters.get('replace', ''))
        case_sensitive = self.parameters.get('case_sensitive', True)

        if not find:
            return text

        if case_sensitive:
            return text.replace(find, replace)
        else:
            import re
            pattern = re.compile(re.escape(find), re.IGNORECASE)
            return pattern.sub(replace, text)
