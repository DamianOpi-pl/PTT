import re
from ..base import BaseOperation
from ..registry import registry


@registry.register
class SentenceCaseOperation(BaseOperation):
    name = "sentence_case"
    description = "Capitalize the first letter of each sentence"

    def execute(self, text: str) -> str:
        if not text:
            return text
        lowered = text.lower()
        result = re.sub(
            # [^\W\d_] matches any letter, including non-English ones such as ż or ó
            r'(^|(?<=[.!?])\s+)([^\W\d_])',
            lambda m: m.group(1) + m.group(2).upper(),
            lowered
        )
        return result
