# backend/apps/transformer/operations/add_prefix_suffix.py
from ..base import BaseOperation
from ..registry import registry


@registry.register
class AddPrefixSuffixOperation(BaseOperation):
    name = "add_prefix_suffix"
    description = "Add prefix and/or suffix to each line"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'prefix',
                'type': 'string',
                'default': '',
                'description': 'Text to add before each line'
            },
            {
                'name': 'suffix',
                'type': 'string',
                'default': '',
                'description': 'Text to add after each line'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        prefix = self.parameters.get('prefix', '')
        suffix = self.parameters.get('suffix', '')
        return '\n'.join(f"{prefix}{line}{suffix}" for line in text.splitlines())
