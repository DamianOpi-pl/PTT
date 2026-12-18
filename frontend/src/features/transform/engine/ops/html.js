/**
 * Turning a piece of a web page (HTML) into plain text.
 */
const LINE_BREAK_TAGS_RE =
  /<br\s*\/?>|<\/(?:p|div|li|tr|h[1-6]|table|ul|ol|blockquote|section|article|header|footer|pre)\s*>/gi;
const TAG_RE = /<\/?[a-zA-Z][^<>]*>/g;
const ENTITY_RE = /&(#x[0-9a-f]+|#\d+|[a-z]+\d*);/gi;
const SPACES_RE = /[ \t\u00A0]+/g;
const MANY_NEWLINES_RE = /\n{3,}/g;
const HEX_PREFIX_LENGTH = 2;
const MAX_CODE_POINT = 0x10ffff;

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
  ndash: '–', mdash: '—', hellip: '…', copy: '©', reg: '®', trade: '™', euro: '€',
  laquo: '«', raquo: '»', bdquo: '„', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’',
  oacute: 'ó', Oacute: 'Ó', deg: '°', middot: '·', bull: '•',
};

// Content that is never meant to be read: [opening text, closing text]
const HIDDEN_BLOCKS = [
  ['<!--', '-->'],
  ['<script', '</script>'],
  ['<style', '</style>'],
];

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
    return NAMED_ENTITIES[body] ?? NAMED_ENTITIES[body.toLowerCase()] ?? match;
  }
  const isHex = body[1] === 'x' || body[1] === 'X';
  const code = isHex ? Number.parseInt(body.slice(HEX_PREFIX_LENGTH), 16) : Number.parseInt(body.slice(1), 10);
  return Number.isInteger(code) && code > 0 && code <= MAX_CODE_POINT ? String.fromCodePoint(code) : match;
}

export const stripHtml = {
  name: 'strip_html',
  label: 'REMOVE HTML',
  category: 'Text',
  description:
    'Turns a piece of a web page or an e-mail (HTML) into plain text: removes the tags and keeps the words.',
  keywords: ['tags', 'html to text', 'web page', 'markup', 'strip', 'plain text', 'entities', '&nbsp;', '&amp;'],
  parameters: [],
  example: { input: '<p>Hello <b>world</b> &amp; friends!</p><ul><li>one</li><li>two</li></ul>' },
  run: (text) => {
    const visible = HIDDEN_BLOCKS.reduce(removeBlocks, text.replace(/\r\n?/g, '\n'));
    return visible
      .replace(LINE_BREAK_TAGS_RE, '\n')
      .replace(TAG_RE, '')
      .replace(ENTITY_RE, decodeEntity)
      .split('\n')
      .map((line) => line.replace(SPACES_RE, ' ').trim())
      .join('\n')
      .replace(MANY_NEWLINES_RE, '\n\n')
      .trim();
  },
};
