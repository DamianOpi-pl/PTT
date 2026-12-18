/**
 * Reading and saving text files in the browser.
 */
export const MAX_FILE_BYTES = 150 * 1024 * 1024;
const FALLBACK_ENCODING = 'windows-1250';
const BINARY_SAMPLE_BYTES = 8000;
/** Encodings the user can pick when the letters of an opened file look wrong. */
export const ENCODING_CHOICES = ['UTF-8', 'Windows-1250', 'ISO-8859-2', 'Windows-1252', 'UTF-16'];

/** Error whose message can be shown to the user as-is. */
export class FileReadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FileReadError';
  }
}

export function formatCount(value) {
  return value.toLocaleString('pl-PL');
}

export function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function utf16Encoding(bytes) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
  return null;
}

const REPLACEMENT_RE = /\uFFFD/g;
// A mostly-valid UTF-8 file may contain this few damaged bytes and still be read as UTF-8.
const BYTES_PER_TOLERATED_ERROR = 2000;
// Where ą ś ź Ą Ś Ź live in each encoding; these bytes tell the two apart.
const WINDOWS_1250_LETTERS = new Set([0xb9, 0x9c, 0x9f, 0xa5, 0x8c, 0x8f]);
const ISO_8859_2_LETTERS = new Set([0xb1, 0xb6, 0xbc, 0xa1, 0xa6, 0xac]);

function looksBinary(bytes) {
  return bytes.subarray(0, BINARY_SAMPLE_BYTES).includes(0);
}

/**
 * Turn file bytes into text. Tries UTF-8 first and falls back to Windows-1250,
 * which is how older Polish/Central European files are usually saved.
 */
export function decodeBytes(bytes, forcedEncoding) {
  if (forcedEncoding) {
    if (!ENCODING_CHOICES.includes(forcedEncoding)) {
      throw new FileReadError(`Nieznane kodowanie: ${forcedEncoding}`);
    }
    return { text: new TextDecoder(forcedEncoding.toLowerCase()).decode(bytes), encoding: forcedEncoding };
  }
  const utf16 = utf16Encoding(bytes);
  if (utf16) {
    return { text: new TextDecoder(utf16).decode(bytes), encoding: 'UTF-16' };
  }
  if (looksBinary(bytes)) {
    throw new FileReadError(
      'To nie wygląda na plik tekstowy (może to obraz, PDF, plik Excela albo Worda). Zapisz go najpierw jako .txt lub .csv.'
    );
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
  } catch {
    return decodeLegacy(bytes);
  }
}

function countBytes(bytes, wanted) {
  let count = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    if (wanted.has(bytes[i])) count += 1;
  }
  return count;
}

/** The file is not clean UTF-8: decide between "UTF-8 with a few damaged bytes" and an older encoding. */
function decodeLegacy(bytes) {
  const lenient = new TextDecoder('utf-8').decode(bytes);
  const damaged = lenient.match(REPLACEMENT_RE)?.length ?? 0;
  if (damaged <= bytes.length / BYTES_PER_TOLERATED_ERROR) {
    return { text: lenient, encoding: 'UTF-8' };
  }
  const isIso = countBytes(bytes, ISO_8859_2_LETTERS) > countBytes(bytes, WINDOWS_1250_LETTERS);
  return isIso
    ? { text: new TextDecoder('iso-8859-2').decode(bytes), encoding: 'ISO-8859-2' }
    : { text: new TextDecoder(FALLBACK_ENCODING).decode(bytes), encoding: 'Windows-1250' };
}

export async function readTextFile(file, forcedEncoding) {
  if (file.size > MAX_FILE_BYTES) {
    throw new FileReadError(
      `Ten plik jest za duży (${formatBytes(file.size)}). Limit to ${formatBytes(MAX_FILE_BYTES)}.`
    );
  }
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new FileReadError('Nie udało się odczytać pliku. Spróbuj ponownie.');
  }
  return decodeBytes(new Uint8Array(buffer), forcedEncoding);
}

const REVOKE_DELAY_MS = 30_000;

export function downloadText(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  // Some browsers cancel a large download if the link is released straight away.
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
