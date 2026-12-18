/**
 * Operations that search, filter and clean text.
 */
import {
  OperationError,
  decodeEscapes,
  escapeRegExp,
  joinLines,
  mapLines,
  splitLines,
} from '../textUtils.js';
import { uniqueLines } from './lines.js';
import { stripHtml } from './html.js';

const CATEGORY = 'Text';
const ESCAPE_HINT = 'Use \\n for a new line and \\t for a tab';
const WORD_START = '(?<![\\p{L}\\p{N}_])';
const WORD_END = '(?![\\p{L}\\p{N}_])';
// The same idea for patterns that only compile without Unicode mode (where \p{L} is unavailable).
const PLAIN_WORD_START = '(?<![A-Za-z0-9_\\u00C0-\\uFFFF])';
const PLAIN_WORD_END = '(?![A-Za-z0-9_\\u00C0-\\uFFFF])';

// Zero-width joiners (U+200C/U+200D) are left alone: emoji families and several scripts need them.
const INVISIBLE_RE = /[\u200B\u2060\uFEFF\u00AD]/g;
const ODD_SPACES_RE = /[\u00A0\u2007\u202F\u2000-\u200A\u3000]/g;
// Accents on Latin letters only, so が, ё or й (and emoji) are not damaged.
const LATIN_ACCENTS_RE = /(\p{Script=Latin})[\u0300-\u036F]+/gu;
const NO_DECOMPOSITION = {
  ł: 'l', Ł: 'L', đ: 'd', Đ: 'D', ø: 'o', Ø: 'O', ß: 'ss', æ: 'ae', Æ: 'AE',
  œ: 'oe', Œ: 'OE', ð: 'd', Ð: 'D', þ: 'th', Þ: 'Th', ı: 'i',
};
const NO_DECOMPOSITION_RE = new RegExp(`[${Object.keys(NO_DECOMPOSITION).join('')}]`, 'g');

const EXTRACT_PATTERNS = {
  // The lookbehind stops the search restarting inside a long run of letters (keeps it fast).
  'Email addresses': /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu,
  'Links (URLs)': /\b(?:https?:\/\/|www\.)[^\s<>"'`„“”‘’«»‹›]+/gi,
  Numbers: /(?<![\p{L}\p{N}_])-?\d+(?:[.,]\d+)*|\d+(?:[.,]\d+)*/gu,
  'IP addresses': /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
};
const TRAILING_PUNCTUATION_RE = /[.,;:!?\]}…]+$/;
// 1,234,567.89 or 1.234.567,89: separators that group thousands
const GROUPED_NUMBER_RE = /^-?\d{1,3}(?:([.,])\d{3})(?:\1\d{3})*(?:[.,]\d+)?$/;

/** "(see https://x.pl/a)." -> drop the punctuation that belongs to the sentence, not the link. */
function trimLink(link) {
  const trimmed = link.replace(TRAILING_PUNCTUATION_RE, '');
  const unbalanced = trimmed.endsWith(')') && trimmed.split(')').length > trimmed.split('(').length;
  return unbalanced ? trimLink(trimmed.slice(0, -1)) : trimmed;
}

/** "1,2,3" is a list of three numbers, while "3,14" and "1,234,567.89" are single numbers. */
function splitNumberRun(run) {
  const separators = run.match(/[.,]/g)?.length ?? 0;
  if (separators <= 1 || GROUPED_NUMBER_RE.test(run)) return [run];
  const mixed = run.includes(',') && run.includes('.');
  if (!mixed) return run.split(/[.,]/);
  // "1.5,2.5,3.5": the first mark is the decimal mark, the other one separates the numbers.
  const decimalMark = run[run.search(/[.,]/)];
  return run.split(decimalMark === ',' ? '.' : ',');
}

const EXTRACT_CLEANUP = {
  'Links (URLs)': (found) => found.map(trimLink).filter(Boolean),
  Numbers: (found) => found.flatMap(splitNumberRun),
};
// Upper/lower case matters in links and is irrelevant in e-mail addresses.
const CASE_INSENSITIVE_KINDS = new Set(['Email addresses']);

function buildFindPattern(p) {
  const typed = p.use_regex ? p.find : escapeRegExp(decodeEscapes(p.find));
  const wrap = (start, end) => (p.whole_word ? `${start}(?:${typed})${end}` : typed);
  const source = wrap(WORD_START, WORD_END);
  const flags = p.case_sensitive ? 'g' : 'gi';
  try {
    return new RegExp(source, `${flags}u`);
  } catch {
    // Strict mode rejects harmless escapes such as \@ or \_ that other editors accept.
    try {
      return new RegExp(wrap(PLAIN_WORD_START, PLAIN_WORD_END), flags);
    } catch (error) {
      throw new OperationError(`The pattern is not valid: ${error.message}`);
    }
  }
}

function lineContains(line, needle, caseSensitive) {
  return caseSensitive
    ? line.includes(needle)
    : line.toLowerCase().includes(needle.toLowerCase());
}

const findReplace = {
  name: 'find_replace',
  label: 'FIND & REPLACE',
  category: CATEGORY,
  description: 'Replaces every occurrence of one piece of text with another.',
  keywords: ['substitute', 'swap', 'change', 'search', 'regex', 'delete text'],
  parameters: [
    { name: 'find', type: 'string', required: true, description: 'Text to find', hint: ESCAPE_HINT },
    {
      name: 'replace',
      type: 'string',
      default: '',
      description: 'Replace with (leave empty to delete)',
      hint: ESCAPE_HINT,
    },
    {
      name: 'case_sensitive',
      type: 'boolean',
      default: true,
      description: 'Match upper/lower case exactly',
    },
    { name: 'whole_word', type: 'boolean', default: false, description: 'Whole words only' },
    {
      name: 'use_regex',
      type: 'boolean',
      default: false,
      description: 'Advanced: treat "find" as a regular expression ($1 inserts a group)',
    },
  ],
  example: { input: 'I like cats. Cats are great.', params: { find: 'cats', replace: 'dogs', case_sensitive: false } },
  run: (text, p) => {
    const pattern = buildFindPattern(p);
    const replacement = decodeEscapes(p.replace);
    return p.use_regex
      ? text.replace(pattern, replacement)
      : text.replace(pattern, () => replacement);
  },
};

const filterLines = {
  name: 'filter_lines',
  label: 'FILTER KEYWORDS',
  category: CATEGORY,
  description: 'Keeps only the lines that contain one (or all) of your keywords.',
  keywords: ['keep lines', 'search', 'grep', 'matching', 'contains any'],
  parameters: [
    {
      name: 'keywords',
      type: 'string',
      required: true,
      description: 'Keywords, separated by commas',
    },
    { name: 'case_sensitive', type: 'boolean', default: false, description: 'Match upper/lower case exactly' },
    {
      name: 'match_all',
      type: 'boolean',
      default: false,
      description: 'A line must contain all keywords (otherwise any one is enough)',
    },
  ],
  example: { input: 'red apple\ngreen pear\nred cherry\nyellow banana', params: { keywords: 'red, banana' } },
  run: (text, p) => {
    const keywords = p.keywords.split(',').map((k) => k.trim()).filter(Boolean);
    if (keywords.length === 0) {
      throw new OperationError('Type at least one keyword.');
    }
    const test = (line) => (keyword) => lineContains(line, keyword, p.case_sensitive);
    return mapLines(text, (lines) =>
      lines.filter((line) => (p.match_all ? keywords.every(test(line)) : keywords.some(test(line))))
    );
  },
};

const filterContains = {
  name: 'filter_contains',
  label: 'ROW FILTER',
  category: CATEGORY,
  description: 'Keeps the lines that contain your text — or removes them, if you prefer.',
  keywords: ['remove lines containing', 'delete rows', 'exclude', 'keep rows', 'grep'],
  parameters: [
    { name: 'search_text', type: 'string', required: true, description: 'Text to look for' },
    {
      name: 'invert',
      type: 'boolean',
      default: false,
      description: 'Remove matching lines instead of keeping them',
    },
    { name: 'case_sensitive', type: 'boolean', default: false, description: 'Match upper/lower case exactly' },
  ],
  example: { input: 'order 1 - paid\norder 2 - cancelled\norder 3 - paid', params: { search_text: 'cancelled', invert: true } },
  run: (text, p) =>
    mapLines(text, (lines) =>
      lines.filter((line) => lineContains(line, p.search_text, p.case_sensitive) !== p.invert)
    ),
};

const TRIMMERS = {
  both: (line) => line.trim(),
  left: (line) => line.trimStart(),
  right: (line) => line.trimEnd(),
};

const trimLines = {
  name: 'trim_lines',
  label: 'TRIM SPACES',
  category: CATEGORY,
  description: 'Removes spaces and tabs from the beginning and end of every line.',
  keywords: ['whitespace', 'strip', 'leading', 'trailing', 'indent'],
  parameters: [
    {
      name: 'trim_type',
      type: 'choice',
      choices: ['both', 'left', 'right'],
      default: 'both',
      description: 'Which side to clean',
    },
  ],
  example: { input: '   apple  \n\tbanana\n  cherry   ' },
  run: (text, p) => mapLines(text, (lines) => lines.map(TRIMMERS[p.trim_type] ?? TRIMMERS.both)),
};

const addPrefixSuffix = {
  name: 'add_prefix_suffix',
  label: 'PREFIX / SUFFIX',
  category: CATEGORY,
  description: 'Adds the same text before and/or after every line.',
  keywords: ['prepend', 'append', 'wrap', 'add to each line', 'bullet', 'quote'],
  parameters: [
    { name: 'prefix', type: 'string', default: '', description: 'Text to add before each line' },
    { name: 'suffix', type: 'string', default: '', description: 'Text to add after each line' },
    { name: 'skip_empty', type: 'boolean', default: true, description: 'Leave empty lines alone' },
  ],
  example: { input: 'apple\nbanana\ncherry', params: { prefix: '- ', suffix: ';' } },
  run: (text, p) => {
    const prefix = decodeEscapes(p.prefix);
    const suffix = decodeEscapes(p.suffix);
    return mapLines(text, (lines) =>
      lines.map((line) => (p.skip_empty && line === '' ? line : `${prefix}${line}${suffix}`))
    );
  },
};

function collapseBlankLines(lines) {
  return lines.filter((line, i) => line !== '' || (i > 0 && lines[i - 1] !== ''));
}

const cleanWhitespace = {
  name: 'clean_whitespace',
  label: 'CLEAN UP TEXT',
  category: CATEGORY,
  description:
    'Tidies text copied from PDFs, e-mails or Word: removes double spaces, invisible characters and extra blank lines.',
  keywords: ['pdf', 'word', 'messy', 'double spaces', 'invisible', 'nbsp', 'zero width', 'tidy', 'normalize'],
  parameters: [
    { name: 'collapse_spaces', type: 'boolean', default: true, description: 'Turn several spaces/tabs into one space' },
    { name: 'trim_lines', type: 'boolean', default: true, description: 'Remove spaces at line starts and ends' },
    { name: 'remove_invisible', type: 'boolean', default: true, description: 'Remove invisible characters and odd spaces' },
    { name: 'collapse_blank_lines', type: 'boolean', default: true, description: 'Keep at most one empty line in a row' },
    { name: 'straighten_quotes', type: 'boolean', default: false, description: 'Change curly quotes “ ” ‘ ’ to straight ones' },
  ],
  example: { input: 'Hello   world\u00A0!  \n\n\n\n  Second\u200B   line  ' },
  run: (text, p) => {
    const visible = p.remove_invisible
      ? text.replace(INVISIBLE_RE, '').replace(ODD_SPACES_RE, ' ')
      : text;
    const quoted = p.straighten_quotes
      ? visible.replace(/[“”„‟]/g, '"').replace(/[‘’‚‛]/g, "'")
      : visible;
    return mapLines(quoted, (lines) => {
      const spaced = p.collapse_spaces ? lines.map((line) => line.replace(/[ \t]{2,}|\t/g, ' ')) : lines;
      const trimmed = p.trim_lines ? spaced.map((line) => line.trim()) : spaced;
      return p.collapse_blank_lines ? collapseBlankLines(trimmed) : trimmed;
    });
  },
};

const removeDiacritics = {
  name: 'remove_diacritics',
  label: 'REMOVE ACCENTS',
  category: CATEGORY,
  description: 'Replaces accented letters with plain ones: ą → a, ł → l, é → e, ü → u.',
  keywords: ['diacritics', 'polish characters', 'polskie znaki', 'ascii', 'ogonki', 'umlaut', 'plain letters'],
  parameters: [],
  example: { input: 'Zażółć gęślą jaźń — crème brûlée' },
  run: (text) =>
    text
      .normalize('NFD')
      .replace(LATIN_ACCENTS_RE, '$1')
      .replace(NO_DECOMPOSITION_RE, (ch) => NO_DECOMPOSITION[ch])
      .normalize('NFC'),
};

const extractMatches = {
  name: 'extract_matches',
  label: 'EXTRACT DATA',
  category: CATEGORY,
  description: 'Pulls e-mail addresses, links or numbers out of any text and lists them one per line.',
  keywords: ['emails', 'e-mail', 'urls', 'links', 'numbers', 'find all', 'scrape', 'ip'],
  parameters: [
    {
      name: 'what',
      type: 'choice',
      choices: Object.keys(EXTRACT_PATTERNS),
      default: 'Email addresses',
      description: 'What to pull out',
    },
    { name: 'unique', type: 'boolean', default: true, description: 'List each item only once' },
  ],
  example: { input: 'Write to anna@example.com or jan.kowalski@firma.pl.\nCopy: anna@example.com' },
  run: (text, p) => {
    const pattern = EXTRACT_PATTERNS[p.what] ?? EXTRACT_PATTERNS['Email addresses'];
    const cleanUp = EXTRACT_CLEANUP[p.what] ?? ((found) => found);
    const found = cleanUp(text.match(pattern) ?? []);
    const items = p.unique
      ? uniqueLines(found, { caseInsensitive: CASE_INSENSITIVE_KINDS.has(p.what) })
      : found;
    return joinLines(items, { eol: splitLines(text).eol });
  },
};

export const TEXT_OPERATIONS = [
  findReplace,
  filterContains,
  filterLines,
  extractMatches,
  cleanWhitespace,
  trimLines,
  addPrefixSuffix,
  removeDiacritics,
  stripHtml,
];
