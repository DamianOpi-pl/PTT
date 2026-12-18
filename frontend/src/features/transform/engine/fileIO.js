/**
 * Reading and saving text files in the browser.
 */
export const MAX_FILE_BYTES = 150 * 1024 * 1024;
const FALLBACK_ENCODING = 'windows-1250';
const BINARY_SAMPLE_BYTES = 8000;

/** Error whose message can be shown to the user as-is. */
export class FileReadError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FileReadError';
  }
}

export function formatCount(value) {
  return value.toLocaleString('en-US');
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

function looksBinary(bytes) {
  return bytes.subarray(0, BINARY_SAMPLE_BYTES).includes(0);
}

/**
 * Turn file bytes into text. Tries UTF-8 first and falls back to Windows-1250,
 * which is how older Polish/Central European files are usually saved.
 */
export function decodeBytes(bytes) {
  const utf16 = utf16Encoding(bytes);
  if (utf16) {
    return { text: new TextDecoder(utf16).decode(bytes), encoding: 'UTF-16' };
  }
  if (looksBinary(bytes)) {
    throw new FileReadError(
      'This does not look like a text file (it may be an image, PDF, Excel or Word file). Save it as .txt or .csv first.'
    );
  }
  try {
    return { text: new TextDecoder('utf-8', { fatal: true }).decode(bytes), encoding: 'UTF-8' };
  } catch {
    return { text: new TextDecoder(FALLBACK_ENCODING).decode(bytes), encoding: 'Windows-1250' };
  }
}

export async function readTextFile(file) {
  if (file.size > MAX_FILE_BYTES) {
    throw new FileReadError(
      `This file is too large (${formatBytes(file.size)}). The limit is ${formatBytes(MAX_FILE_BYTES)}.`
    );
  }
  let buffer;
  try {
    buffer = await file.arrayBuffer();
  } catch {
    throw new FileReadError('The file could not be read. Please try again.');
  }
  return decodeBytes(new Uint8Array(buffer));
}

export function downloadText(text, filename) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
