/**
 * Operations for lists and table-like data (CSV exports, spreadsheets, JSON).
 */
import { OperationError, joinLines, mapLines, splitLines } from '../textUtils.js';

const CATEGORY = 'Data';

const DELIMITERS = {
  'Auto-detect': null,
  'Comma (,)': ',',
  'Semicolon (;)': ';',
  Tab: '\t',
  'Pipe (|)': '|',
  Space: ' ',
};
const AUTO_CANDIDATES = ['\t', ';', ',', '|'];

function sqlQuote(item) {
  return `'${item.replaceAll("'", "''")}'`;
}

const LIST_FORMATS = {
  "'a', 'b', 'c'": (items) => items.map(sqlQuote).join(', '),
  '"a", "b", "c"': (items) => items.map((item) => JSON.stringify(item)).join(', '),
  "SQL: IN ('a', 'b', 'c')": (items) => `IN (${items.map(sqlQuote).join(', ')})`,
  'JSON: ["a", "b", "c"]': (items) => JSON.stringify(items),
  'a; b; c': (items) => items.join('; '),
};

function countOccurrences(line, delimiter) {
  return line.split(delimiter).length - 1;
}

export function detectDelimiter(lines) {
  const sample = lines.find((line) => line.trim() !== '') ?? '';
  const best = AUTO_CANDIDATES.map((delimiter) => ({
    delimiter,
    count: countOccurrences(sample, delimiter),
  })).sort((a, b) => b.count - a.count)[0];
  if (best.count === 0) {
    throw new OperationError(
      'Could not tell how the columns are separated. Choose the separator from the list.'
    );
  }
  return best.delimiter;
}

/** Split one row into cells; understands "quoted, cells" as used in CSV files. */
export function parseRow(line, delimiter) {
  if (delimiter === ' ') {
    return line.trim().split(/\s+/);
  }
  const cells = [];
  let current = '';
  let quoted = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else if (ch === '"') {
        quoted = false;
      } else {
        current += ch;
      }
    } else if (ch === '"' && current === '') {
      quoted = true;
    } else if (ch === delimiter) {
      cells.push(current);
      current = '';
    } else {
      current += ch;
    }
  }
  return [...cells, current];
}

/** "1, 3-5" -> [0, 2, 3, 4] */
export function parseColumnSpec(spec) {
  const columns = String(spec)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const [from, to = from] = part.split('-').map((n) => Number.parseInt(n, 10));
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from) {
        return [Number.NaN];
      }
      return Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
    });
  if (columns.length === 0 || columns.some(Number.isNaN)) {
    throw new OperationError('Type the column number, for example 2, or several like 1,3 or 2-4.');
  }
  return columns;
}

function columnWidths(rows) {
  const widths = [];
  for (const row of rows) {
    row.forEach((cell, i) => {
      widths[i] = Math.max(widths[i] ?? 0, cell.length);
    });
  }
  return widths;
}

const DELIMITER_PARAM = {
  name: 'delimiter',
  type: 'choice',
  choices: Object.keys(DELIMITERS),
  default: 'Auto-detect',
  description: 'What separates the columns',
};

const extractColumn = {
  name: 'extract_column',
  label: 'PICK COLUMNS',
  category: CATEGORY,
  description:
    'Takes one or more columns out of table-like text, such as a CSV export or data copied from a spreadsheet.',
  keywords: ['csv', 'excel', 'spreadsheet', 'table', 'cut', 'field', 'tsv', 'column'],
  parameters: [
    { name: 'columns', type: 'string', default: '1', description: 'Column number(s)', hint: 'Examples: 2   or   1,3   or   2-4' },
    DELIMITER_PARAM,
  ],
  example: { input: 'name;email;city\nAnna;anna@example.com;Kraków\nJan;jan@example.com;Gdańsk', params: { columns: '2' } },
  run: (text, p) => {
    const columns = parseColumnSpec(p.columns);
    return mapLines(text, (lines) => {
      if (lines.length === 0) return lines;
      const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(lines);
      return lines.map((line) => {
        if (line.trim() === '') return line;
        const cells = parseRow(line, delimiter);
        return columns.map((index) => cells[index] ?? '').join(delimiter);
      });
    });
  },
};

const wrapList = {
  name: 'wrap_list',
  label: 'LIST → QUOTED',
  category: CATEGORY,
  description:
    'Turns a list (one item per line) into a single quoted, comma-separated line — ready for a database query, a formula or code.',
  keywords: ['sql in', 'quotes', 'array', 'comma separated', 'excel column', 'json array', 'ids'],
  parameters: [
    {
      name: 'format',
      type: 'choice',
      choices: Object.keys(LIST_FORMATS),
      default: "'a', 'b', 'c'",
      description: 'How the result should look',
    },
  ],
  example: { input: 'apple\nbanana\ncherry' },
  run: (text, p) => {
    const items = splitLines(text).lines.map((line) => line.trim()).filter(Boolean);
    const format = LIST_FORMATS[p.format] ?? LIST_FORMATS["'a', 'b', 'c'"];
    return format(items);
  },
};

const alignColumns = {
  name: 'align_columns',
  label: 'ALIGN TABLE',
  category: CATEGORY,
  description: 'Lines up the columns of CSV-like data so it is easy to read as a table.',
  keywords: ['csv', 'pretty table', 'columns', 'readable', 'spreadsheet', 'format table'],
  parameters: [DELIMITER_PARAM],
  example: { input: 'name,city,age\nAnna,Kraków,31\nJan,Gdańsk,7' },
  run: (text, p) => {
    const { lines, eol, trailingNewline } = splitLines(text);
    if (lines.length === 0) return '';
    const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(lines);
    const rows = lines.map((line) => (line.trim() === '' ? [] : parseRow(line, delimiter)));
    const widths = columnWidths(rows);
    const aligned = rows.map((row) =>
      row.map((cell, i) => (i === row.length - 1 ? cell : cell.padEnd(widths[i]))).join('  ')
    );
    return joinLines(aligned, { eol, trailingNewline });
  },
};

const formatJson = {
  name: 'format_json',
  label: 'FORMAT JSON',
  category: CATEGORY,
  description: 'Makes JSON data easy to read (or squeezes it into one line) and tells you if it is broken.',
  keywords: ['pretty print', 'beautify', 'minify', 'validate', 'indent'],
  parameters: [
    {
      name: 'mode',
      type: 'choice',
      choices: ['Readable (indented)', 'Compact (one line)'],
      default: 'Readable (indented)',
      description: 'Output style',
    },
  ],
  example: { input: '{"name":"Anna","tags":["a","b"],"active":true}' },
  run: (text, p) => {
    if (text.trim() === '') return '';
    try {
      const value = JSON.parse(text);
      return p.mode === 'Compact (one line)' ? JSON.stringify(value) : JSON.stringify(value, null, 2);
    } catch (error) {
      throw new OperationError(`This is not valid JSON: ${error.message}`);
    }
  },
};

export const DATA_OPERATIONS = [extractColumn, wrapList, alignColumns, formatJson];
