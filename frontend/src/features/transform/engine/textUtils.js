/**
 * Shared, pure text helpers used by every operation.
 * Nothing here touches the DOM, so it runs in the page, in a Web Worker and in Node tests.
 */

const LINE_BREAK_RE = /\r\n|\r|\n/;
const ESCAPE_RE = /\\(\\|n|t|r)/g;
const ESCAPE_MAP = { '\\': '\\', n: '\n', t: '\t', r: '\r' };
const SURROGATE_PAIR_RE = /[\uD800-\uDBFF][\uDC00-\uDFFF]/g;
const SPACE_CODES = new Set([9, 10, 11, 12, 13, 32, 0xa0, 0x1680, 0x2028, 0x2029, 0x202f, 0x205f, 0x3000, 0xfeff]);
const EN_QUAD = 0x2000;
const HAIR_SPACE = 0x200a;

function isSpaceCode(code) {
  return SPACE_CODES.has(code) || (code >= EN_QUAD && code <= HAIR_SPACE);
}

/** Counts words with a plain loop: a regex match would build one string per word (GBs on huge texts). */
function countWords(text) {
  let words = 0;
  let inWord = false;
  for (let i = 0; i < text.length; i += 1) {
    const space = isSpaceCode(text.charCodeAt(i));
    if (!space && !inWord) words += 1;
    inWord = !space;
  }
  return words;
}

/**
 * Split text into lines while remembering how it was written,
 * so the result can keep the original line-ending style.
 */
export function splitLines(text) {
  if (text === '') {
    return { lines: [], eol: '\n', trailingNewline: false };
  }
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const parts = text.split(LINE_BREAK_RE);
  const trailingNewline = parts.length > 1 && parts[parts.length - 1] === '';
  return {
    lines: trailingNewline ? parts.slice(0, -1) : parts,
    eol,
    trailingNewline,
  };
}

export function joinLines(lines, { eol = '\n', trailingNewline = false } = {}) {
  const body = lines.join(eol);
  return trailingNewline && lines.length > 0 ? body + eol : body;
}

/** Apply `fn(lines) -> lines` and put the text back together the way it came in. */
export function mapLines(text, fn) {
  const parsed = splitLines(text);
  return joinLines(fn(parsed.lines), parsed);
}

/** Turn typed `\n`, `\t`, `\r`, `\\` into the real characters. */
export function decodeEscapes(value) {
  return String(value ?? '').replace(ESCAPE_RE, (_, ch) => ESCAPE_MAP[ch]);
}

export function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Key used to decide whether two lines are "the same". */
export function compareKey(line, { caseInsensitive = false, trim = false } = {}) {
  const normalized = line.normalize('NFC');
  const trimmed = trim ? normalized.trim() : normalized;
  return caseInsensitive ? trimmed.toLowerCase() : trimmed;
}

export function countStats(text) {
  if (!text) {
    return { lines: 0, words: 0, characters: 0 };
  }
  const surrogatePairs = text.match(SURROGATE_PAIR_RE)?.length ?? 0;
  return {
    lines: splitLines(text).lines.length,
    words: countWords(text),
    characters: text.length - surrogatePairs,
  };
}

function hashSeed(seed) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i += 1) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return h >>> 0;
}

/** Random number generator; repeatable when a seed is given. */
export function createRandom(seed) {
  if (!seed) {
    return Math.random;
  }
  let state = hashSeed(String(seed));
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Error whose message is safe and helpful to show to the user as-is. */
export class OperationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'OperationError';
  }
}
