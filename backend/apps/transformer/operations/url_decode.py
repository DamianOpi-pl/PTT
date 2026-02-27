from urllib.parse import unquote
from ..base import BaseOperation
from ..registry import registry


@registry.register
class UrlDecodeOperation(BaseOperation):
    name = "url_decode"
    description = "Decode URL-encoded (percent-encoded) text"

    def execute(self, text: str) -> str:
        if not text:
            return text
        return unquote(text)
