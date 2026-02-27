"""
Text transformation operations
"""
from .remove_duplicates import RemoveDuplicatesOperation
from .remove_empty_lines import RemoveEmptyLinesOperation
from .trim_lines import TrimLinesOperation
from .sort_lines import SortLinesOperation
from .find_replace import FindReplaceOperation
from .normalize_newlines import NormalizeNewlinesOperation
from .filter_lines import FilterLinesOperation
from .filter_contains import FilterContainsOperation
from .uppercase import UppercaseOperation
from .lowercase import LowercaseOperation
from .title_case import TitleCaseOperation
from .sentence_case import SentenceCaseOperation
from .reverse_lines import ReverseLinesOperation
from .shuffle_lines import ShuffleLinesOperation
from .join_lines import JoinLinesOperation
from .split_into_lines import SplitIntoLinesOperation
from .add_prefix_suffix import AddPrefixSuffixOperation
from .base64_encode import Base64EncodeOperation
from .base64_decode import Base64DecodeOperation
from .url_encode import UrlEncodeOperation
from .url_decode import UrlDecodeOperation

__all__ = [
    'RemoveDuplicatesOperation',
    'RemoveEmptyLinesOperation',
    'TrimLinesOperation',
    'SortLinesOperation',
    'FindReplaceOperation',
    'NormalizeNewlinesOperation',
    'FilterLinesOperation',
    'FilterContainsOperation',
    'UppercaseOperation',
    'LowercaseOperation',
    'TitleCaseOperation',
    'SentenceCaseOperation',
    'ReverseLinesOperation',
    'ShuffleLinesOperation',
    'JoinLinesOperation',
    'SplitIntoLinesOperation',
    'AddPrefixSuffixOperation',
    'Base64EncodeOperation',
    'Base64DecodeOperation',
    'UrlEncodeOperation',
    'UrlDecodeOperation',
]
