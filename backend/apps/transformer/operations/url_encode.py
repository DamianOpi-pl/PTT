from urllib.parse import quote
from ..base import BaseOperation
from ..registry import registry


@registry.register
class UrlEncodeOperation(BaseOperation):
    name = "url_encode"
    description = "URL-encode text (percent-encoding)"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'safe_chars',
                'type': 'string',
                'default': '',
                'description': 'Characters to leave unencoded (e.g. "/" or "/:@")'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        safe = self.parameters.get('safe_chars', '')
        return quote(text, safe=safe)
