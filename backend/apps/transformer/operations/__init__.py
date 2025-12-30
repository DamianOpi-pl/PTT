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

__all__ = [
    'RemoveDuplicatesOperation',
    'RemoveEmptyLinesOperation',
    'TrimLinesOperation',
    'SortLinesOperation',
    'FindReplaceOperation',
    'NormalizeNewlinesOperation',
    'FilterLinesOperation',
    'FilterContainsOperation',
]
