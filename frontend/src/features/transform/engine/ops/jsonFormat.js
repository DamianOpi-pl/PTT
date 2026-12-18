/**
 * Re-indents JSON without re-creating the values, so nothing in the data changes:
 * long ID numbers keep every digit, 1.10 stays 1.10, repeated keys are kept.
 * (JSON.parse + JSON.stringify would silently alter all three.)
 */
const INDENT = '  ';
const WHITESPACE = new Set([' ', '\t', '\n', '\r']);
const OPENERS = new Set(['{', '[']);
const CLOSERS = new Set(['}', ']']);

/** Index just past the string literal that starts at `start` (which holds the opening quote). */
function endOfString(text, start) {
  let i = start + 1;
  while (i < text.length && text[i] !== '"') {
    i += text[i] === '\\' ? 2 : 1;
  }
  return i + 1;
}

function skipWhitespace(text, start) {
  let i = start;
  while (i < text.length && WHITESPACE.has(text[i])) i += 1;
  return i;
}

/**
 * @param {string} text  JSON that has already been checked with JSON.parse
 * @param {boolean} compact  one line without spaces instead of indented
 */
export function reformatJson(text, compact) {
  const parts = [];
  let depth = 0;
  let i = skipWhitespace(text, 0);
  const newline = () => (compact ? '' : `\n${INDENT.repeat(depth)}`);

  while (i < text.length) {
    const ch = text[i];
    if (ch === '"') {
      const end = endOfString(text, i);
      parts.push(text.slice(i, end));
      i = end;
    } else if (OPENERS.has(ch)) {
      const next = skipWhitespace(text, i + 1);
      if (CLOSERS.has(text[next])) {
        parts.push(ch, text[next]);
        i = next + 1;
      } else {
        depth += 1;
        parts.push(ch, newline());
        i = next;
      }
    } else if (CLOSERS.has(ch)) {
      depth -= 1;
      parts.push(newline(), ch);
      i += 1;
    } else if (ch === ',') {
      parts.push(',', newline());
      i += 1;
    } else if (ch === ':') {
      parts.push(compact ? ':' : ': ');
      i += 1;
    } else if (WHITESPACE.has(ch)) {
      i = skipWhitespace(text, i);
    } else {
      // A number, true, false or null: copy it exactly as written.
      let end = i;
      while (end < text.length && !WHITESPACE.has(text[end]) && !',:]}'.includes(text[end])) end += 1;
      parts.push(text.slice(i, end));
      i = end;
    }
  }
  return parts.join('');
}
