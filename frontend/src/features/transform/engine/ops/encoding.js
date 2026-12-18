/**
 * Encoding / decoding operations.
 */
import { OperationError, mapLines } from '../textUtils.js';

const CATEGORY = 'Kodowanie';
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
  label: 'ZAKODUJ BASE64',
  category: CATEGORY,
  description: 'Zamienia tekst na Base64 — format używany do bezpiecznego przesyłania danych przez systemy, które przyjmują tylko zwykłe litery.',
  keywords: ['b64', 'encode'],
  parameters: [
    {
      name: 'url_safe',
      type: 'boolean',
      default: false,
      description: 'Wersja bezpieczna dla adresów stron (używa - i _ zamiast + i /)',
    },
  ],
  example: { input: 'Witaj, Świecie!' },
  run: (text, p) => {
    const encoded = btoa(bytesToBinary(new TextEncoder().encode(text)));
    return p.url_safe ? encoded.replaceAll('+', '-').replaceAll('/', '_') : encoded;
  },
};

const base64Decode = {
  name: 'base64_decode',
  label: 'ODKODUJ BASE64',
  category: CATEGORY,
  description: 'Zamienia Base64 z powrotem na czytelny tekst.',
  keywords: ['b64', 'decode'],
  parameters: [],
  example: { input: 'SGVsbG8sIFdvcmxkIQ==' },
  run: (text) => {
    const compact = text.replace(/\s+/g, '').replaceAll('-', '+').replaceAll('_', '/');
    if (compact === '') return '';
    if (!BASE64_RE.test(compact)) {
      throw new OperationError('To nie wygląda na Base64: tekst zawiera znaki, których Base64 nigdy nie używa.');
    }
    const unpadded = compact.replace(/=+$/, '');
    if (unpadded.length % 4 === 1) {
      throw new OperationError('Ten tekst Base64 jest niekompletny — wygląda na to, że brakuje jego części.');
    }
    const bytes = binaryToBytes(atob(unpadded.padEnd(Math.ceil(unpadded.length / 4) * 4, '=')));
    try {
      return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    } catch {
      throw new OperationError('Ten Base64 zawiera plik (dane binarne), a nie tekst, więc nie da się go tu pokazać.');
    }
  },
};

const EACH_LINE_PARAM = {
  name: 'each_line',
  type: 'boolean',
  default: true,
  description: 'Każdą linię traktuj osobno (zachowuje podział na linie)',
};

const urlEncode = {
  name: 'url_encode',
  label: 'ZAKODUJ ADRES URL',
  category: CATEGORY,
  description: 'Sprawia, że tekst można bezpiecznie wstawić do adresu strony (spacje stają się %20 itd.).',
  keywords: ['percent', 'escape', 'query string', 'link'],
  parameters: [
    {
      name: 'safe_chars',
      type: 'string',
      default: '',
      description: 'Znaki, których nie zmieniać, np. /:',
    },
    EACH_LINE_PARAM,
  ],
  example: { input: 'witaj świecie & reszta' },
  run: (text, p) =>
    p.each_line
      ? mapLines(text, (lines) => lines.map((line) => percentEncode(line, p.safe_chars)))
      : percentEncode(text, p.safe_chars),
};

const urlDecode = {
  name: 'url_decode',
  label: 'ODKODUJ ADRES URL',
  category: CATEGORY,
  description: 'Zamienia kody typu %20 z adresu strony z powrotem na czytelny tekst.',
  keywords: ['percent', 'unescape', 'query string', 'link'],
  parameters: [
    {
      name: 'plus_as_space',
      type: 'boolean',
      default: false,
      description: 'Traktuj + jako spację (tak jest w danych z formularzy i linkach wyszukiwania)',
    },
  ],
  example: { input: 'witaj%20%C5%9Bwiecie%20%26%20reszta' },
  run: (text, p) => percentDecode(p.plus_as_space ? text.replaceAll('+', ' ') : text),
};

export const ENCODING_OPERATIONS = [base64Encode, base64Decode, urlEncode, urlDecode];
