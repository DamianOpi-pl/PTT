import base64
from ..base import BaseOperation
from ..registry import registry

@registry.register
class Base64EncodeOperation(BaseOperation):
    name = "base64_encode"
    description = "Encode text to Base64"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'url_safe',
                'type': 'boolean',
                'default': False,
                'description': 'Use URL-safe Base64 alphabet (replaces +/ with -_)'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        url_safe = self.parameters.get('url_safe', False)
        encoded_bytes = text.encode('utf-8')
        if url_safe:
            return base64.urlsafe_b64encode(encoded_bytes).decode('ascii')
        return base64.b64encode(encoded_bytes).decode('ascii')
