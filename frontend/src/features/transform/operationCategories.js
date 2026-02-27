/**
 * Static mapping of category name → operation names.
 * Add new operations here when implementing them on the backend.
 * Order within each array controls display order in the sidebar.
 */
export const OPERATION_CATEGORIES = {
  Lines: [
    'remove_empty_lines',
    'remove_duplicates',
    'sort_lines',
    'normalize_newlines',
    'reverse_lines',
    'shuffle_lines',
    'join_lines',
    'split_into_lines',
  ],
  Text: [
    'find_replace',
    'filter_lines',
    'filter_contains',
    'trim_lines',
    'add_prefix_suffix',
  ],
  Format: [
    'uppercase',
    'lowercase',
    'title_case',
    'sentence_case',
  ],
  Encoding: [
    'base64_encode',
    'base64_decode',
    'url_encode',
    'url_decode',
  ],
};

/**
 * Fallback category for operations returned by the API
 * that are not listed in OPERATION_CATEGORIES.
 */
export const UNCATEGORIZED = 'Other';
