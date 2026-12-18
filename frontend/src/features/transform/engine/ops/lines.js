/**
 * Operations that work on whole lines.
 */
import {
  OperationError,
  compareKey,
  createRandom,
  decodeEscapes,
  joinLines,
  mapLines,
  splitLines,
} from '../textUtils.js';

const CATEGORY = 'Lines';

/** Sort the way people expect: ą next to a, file2 before file10. */
export function sortLines(lines, { reverse = false, caseInsensitive = false, numeric = true } = {}, locale) {
  const collator = new Intl.Collator(locale, {
    numeric,
    sensitivity: caseInsensitive ? 'accent' : 'variant',
  });
  const sorted = [...lines].sort(collator.compare);
  return reverse ? sorted.reverse() : sorted;
}

export function uniqueLines(lines, options) {
  const seen = new Set();
  return lines.filter((line) => {
    const key = compareKey(line, options);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const removeEmptyLines = {
  name: 'remove_empty_lines',
  label: 'REMOVE EMPTY',
  category: CATEGORY,
  description: 'Deletes blank lines, so every line that is left has something in it.',
  keywords: ['blank', 'gaps', 'empty rows', 'clean up'],
  parameters: [
    {
      name: 'remove_whitespace_only',
      type: 'boolean',
      default: true,
      description: 'Also remove lines that contain only spaces or tabs',
    },
  ],
  example: { input: 'apple\n\nbanana\n\ncherry' },
  run: (text, p) =>
    mapLines(text, (lines) =>
      lines.filter((line) => (p.remove_whitespace_only ? line.trim() !== '' : line !== ''))
    ),
};

const removeDuplicates = {
  name: 'remove_duplicates',
  label: 'REMOVE DUPLICATES',
  category: CATEGORY,
  description: 'Keeps the first copy of every line and removes the repeats.',
  keywords: ['unique', 'dedupe', 'repeated', 'distinct', 'same lines'],
  parameters: [
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Treat "Apple" and "apple" as the same line',
    },
    {
      name: 'trim_before_compare',
      type: 'boolean',
      default: false,
      description: 'Ignore spaces at the start and end of lines when comparing',
    },
    {
      name: 'keep_order',
      type: 'boolean',
      default: true,
      description: 'Keep the original order (turn off to also sort the result)',
    },
  ],
  example: { input: 'apple\nbanana\napple\ncherry\nbanana' },
  run: (text, p) =>
    mapLines(text, (lines) => {
      const unique = uniqueLines(lines, {
        caseInsensitive: p.case_insensitive,
        trim: p.trim_before_compare,
      });
      return p.keep_order ? unique : sortLines(unique);
    }),
};

const countDuplicates = {
  name: 'count_duplicates',
  label: 'COUNT REPEATS',
  category: CATEGORY,
  description: 'Counts how many times each line appears and lists the most frequent first.',
  keywords: ['frequency', 'how many', 'occurrences', 'tally', 'statistics', 'count'],
  parameters: [
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Treat "Apple" and "apple" as the same line',
    },
    {
      name: 'only_repeated',
      type: 'boolean',
      default: false,
      description: 'Show only lines that appear more than once',
    },
  ],
  example: { input: 'apple\nbanana\napple\ncherry\napple\nbanana' },
  run: (text, p) => {
    const { lines, eol } = splitLines(text);
    const counts = new Map();
    for (const line of lines) {
      const key = compareKey(line, { caseInsensitive: p.case_insensitive, trim: true });
      if (key === '') continue;
      const entry = counts.get(key);
      counts.set(key, { line: entry?.line ?? line.trim(), count: (entry?.count ?? 0) + 1 });
    }
    const rows = [...counts.values()]
      .filter((entry) => !p.only_repeated || entry.count > 1)
      .sort((a, b) => b.count - a.count)
      .map((entry) => `${entry.count}\t${entry.line}`);
    return joinLines(rows, { eol });
  },
};

const sortLinesOp = {
  name: 'sort_lines',
  label: 'SORT LINES',
  category: CATEGORY,
  description: 'Puts lines in alphabetical order. Understands accented letters and numbers.',
  keywords: ['alphabetical', 'order', 'a-z', 'arrange', 'ascending', 'descending'],
  parameters: [
    { name: 'reverse', type: 'boolean', default: false, description: 'Reverse order (Z to A)' },
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Ignore upper/lower case when sorting',
    },
    {
      name: 'numeric',
      type: 'boolean',
      default: true,
      description: 'Sort numbers by value (2 before 10)',
    },
  ],
  example: { input: 'banana\nfile10\napple\nfile2' },
  run: (text, p) =>
    mapLines(text, (lines) =>
      sortLines(lines, {
        reverse: p.reverse,
        caseInsensitive: p.case_insensitive,
        numeric: p.numeric,
      })
    ),
};

const normalizeNewlines = {
  name: 'normalize_newlines',
  label: 'FIX LINE ENDINGS',
  category: CATEGORY,
  description:
    'Makes all line breaks the same kind. Useful when a file looks fine on one computer and broken on another.',
  keywords: ['crlf', 'lf', 'windows', 'unix', 'mac', 'newline', 'line endings'],
  parameters: [
    {
      name: 'newline_type',
      type: 'choice',
      choices: ['LF', 'CRLF'],
      default: 'LF',
      description: 'LF for Mac/Linux/web, CRLF for Windows',
    },
  ],
  example: { input: 'line1\r\nline2\r\nline3' },
  run: (text, p) => {
    const { lines, trailingNewline } = splitLines(text);
    return joinLines(lines, { eol: p.newline_type === 'CRLF' ? '\r\n' : '\n', trailingNewline });
  },
};

const reverseLines = {
  name: 'reverse_lines',
  label: 'REVERSE ORDER',
  category: CATEGORY,
  description: 'Flips the list upside down: the last line becomes the first.',
  keywords: ['flip', 'backwards', 'invert order', 'upside down'],
  parameters: [],
  example: { input: 'first\nsecond\nthird' },
  run: (text) => mapLines(text, (lines) => [...lines].reverse()),
};

const shuffleLines = {
  name: 'shuffle_lines',
  label: 'SHUFFLE LINES',
  category: CATEGORY,
  description: 'Puts lines in random order, for example to draw winners or mix a list.',
  keywords: ['random', 'randomize', 'mix', 'draw', 'lottery'],
  parameters: [
    {
      name: 'seed',
      type: 'string',
      default: '',
      description: 'Optional word or number to get the same shuffle again',
    },
  ],
  example: { input: 'a\nb\nc\nd', params: { seed: 'demo' } },
  run: (text, p) =>
    mapLines(text, (lines) => {
      const random = createRandom(p.seed);
      const shuffled = [...lines];
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    }),
};

const joinLinesOp = {
  name: 'join_lines',
  label: 'JOIN LINES',
  category: CATEGORY,
  description: 'Turns many lines into one line, with a separator between the items.',
  keywords: ['merge', 'combine', 'one line', 'comma separated', 'concatenate'],
  parameters: [
    {
      name: 'delimiter',
      type: 'string',
      default: ', ',
      description: 'Text to put between the items',
      hint: 'Use \\t for a tab',
    },
  ],
  example: { input: 'apple\nbanana\ncherry' },
  run: (text, p) => splitLines(text).lines.join(decodeEscapes(p.delimiter)),
};

const splitIntoLines = {
  name: 'split_into_lines',
  label: 'SPLIT TO LINES',
  category: CATEGORY,
  description: 'Breaks one long line into separate lines wherever the separator appears.',
  keywords: ['separate', 'break', 'comma to lines', 'one per line', 'explode'],
  parameters: [
    {
      name: 'delimiter',
      type: 'string',
      default: ',',
      description: 'Separator to split on',
      hint: 'Use \\t for a tab',
    },
    {
      name: 'trim_items',
      type: 'boolean',
      default: true,
      description: 'Remove spaces around each item',
    },
  ],
  example: { input: 'apple, banana, cherry' },
  run: (text, p) => {
    const delimiter = decodeEscapes(p.delimiter);
    if (delimiter === '') {
      throw new OperationError('Type the separator to split on, for example a comma.');
    }
    const parts = text.split(delimiter);
    return (p.trim_items ? parts.map((part) => part.trim()) : parts).join('\n');
  },
};

const numberLines = {
  name: 'number_lines',
  label: 'ADD NUMBERS',
  category: CATEGORY,
  description: 'Adds 1, 2, 3… in front of every line.',
  keywords: ['numbering', 'enumerate', 'ordered list', 'line numbers', 'count lines'],
  parameters: [
    { name: 'start', type: 'string', default: '1', description: 'First number' },
    {
      name: 'separator',
      type: 'string',
      default: '. ',
      description: 'Text between the number and the line',
    },
    {
      name: 'skip_empty',
      type: 'boolean',
      default: true,
      description: 'Do not number empty lines',
    },
  ],
  example: { input: 'apple\nbanana\ncherry' },
  run: (text, p) => {
    const start = Number.parseInt(p.start, 10);
    if (Number.isNaN(start)) {
      throw new OperationError('"First number" must be a whole number, for example 1.');
    }
    const separator = decodeEscapes(p.separator);
    return mapLines(text, (lines) => {
      let next = start;
      return lines.map((line) => {
        if (p.skip_empty && line.trim() === '') return line;
        const numbered = `${next}${separator}${line}`;
        next += 1;
        return numbered;
      });
    });
  },
};

const KEEP_MODES = {
  'Keep the first lines': (lines, n) => lines.slice(0, n),
  'Keep the last lines': (lines, n) => (n === 0 ? [] : lines.slice(-n)),
  'Remove the first lines': (lines, n) => lines.slice(n),
  'Remove the last lines': (lines, n) => (n === 0 ? lines : lines.slice(0, -n)),
};

const keepLines = {
  name: 'keep_lines',
  label: 'FIRST / LAST LINES',
  category: CATEGORY,
  description: 'Keeps or removes a number of lines at the top or bottom — handy for taking a sample of a huge file or dropping a header.',
  keywords: ['head', 'tail', 'top', 'bottom', 'sample', 'skip header', 'limit', 'truncate', 'first rows'],
  parameters: [
    {
      name: 'mode',
      type: 'choice',
      choices: Object.keys(KEEP_MODES),
      default: 'Keep the first lines',
      description: 'What to do',
    },
    { name: 'count', type: 'string', default: '10', description: 'How many lines' },
  ],
  example: { input: 'header\nrow 1\nrow 2\nrow 3', params: { mode: 'Remove the first lines', count: '1' } },
  run: (text, p) => {
    const count = Number(p.count.trim());
    if (p.count.trim() === '' || !Number.isInteger(count) || count < 0) {
      throw new OperationError('"How many lines" must be a whole number, for example 10.');
    }
    return mapLines(text, (lines) => (KEEP_MODES[p.mode] ?? KEEP_MODES['Keep the first lines'])(lines, count));
  },
};

function keySet(lines, options) {
  return new Set(lines.map((line) => compareKey(line, options)).filter((key) => key !== ''));
}

const COMPARE_MODES = {
  'In both lists': (first, second, options) => {
    const inSecond = keySet(second, options);
    return first.filter((line) => inSecond.has(compareKey(line, options)));
  },
  'Only in the first list': (first, second, options) => {
    const inSecond = keySet(second, options);
    return first.filter((line) => !inSecond.has(compareKey(line, options)));
  },
  'Only in the second list': (first, second, options) => {
    const inFirst = keySet(first, options);
    return second.filter((line) => !inFirst.has(compareKey(line, options)));
  },
  'Everything, without repeats': (first, second) => [...first, ...second],
};

const compareLists = {
  name: 'compare_lists',
  label: 'COMPARE TWO LISTS',
  category: CATEGORY,
  description:
    'Compares your list with a second one: shows what they have in common, what is missing from one of them, or both merged.',
  keywords: ['difference', 'missing', 'intersection', 'common', 'merge', 'union', 'who is missing', 'diff', 'match'],
  parameters: [
    {
      name: 'other',
      type: 'text',
      required: true,
      description: 'Second list (one item per line)',
    },
    {
      name: 'mode',
      type: 'choice',
      choices: Object.keys(COMPARE_MODES),
      default: 'In both lists',
      description: 'Show items that are…',
    },
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: true,
      description: 'Treat "Anna" and "anna" as the same item',
    },
  ],
  example: {
    input: 'anna@example.com\njan@example.com\nola@example.com',
    params: { other: 'jan@example.com\newa@example.com', mode: 'Only in the first list' },
  },
  run: (text, p) => {
    const options = { caseInsensitive: p.case_insensitive, trim: true };
    const compare = COMPARE_MODES[p.mode] ?? COMPARE_MODES['In both lists'];
    const second = splitLines(p.other).lines;
    return mapLines(text, (first) =>
      uniqueLines(compare(first, second, options), options).filter((line) => line.trim() !== '')
    );
  },
};

export const LINE_OPERATIONS = [
  removeEmptyLines,
  removeDuplicates,
  countDuplicates,
  compareLists,
  sortLinesOp,
  reverseLines,
  shuffleLines,
  numberLines,
  keepLines,
  joinLinesOp,
  splitIntoLines,
  normalizeNewlines,
];
