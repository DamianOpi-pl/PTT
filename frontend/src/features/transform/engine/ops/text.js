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

const CATEGORY = 'Tekst';
const ESCAPE_HINT = 'Wpisz \\n, aby wstawić nową linię, a \\t — tabulator';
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
  'Adresy e-mail': /(?<![\p{L}\p{N}._%+-])[\p{L}\p{N}._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}/gu,
  'Linki (adresy stron)': /\b(?:https?:\/\/|www\.)[^\s<>"'`„“”‘’«»‹›]+/gi,
  Liczby: /(?<![\p{L}\p{N}_])-?\d+(?:[.,]\d+)*|\d+(?:[.,]\d+)*/gu,
  'Adresy IP': /\b(?:\d{1,3}\.){3}\d{1,3}\b/g,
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
  'Linki (adresy stron)': (found) => found.map(trimLink).filter(Boolean),
  Liczby: (found) => found.flatMap(splitNumberRun),
};
// Upper/lower case matters in links and is irrelevant in e-mail addresses.
const CASE_INSENSITIVE_KINDS = new Set(['Adresy e-mail']);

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
      throw new OperationError(`Wzorzec jest niepoprawny: ${error.message}`);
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
  label: 'ZNAJDŹ I ZAMIEŃ',
  category: CATEGORY,
  description: 'Zamienia każde wystąpienie jednego fragmentu tekstu na inny.',
  keywords: ['substitute', 'swap', 'change', 'search', 'regex', 'delete text'],
  parameters: [
    { name: 'find', type: 'string', required: true, description: 'Szukany tekst', hint: ESCAPE_HINT },
    {
      name: 'replace',
      type: 'string',
      default: '',
      description: 'Zamień na (zostaw puste, aby usunąć)',
      hint: ESCAPE_HINT,
    },
    {
      name: 'case_sensitive',
      type: 'boolean',
      default: true,
      description: 'Rozróżniaj wielkie i małe litery',
    },
    { name: 'whole_word', type: 'boolean', default: false, description: 'Tylko całe wyrazy' },
    {
      name: 'use_regex',
      type: 'boolean',
      default: false,
      description: 'Zaawansowane: traktuj szukany tekst jako wyrażenie regularne ($1 wstawia grupę)',
    },
  ],
  example: { input: 'Lubię koty. Koty są super.', params: { find: 'koty', replace: 'psy', case_sensitive: false } },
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
  label: 'FILTRUJ PO SŁOWACH',
  category: CATEGORY,
  description: 'Zostawia tylko linie zawierające jedno (albo wszystkie) z podanych słów.',
  keywords: ['keep lines', 'search', 'grep', 'matching', 'contains any'],
  parameters: [
    {
      name: 'keywords',
      type: 'string',
      required: true,
      description: 'Słowa kluczowe, oddzielone przecinkami',
    },
    { name: 'case_sensitive', type: 'boolean', default: false, description: 'Rozróżniaj wielkie i małe litery' },
    {
      name: 'match_all',
      type: 'boolean',
      default: false,
      description: 'Linia musi zawierać wszystkie słowa (inaczej wystarczy jedno)',
    },
  ],
  example: { input: 'czerwone jabłko\nzielona gruszka\nczerwona wiśnia\nżółty banan', params: { keywords: 'czerwon, banan' } },
  run: (text, p) => {
    const keywords = p.keywords.split(',').map((k) => k.trim()).filter(Boolean);
    if (keywords.length === 0) {
      throw new OperationError('Wpisz co najmniej jedno słowo kluczowe.');
    }
    const test = (line) => (keyword) => lineContains(line, keyword, p.case_sensitive);
    return mapLines(text, (lines) =>
      lines.filter((line) => (p.match_all ? keywords.every(test(line)) : keywords.some(test(line))))
    );
  },
};

const filterContains = {
  name: 'filter_contains',
  label: 'FILTRUJ LINIE',
  category: CATEGORY,
  description: 'Zostawia linie zawierające podany tekst — albo je usuwa, jeśli wolisz.',
  keywords: ['remove lines containing', 'delete rows', 'exclude', 'keep rows', 'grep'],
  parameters: [
    { name: 'search_text', type: 'string', required: true, description: 'Szukany tekst' },
    {
      name: 'invert',
      type: 'boolean',
      default: false,
      description: 'Usuń pasujące linie, zamiast je zostawiać',
    },
    { name: 'case_sensitive', type: 'boolean', default: false, description: 'Rozróżniaj wielkie i małe litery' },
  ],
  example: { input: 'zamówienie 1 - opłacone\nzamówienie 2 - anulowane\nzamówienie 3 - opłacone', params: { search_text: 'anulowane', invert: true } },
  run: (text, p) =>
    mapLines(text, (lines) =>
      lines.filter((line) => lineContains(line, p.search_text, p.case_sensitive) !== p.invert)
    ),
};

const TRIMMERS = {
  'z obu stron': (line) => line.trim(),
  'z lewej': (line) => line.trimStart(),
  'z prawej': (line) => line.trimEnd(),
};

const trimLines = {
  name: 'trim_lines',
  label: 'PRZYTNIJ SPACJE',
  category: CATEGORY,
  description: 'Usuwa spacje i tabulatory z początku i końca każdej linii.',
  keywords: ['whitespace', 'strip', 'leading', 'trailing', 'indent'],
  parameters: [
    {
      name: 'trim_type',
      type: 'choice',
      choices: Object.keys(TRIMMERS),
      default: 'z obu stron',
      description: 'Z której strony przyciąć',
    },
  ],
  example: { input: '   jabłko  \n\tbanan\n  wiśnia   ' },
  run: (text, p) => mapLines(text, (lines) => lines.map(TRIMMERS[p.trim_type] ?? TRIMMERS['z obu stron'])),
};

const addPrefixSuffix = {
  name: 'add_prefix_suffix',
  label: 'DODAJ NA POCZĄTKU / KOŃCU',
  category: CATEGORY,
  description: 'Dodaje ten sam tekst przed każdą linią i/lub po niej.',
  keywords: ['prepend', 'append', 'wrap', 'add to each line', 'bullet', 'quote'],
  parameters: [
    { name: 'prefix', type: 'string', default: '', description: 'Tekst dodawany przed każdą linią' },
    { name: 'suffix', type: 'string', default: '', description: 'Tekst dodawany po każdej linii' },
    { name: 'skip_empty', type: 'boolean', default: true, description: 'Nie zmieniaj pustych linii' },
  ],
  example: { input: 'jabłko\nbanan\nwiśnia', params: { prefix: '- ', suffix: ';' } },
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
  label: 'WYCZYŚĆ TEKST',
  category: CATEGORY,
  description:
    'Porządkuje tekst skopiowany z PDF-a, e-maila lub Worda: usuwa podwójne spacje, niewidoczne znaki i nadmiarowe puste linie.',
  keywords: ['pdf', 'word', 'messy', 'double spaces', 'invisible', 'nbsp', 'zero width', 'tidy', 'normalize'],
  parameters: [
    { name: 'collapse_spaces', type: 'boolean', default: true, description: 'Zamień kilka spacji/tabulatorów na jedną spację' },
    { name: 'trim_lines', type: 'boolean', default: true, description: 'Usuń spacje na początku i końcu linii' },
    { name: 'remove_invisible', type: 'boolean', default: true, description: 'Usuń niewidoczne znaki i nietypowe spacje' },
    { name: 'collapse_blank_lines', type: 'boolean', default: true, description: 'Zostaw najwyżej jedną pustą linię z rzędu' },
    { name: 'straighten_quotes', type: 'boolean', default: false, description: 'Zamień cudzysłowy drukarskie „ ” ‘ ’ na proste' },
  ],
  example: { input: 'Witaj   świecie\u00A0!  \n\n\n\n  Druga\u200B   linia  ' },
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
  label: 'USUŃ POLSKIE ZNAKI',
  category: CATEGORY,
  description: 'Zamienia litery ze znakami diakrytycznymi na zwykłe: ą → a, ł → l, é → e, ü → u.',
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
  label: 'WYCIĄGNIJ DANE',
  category: CATEGORY,
  description: 'Wyciąga z dowolnego tekstu adresy e-mail, linki albo liczby i wypisuje je po jednym w linii.',
  keywords: ['emails', 'e-mail', 'urls', 'links', 'numbers', 'find all', 'scrape', 'ip'],
  parameters: [
    {
      name: 'what',
      type: 'choice',
      choices: Object.keys(EXTRACT_PATTERNS),
      default: 'Adresy e-mail',
      description: 'Co wyciągnąć',
    },
    { name: 'unique', type: 'boolean', default: true, description: 'Każdy element wypisz tylko raz' },
  ],
  example: { input: 'Napisz na anna@example.com albo jan.kowalski@firma.pl.\nKopia: anna@example.com' },
  run: (text, p) => {
    const pattern = EXTRACT_PATTERNS[p.what] ?? EXTRACT_PATTERNS['Adresy e-mail'];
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
