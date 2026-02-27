from ..base import BaseOperation
from ..registry import registry


@registry.register
class SplitIntoLinesOperation(BaseOperation):
    name = "split_into_lines"
    description = "Split text by a delimiter into separate lines"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'delimiter',
                'type': 'string',
                'default': ',',
                'description': 'Delimiter to split on'
            },
            {
                'name': 'trim_items',
                'type': 'boolean',
                'default': True,
                'description': 'Trim whitespace from each resulting item'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        delimiter = self.parameters.get('delimiter', ',')
        trim_items = self.parameters.get('trim_items', True)
        parts = text.split(delimiter)
        if trim_items:
            parts = [p.strip() for p in parts]
        return '\n'.join(parts)
