"""
Find and replace operation
"""
import re

from ..base import BaseOperation
from ..registry import registry

_ESCAPE_RE = re.compile(r'\\(\\|n|t|r)')
_ESCAPE_MAP = {'\\': '\\', 'n': '\n', 't': '\t', 'r': '\r'}


@registry.register
class FindReplaceOperation(BaseOperation):
    """Find and replace text (plain text, not regex)"""

    name = "find_replace"
    description = "Find and replace text (plain text)"

    @classmethod
    def get_parameter_schema(cls):
        hint = r'Use \n (newline), \t (tab), \r (carriage return), \\ (backslash)'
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

    @staticmethod
    def _decode_escapes(s: str) -> str:
        """Decode \\n, \\t, \\r, \\\\ into their real characters."""
        return _ESCAPE_RE.sub(lambda m: _ESCAPE_MAP[m.group(1)], s)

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
            pattern = re.compile(re.escape(find), re.IGNORECASE)
            # A function keeps the replacement literal (no \1 or \g<0> handling).
            return pattern.sub(lambda _match: replace, text)
