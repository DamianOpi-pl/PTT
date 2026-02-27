import base64
from ..base import BaseOperation
from ..registry import registry

@registry.register
class Base64DecodeOperation(BaseOperation):
    name = "base64_decode"
    description = "Decode Base64 encoded text"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'url_safe',
                'type': 'boolean',
                'default': False,
                'description': 'Use URL-safe Base64 alphabet'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        url_safe = self.parameters.get('url_safe', False)
        try:
            stripped = text.strip()
            if url_safe:
                decoded_bytes = base64.urlsafe_b64decode(stripped + '==')
            else:
                decoded_bytes = base64.b64decode(stripped + '==')
            return decoded_bytes.decode('utf-8')
        except Exception as e:
            return f"Error decoding Base64: {str(e)}"
