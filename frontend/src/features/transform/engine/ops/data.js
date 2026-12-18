/**
 * Operations for lists and table-like data (CSV exports, spreadsheets, JSON).
 */
import { reformatJson } from './jsonFormat.js';
import { OperationError, compareKey, joinLines, mapLines, splitLines } from '../textUtils.js';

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
const MAX_COLUMN = 10000;
const BOM_RE = /^\uFEFF/;

export function parseColumnSpec(spec) {
  const columns = String(spec)
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean)
    .flatMap((part) => {
      const [from, to = from] = part.split('-').map((n) => Number.parseInt(n, 10));
      if (!Number.isInteger(from) || !Number.isInteger(to) || from < 1 || to < from || to > MAX_COLUMN) {
        return [Number.NaN];
      }
      return Array.from({ length: to - from + 1 }, (_, i) => from - 1 + i);
    });
  if (columns.length === 0 || columns.some(Number.isNaN)) {
    throw new OperationError('Type the column number, for example 2, or several like 1,3 or 2-4.');
  }
  return columns;
}

/** Put cells back into one row, quoting the ones that would otherwise break the table. */
export function formatRow(cells, delimiter) {
  return cells
    .map((cell) =>
      cell.includes(delimiter) || cell.includes('"') ? `"${cell.replaceAll('"', '""')}"` : cell
    )
    .join(delimiter);
}

function parseSingleColumn(spec) {
  const columns = parseColumnSpec(spec);
  if (columns.length !== 1) {
    throw new OperationError('Type just one column number here, for example 2.');
  }
  return columns[0];
}

/** Split rows into an optional header and the body, run `fn` on parsed body rows, and reassemble. */
function mapTable(text, p, fn) {
  return mapLines(text, (lines) => {
    if (lines.length === 0) return lines;
    const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(lines);
    const header = p.has_header ? lines.slice(0, 1) : [];
    const body = lines
      .slice(header.length)
      .filter((line) => line.trim() !== '')
      .map((line) => ({ line, cells: parseRow(line, delimiter) }));
    return [...header, ...fn(body).map((row) => row.line)];
  });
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
        return formatRow(columns.map((index) => cells[index] ?? ''), delimiter);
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
    const source = text.replace(BOM_RE, '');
    try {
      JSON.parse(source);
    } catch (error) {
      throw new OperationError(`This is not valid JSON: ${error.message}`);
    }
    return reformatJson(source, p.mode === 'Compact (one line)');
  },
};

const HEADER_PARAM = {
  name: 'has_header',
  type: 'boolean',
  default: true,
  description: 'The first row is a header (keep it on top)',
};

const TARGET_DELIMITERS = ['Comma (,)', 'Semicolon (;)', 'Tab', 'Pipe (|)'];

const convertDelimiter = {
  name: 'convert_delimiter',
  label: 'CHANGE SEPARATOR',
  category: CATEGORY,
  description:
    'Changes what separates the columns, e.g. semicolons to commas. Fixes CSV files that open in a single column in Excel.',
  keywords: ['csv', 'excel', 'semicolon', 'comma', 'tab', 'tsv', 'one column', 'delimiter', 'convert'],
  parameters: [
    { ...DELIMITER_PARAM, description: 'Current separator' },
    {
      name: 'to',
      type: 'choice',
      choices: TARGET_DELIMITERS,
      default: 'Comma (,)',
      description: 'New separator',
    },
  ],
  example: { input: 'name;city;note\nAnna;Kraków;likes tea, coffee' },
  run: (text, p) => {
    const target = DELIMITERS[p.to] ?? ',';
    return mapLines(text, (lines) => {
      if (lines.length === 0) return lines;
      const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(lines);
      return lines.map((line) => (line.trim() === '' ? line : formatRow(parseRow(line, delimiter), target)));
    });
  },
};

const dedupeByColumn = {
  name: 'dedupe_by_column',
  label: 'UNIQUE BY COLUMN',
  category: CATEGORY,
  description:
    'Removes rows that repeat a value in one column — for example, keeps only one row per e-mail address.',
  keywords: ['csv', 'excel', 'duplicates', 'duplicate rows', 'unique', 'email', 'distinct', 'column'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Column number to compare' },
    DELIMITER_PARAM,
    { name: 'case_insensitive', type: 'boolean', default: true, description: 'Treat "A@X.PL" and "a@x.pl" as the same' },
    HEADER_PARAM,
  ],
  example: {
    input: 'name;email\nAnna;anna@example.com\nJan;jan@example.com\nAnia;ANNA@example.com',
    params: { column: '2' },
  },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    return mapTable(text, p, (rows) => {
      const seen = new Set();
      return rows.filter((row) => {
        const key = compareKey(row.cells[index] ?? '', { caseInsensitive: p.case_insensitive, trim: true });
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    });
  },
};

const sortByColumn = {
  name: 'sort_by_column',
  label: 'SORT BY COLUMN',
  category: CATEGORY,
  description: 'Sorts the rows of a table by the values in one column. Numbers are sorted by value.',
  keywords: ['csv', 'excel', 'order rows', 'table', 'ascending', 'descending', 'column'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Column number to sort by' },
    DELIMITER_PARAM,
    { name: 'reverse', type: 'boolean', default: false, description: 'Reverse order (largest / Z first)' },
    HEADER_PARAM,
  ],
  example: { input: 'name,age\nJan,10\nAnna,9\nŻaneta,100', params: { column: '2' } },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'accent' });
    return mapTable(text, p, (rows) => {
      const sorted = [...rows].sort((a, b) => collator.compare(a.cells[index] ?? '', b.cells[index] ?? ''));
      return p.reverse ? sorted.reverse() : sorted;
    });
  },
};

const countByColumn = {
  name: 'count_by_column',
  label: 'COUNT BY COLUMN',
  category: CATEGORY,
  description:
    'Counts how many rows there are for each value in a column — for example, orders per city or people per department.',
  keywords: ['csv', 'excel', 'group', 'pivot', 'how many', 'frequency', 'per', 'summary', 'tally'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Column number to count' },
    DELIMITER_PARAM,
    { name: 'case_insensitive', type: 'boolean', default: true, description: 'Treat "Kraków" and "kraków" as the same' },
    { ...HEADER_PARAM, description: 'The first row is a header' },
  ],
  example: { input: 'city,name\nKraków,Anna\nGdańsk,Jan\nKraków,Ola', params: { column: '1' } },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    return mapLines(text, (lines) => {
      if (lines.length === 0) return lines;
      const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(lines);
      const rows = lines.filter((line) => line.trim() !== '').map((line) => parseRow(line, delimiter));
      const header = p.has_header ? rows.slice(0, 1) : [];
      const counts = new Map();
      for (const cells of rows.slice(header.length)) {
        const value = (cells[index] ?? '').trim();
        const key = compareKey(value, { caseInsensitive: p.case_insensitive, trim: true });
        const entry = counts.get(key);
        counts.set(key, { value: entry?.value ?? value, count: (entry?.count ?? 0) + 1 });
      }
      const sorted = [...counts.values()].sort((a, b) => b.count - a.count);
      return [
        ...header.map((cells) => formatRow([cells[index] ?? '', 'count'], delimiter)),
        ...sorted.map((entry) => formatRow([entry.value, String(entry.count)], delimiter)),
      ];
    });
  },
};

const NUMBER_CHARS_RE = /[^\d.,-]/g;
const TOTALS_DECIMALS = 6;

/** "1 234,50 zł", "$1,234.50" or "-4,5" -> a number; null when the cell holds no number. */
export function parseLooseNumber(cell) {
  const compact = cell.replace(NUMBER_CHARS_RE, '');
  if (!/\d/.test(compact)) return null;
  const lastComma = compact.lastIndexOf(',');
  const lastDot = compact.lastIndexOf('.');
  const commas = compact.split(',').length - 1;
  const dots = compact.split('.').length - 1;
  // With both marks the last one is the decimal mark; a mark used several times groups thousands.
  const decimalMark =
    commas > 0 && dots > 0 ? (lastComma > lastDot ? ',' : '.') : commas === 1 ? ',' : dots === 1 ? '.' : '';
  const normalized = [...compact]
    .map((ch) => (ch === decimalMark ? '.' : ch === ',' || ch === '.' ? '' : ch))
    .join('');
  const value = Number(normalized);
  return Number.isFinite(value) ? value : null;
}

function formatTotal(value) {
  return String(Number(value.toFixed(TOTALS_DECIMALS)));
}

const columnTotals = {
  name: 'column_totals',
  label: 'ADD UP A COLUMN',
  category: CATEGORY,
  description:
    'Adds up the numbers in one column and also shows the average, the smallest and the largest value.',
  keywords: ['sum', 'total', 'average', 'mean', 'min', 'max', 'csv', 'excel', 'calculate', 'add numbers'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Column number with the numbers' },
    DELIMITER_PARAM,
    { ...HEADER_PARAM, description: 'The first row is a header (skip it)' },
  ],
  example: { input: 'item;price\nCoffee;12,50\nTea;8\nCake;1 234,00', params: { column: '2' } },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    const { lines, eol, trailingNewline } = splitLines(text);
    const filled = lines.filter((line) => line.trim() !== '');
    if (filled.length === 0) return '';
    const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiter(filled);
    const cells = filled.slice(p.has_header ? 1 : 0).map((line) => parseRow(line, delimiter)[index] ?? '');
    const numbers = cells.map(parseLooseNumber).filter((value) => value !== null);
    if (numbers.length === 0) {
      throw new OperationError('There are no numbers in this column. Check the column number and the separator.');
    }
    const sum = numbers.reduce((total, value) => total + value, 0);
    const smallest = numbers.reduce((a, b) => Math.min(a, b));
    const largest = numbers.reduce((a, b) => Math.max(a, b));
    const skipped = cells.length - numbers.length;
    const report = [
      `Numbers found: ${numbers.length}`,
      `Sum: ${formatTotal(sum)}`,
      `Average: ${formatTotal(sum / numbers.length)}`,
      `Smallest: ${formatTotal(smallest)}`,
      `Largest: ${formatTotal(largest)}`,
      ...(skipped > 0 ? [`Skipped (not a number): ${skipped}`] : []),
    ];
    return joinLines(report, { eol, trailingNewline });
  },
};

export const DATA_OPERATIONS = [
  extractColumn,
  sortByColumn,
  dedupeByColumn,
  countByColumn,
  columnTotals,
  convertDelimiter,
  wrapList,
  alignColumns,
  formatJson,
];
