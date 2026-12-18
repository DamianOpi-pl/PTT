/**
 * Turning a piece of a web page (HTML) into plain text.
 */
const LINE_BREAK_TAGS_RE =
  /<(?:br|hr)\s*\/?>|<\/(?:p|div|li|tr|h[1-6]|table|ul|ol|dt|dd|blockquote|section|article|header|footer|pre)\s*>/gi;
const CELL_END_RE = /<\/t[dh]\s*>/gi;
// A tag may contain quoted attribute values, and those may contain ">".
const TAG_RE = /<\/?[a-zA-Z](?:"[^"<]*"|'[^'<]*'|[^<>"'])*["']?>|<[!?][^<>]*>/g;
const WHITESPACE_RE = /\s+/g;
const AROUND_TAB_RE = / *\t */g;
const ENTITY_RE = /&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi;
const SPACES_RE = /[ \u00A0]+/g;
const MANY_NEWLINES_RE = /\n{3,}/g;
const HEX_PREFIX_LENGTH = 2;
const MAX_CODE_POINT = 0x10ffff;

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™', euro: '€',
  laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
  deg: '°', middot: '·', bull: '•', times: '×', divide: '÷', plusmn: '±', frac12: '½',
  pound: '£', yen: '¥', cent: '¢', sect: '§', para: '¶', szlig: 'ß',
};

// Accented letters: "&eacute;" -> é and, with a capital first letter, "&Eacute;" -> É.
const LETTER_ENTITIES = {
  aacute: 'á', agrave: 'à', acirc: 'â', auml: 'ä', atilde: 'ã', aring: 'å', aogon: 'ą',
  eacute: 'é', egrave: 'è', ecirc: 'ê', euml: 'ë', eogon: 'ę',
  iacute: 'í', igrave: 'ì', icirc: 'î', iuml: 'ï',
  oacute: 'ó', ograve: 'ò', ocirc: 'ô', ouml: 'ö', otilde: 'õ', oslash: 'ø',
  uacute: 'ú', ugrave: 'ù', ucirc: 'û', uuml: 'ü',
  ccedil: 'ç', cacute: 'ć', ntilde: 'ñ', nacute: 'ń', sacute: 'ś', scaron: 'š',
  zacute: 'ź', zdot: 'ż', zcaron: 'ž', lstrok: 'ł', yacute: 'ý',
};

const ENTITIES = {
  ...NAMED_ENTITIES,
  ...LETTER_ENTITIES,
  ...Object.fromEntries(
    Object.entries(LETTER_ENTITIES).map(([name, letter]) => [
      name[0].toUpperCase() + name.slice(1),
      letter.toUpperCase(),
    ])
  ),
};

// Content that is never meant to be read: [opening text, closing text]
const HIDDEN_BLOCKS = [
  ['<!--', '-->'],
  ['<script', '</script>'],
  ['<style', '</style>'],
  ['<title', '</title>'],
];
// With these tags present the text is a real page, where line breaks in the source mean nothing.
const PAGE_MARKUP_RE = /<(?:br|p|div|table|tr|li|h[1-6]|body|html)\b/i;

/** Cut out everything between `open` and `close` (to the end of the text if never closed). */
function removeBlocks(text, [open, close]) {
  const lower = text.toLowerCase();
  // Lower-casing can change the length for a few exotic letters; then search as typed.
  const haystack = lower.length === text.length ? lower : text;
  const kept = [];
  let position = 0;
  let start = haystack.indexOf(open, position);
  while (start !== -1) {
    kept.push(text.slice(position, start));
    const end = haystack.indexOf(close, start);
    position = end === -1 ? text.length : end + close.length;
    start = haystack.indexOf(open, position);
  }
  kept.push(text.slice(position));
  return kept.join('');
}

function decodeEntity(match, body) {
  if (body[0] !== '#') {
    return ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? match;
  }
  const isHex = body[1] === 'x' || body[1] === 'X';
  const code = isHex ? Number.parseInt(body.slice(HEX_PREFIX_LENGTH), 16) : Number.parseInt(body.slice(1), 10);
  return Number.isInteger(code) && code > 0 && code <= MAX_CODE_POINT ? String.fromCodePoint(code) : match;
}

export const stripHtml = {
  name: 'strip_html',
  label: 'USUŃ HTML',
  category: 'Tekst',
  description:
    'Zamienia fragment strony internetowej lub e-maila (HTML) na zwykły tekst: usuwa znaczniki, a zostawia słowa.',
  keywords: ['tags', 'html to text', 'web page', 'markup', 'strip', 'plain text', 'entities', '&nbsp;', '&amp;'],
  parameters: [],
  example: { input: '<p>Witaj <b>świecie</b> &amp; przyjaciele!</p><ul><li>jeden</li><li>dwa</li></ul>' },
  run: (text) => {
    const visible = HIDDEN_BLOCKS.reduce(removeBlocks, text.replace(/\r\n?/g, '\n'));
    const flowed = PAGE_MARKUP_RE.test(visible) ? visible.replace(WHITESPACE_RE, ' ') : visible;
    return flowed
      .replace(LINE_BREAK_TAGS_RE, '\n')
      .replace(CELL_END_RE, '\t')
      .replace(TAG_RE, '')
      .replace(ENTITY_RE, decodeEntity)
      .split('\n')
      .map((line) => line.replace(SPACES_RE, ' ').replace(AROUND_TAB_RE, '\t').trim())
      .filter((line, index, lines) => line !== '' || lines[index - 1] !== '')
      .join('\n')
      .replace(MANY_NEWLINES_RE, '\n\n')
      .trim();
  },
};
