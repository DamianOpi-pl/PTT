/**
 * Encoding / decoding operations.
 */
import { OperationError, mapLines } from '../textUtils.js';

const CATEGORY = 'Encoding';
const CHUNK = 0x8000;
const BASE64_RE = /^[A-Za-z0-9+/]*={0,2}$/;
const PERCENT_RUN_RE = /(?:%[0-9A-Fa-f]{2})+/g;
// encodeURIComponent leaves these alone; encode them too so the result is safe everywhere.
const EXTRA_RESERVED_RE = /[!'()*]/g;

function bytesToBinary(bytes) {
  const chunks = [];
  for (let i = 0; i < bytes.length; i += CHUNK) {
    chunks.push(String.fromCharCode(...bytes.subarray(i, i + CHUNK)));
  }
  return chunks.join('');
}

function binaryToBytes(binary) {
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

// Half of a damaged emoji; encodeURIComponent refuses it, so it becomes the "unknown character" mark.
const LONE_SURROGATE_RE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

function percentEncode(text, safeChars) {
  const encoded = encodeURIComponent(text.replace(LONE_SURROGATE_RE, '\uFFFD')).replace(
    EXTRA_RESERVED_RE,
    (ch) => `%${ch.charCodeAt(0).toString(16).toUpperCase()}`
  );
  return [...new Set(safeChars)].reduce(
    (result, ch) => result.replaceAll(encodeURIComponent(ch), ch),
    encoded
  );
}

function percentDecode(text) {
  return text.replace(PERCENT_RUN_RE, (run) => {
    try {
      return decodeURIComponent(run);
    } catch {
      return run;
    }
  });
}

const base64Encode = {
  name: 'base64_encode',
  label: 'BASE64 ENCODE',
  category: CATEGORY,
  description: 'Converts text to Base64, a format used to send data safely through systems that only accept plain letters.',
  keywords: ['b64', 'encode'],
  parameters: [
    {
      name: 'url_safe',
      type: 'boolean',
      default: false,
      description: 'Web-address-safe version (uses - and _ instead of + and /)',
    },
  ],
  example: { input: 'Hello, World!' },
  run: (text, p) => {
    const encoded = btoa(bytesToBinary(new TextEncoder().encode(text)));
    return p.url_safe ? encoded.replaceAll('+', '-').replaceAll('/', '_') : encoded;
  },
};

const base64Decode = {
  name: 'base64_decode',
  label: 'BASE64 DECODE',
  category: CATEGORY,
  description: 'Turns Base64 back into readable text.',
  keywords: ['b64', 'decode'],
  parameters: [],
  example: { input: 'SGVsbG8sIFdvcmxkIQ==' },
  run: (text) => {
    const compact = text.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/');
    if (compact === '') return '';
    if (!BASE64_RE.test(compact)) {
      throw new OperationError('This does not look like Base64: it contains characters Base64 never uses.');
    }
    const unpadded = compact.replace(/=+$/, '');
    if (unpadded.length % 4 === 1) {
      throw new OperationError('This Base64 text is incomplete — a part seems to be missing.');
    }
    const bytes = binaryToBytes(atob(unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, '=')));
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new OperationError('This Base64 holds a file (binary data), not text, so it cannot be shown here.');
    }
  },
};

const EACH_LINE_PARAM = {
  name: 'each_line',
  type: 'boolean',
  default: true,
  description: 'Handle each line separately (keeps line breaks)',
};

const urlEncode = {
  name: 'url_encode',
  label: 'URL ENCODE',
  category: CATEGORY,
  description: 'Makes text safe to put inside a web address (spaces become %20, and so on).',
  keywords: ['percent', 'escape', 'query string', 'link'],
  parameters: [
    {
      name: 'safe_chars',
      type: 'string',
      default: '',
      description: 'Characters to leave unchanged, e.g. /:',
    },
    EACH_LINE_PARAM,
  ],
  example: { input: 'hello world & more' },
  run: (text, p) =>
    p.each_line
      ? mapLines(text, (lines) => lines.map((line) => percentEncode(line, p.safe_chars)))
      : percentEncode(text, p.safe_chars),
};

const urlDecode = {
  name: 'url_decode',
  label: 'URL DECODE',
  category: CATEGORY,
  description: 'Turns %20-style codes from a web address back into readable text.',
  keywords: ['percent', 'unescape', 'query string', 'link'],
  parameters: [
    {
      name: 'plus_as_space',
      type: 'boolean',
      default: false,
      description: 'Treat + as a space (used in form data and search links)',
    },
  ],
  example: { input: 'hello%20world%20%26%20more' },
  run: (text, p) => percentDecode(p.plus_as_space ? text.replaceAll('+', ' ') : text),
};

export const ENCODING_OPERATIONS = [base64Encode, base64Decode, urlEncode, urlDecode];
