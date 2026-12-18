import base64
import binascii
import re

from ..base import BaseOperation
from ..registry import registry

_WHITESPACE_RE = re.compile(r'\s+')
_URL_SAFE_TO_STANDARD = str.maketrans('-_', '+/')
_BLOCK_SIZE = 4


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
                'description': 'Kept for compatibility: both alphabets are accepted automatically'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        compact = _WHITESPACE_RE.sub('', text).translate(_URL_SAFE_TO_STANDARD).rstrip('=')
        padded = compact + '=' * (-len(compact) % _BLOCK_SIZE)
        try:
            decoded_bytes = base64.b64decode(padded, validate=True)
        except (binascii.Error, ValueError) as error:
            raise ValueError('The text is not valid Base64') from error
        try:
            return decoded_bytes.decode('utf-8')
        except UnicodeDecodeError as error:
            raise ValueError('The Base64 data is binary, not text') from error
