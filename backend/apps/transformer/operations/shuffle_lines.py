import random

from ..base import BaseOperation
from ..registry import registry


@registry.register
class ShuffleLinesOperation(BaseOperation):
    name = "shuffle_lines"
    description = "Shuffle lines in random order"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'seed',
                'type': 'string',
                'default': '',
                'description': 'Optional seed for reproducible shuffle (leave empty for random)'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        lines = text.splitlines()
        seed_val = self.parameters.get('seed', '')
        rng = random.Random(seed_val if seed_val else None)
        rng.shuffle(lines)
        return '\n'.join(lines)
