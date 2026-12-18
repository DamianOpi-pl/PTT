/**
 * Operations for lists and table-like data (CSV exports, spreadsheets, JSON).
 */
import { reformatJson } from './jsonFormat.js';
import { OperationError, compareKey, decodeEscapes, joinLines, mapLines, splitLines } from '../textUtils.js';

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

const DETECT_SAMPLE_LINES = 50;
// Rows may be ragged, but a comma is also a decimal mark, so it has to show up almost everywhere.
const MIN_SHARE_OF_LINES = 0.5;
const MIN_SHARE_FOR_COMMA = 0.9;
const MIN_WIDE_COLUMNS = 3;

/**
 * Work out the separator from the first rows: it has to split (nearly) every row, and a separator
 * that gives every row the same number of cells wins. A list such as "12,5 / 8 / 3,10" has no
 * separator at all, so it is not mistaken for a two-column table.
 */
export function detectDelimiter(lines) {
  const sample = lines.filter((line) => line.trim() !== '').slice(0, DETECT_SAMPLE_LINES);
  const candidates = AUTO_CANDIDATES.map((delimiter) => {
    const sizes = sample.map((line) => parseRow(line, delimiter).length);
    return {
      delimiter,
      columns: Math.max(0, ...sizes),
      regular: sizes.every((size) => size === sizes[0]),
      // Every row that is split at all has the same 3+ cells: a table, not a list of decimals.
      wideTable: new Set(sizes.filter((size) => size > 1)).size === 1 && Math.max(0, ...sizes) >= MIN_WIDE_COLUMNS,
      share: sizes.filter((size) => size > 1).length / Math.max(1, sizes.length),
    };
  }).filter(
    (candidate) =>
      candidate.share >=
      (candidate.delimiter === ',' && !candidate.wideTable ? MIN_SHARE_FOR_COMMA : MIN_SHARE_OF_LINES)
  );
  const best = [...candidates].sort(
    (x, y) => Number(y.regular) - Number(x.regular) || y.columns - x.columns
  )[0];
  if (!best) {
    throw new OperationError(
      'Could not tell how the columns are separated. Choose the separator from the list.'
    );
  }
  return best.delimiter;
}

/** For tools that also make sense on a plain list: no separator means "one value per line". */
function detectDelimiterOrNone(lines) {
  try {
    return detectDelimiter(lines);
  } catch {
    return null;
  }
}

function splitCells(line, delimiter) {
  return delimiter === null ? [line] : parseRow(line, delimiter);
}

const LIST_OUTPUT_DELIMITER = '\t';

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

// What may surround a number without making the cell "text": spaces, currency and percent signs.
const NUMBER_DECORATION_RE = /[\s\u00A0\u202F$€£%]|zł|pln|eur|usd|gbp/gi;
const PLAIN_NUMBER_RE = /^[+-]?[\d.,]*\d[\d.,]*$/;
const OTHER_MARK = { ',': '.', '.': ',' };

/** The digits and marks of a cell, or '' when the cell is not a number ("ORD-123", "ann2@x.pl", "1e5"). */
function compactNumber(cell) {
  const compact = cell.replace(NUMBER_DECORATION_RE, '');
  return PLAIN_NUMBER_RE.test(compact) ? compact.replace(/^\+/, '') : '';
}

function countOf(text, mark) {
  return text.split(mark).length - 1;
}

/** What one cell reveals about the decimal mark of its column: ',' or '.', or null if it could be either. */
function decimalMarkHint(compact) {
  const commas = countOf(compact, ',');
  const dots = countOf(compact, '.');
  if (commas > 0 && dots > 0) return compact.lastIndexOf(',') > compact.lastIndexOf('.') ? ',' : '.';
  if (commas + dots === 0) return null;
  const mark = commas > 0 ? ',' : '.';
  if (commas + dots > 1) return OTHER_MARK[mark]; // used several times: it groups thousands
  const digitsAfter = compact.length - compact.lastIndexOf(mark) - 1;
  return digitsAfter === 3 ? null : mark; // "1,234" alone could be 1234 or 1.234
}

/**
 * Decide whether a column writes decimals with a comma or a dot by looking at all of its cells.
 * Returns null when nothing settles it; lone marks such as "1,234" are then read as thousands.
 */
export function detectDecimalMark(cells) {
  for (const cell of cells) {
    const hint = decimalMarkHint(compactNumber(cell));
    if (hint) return hint;
  }
  return null;
}

function isNumberCell(cell) {
  return compactNumber(cell ?? '') !== '';
}

/**
 * A one-cell row holding a number: the first line of a plain list of numbers, never a header.
 * (In a real table a numeric header such as "2024" is common, so there the tick box decides.)
 */
function isLoneNumber(cells) {
  return cells.length === 1 && isNumberCell(cells[0]);
}

/** "1 234,50 zł", "$1,234.50" or "-4,5" -> a number; null when the cell does not hold one number. */
export function parseLooseNumber(cell, decimalMark) {
  const compact = compactNumber(cell);
  const [whole, fraction, ...rest] = decimalMark ? compact.split(decimalMark) : [compact];
  if (rest.length > 0 || compact === '') return null;
  const grouped = /^-?\d{1,3}(?:[.,]\d{3})+$/.test(whole);
  if (!grouped && !/^-?\d*$/.test(whole)) return null;
  if (fraction !== undefined && !/^\d*$/.test(fraction)) return null;
  const value = Number(`${whole.replace(/[.,]/g, '')}.${fraction ?? ''}0`);
  return Number.isFinite(value) ? value : null;
}

/** Split rows into an optional header and the body, run `fn` on parsed body rows, and reassemble. */
function mapTable(text, p, fn, { keepBlankLines = false, isData = () => false } = {}) {
  return mapLines(text, (lines) => {
    const first = lines.findIndex((line) => line.trim() !== '');
    if (first === -1) return lines;
    const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiterOrNone(lines);
    // Blank lines above the table stay where they are; the header is the first real row.
    const hasHeader = p.has_header && !isData(splitCells(lines[first], delimiter));
    const bodyStart = first + (hasHeader ? 1 : 0);
    const body = lines
      .slice(bodyStart)
      .map((line) => ({ line, blank: line.trim() === '', cells: splitCells(line, delimiter) }))
      .filter((row) => keepBlankLines || !row.blank);
    return [...lines.slice(0, bodyStart), ...fn(body).map((row) => row.line)];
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
    const dedupe = (rows) => {
      const seen = new Set();
      return rows.filter((row) => {
        if (row.blank) return true;
        const key = compareKey(row.cells[index] ?? '', { caseInsensitive: p.case_insensitive, trim: true });
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    };
    return mapTable(text, p, dedupe, { keepBlankLines: true });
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
      const values = rows.map((row) => row.cells[index] ?? '');
      const decimalMark = detectDecimalMark(values);
      const keyed = rows.map((row, i) => ({ row, value: values[i], number: parseLooseNumber(values[i], decimalMark) }));
      // Real numbers go first, by value; everything else follows in alphabetical order.
      const compare = (a, b) => {
        if (a.number !== null && b.number !== null) return a.number - b.number;
        if (a.number !== null || b.number !== null) return a.number !== null ? -1 : 1;
        return collator.compare(a.value, b.value);
      };
      const sorted = [...keyed].sort(compare).map((entry) => entry.row);
      return p.reverse ? sorted.reverse() : sorted;
    }, { isData: isLoneNumber });
  },
};

const lower = (text) => text.trim().toLowerCase();

// Each condition: does it need a value, is that value a number, and the test itself.
const COLUMN_CONDITIONS = {
  contains: { test: (cell, value) => lower(cell).includes(lower(value)) },
  'does not contain': { test: (cell, value) => !lower(cell).includes(lower(value)) },
  'is exactly': { test: (cell, value) => lower(cell) === lower(value) },
  'is not': { test: (cell, value) => lower(cell) !== lower(value) },
  'is greater than': { numeric: true, test: (number, limit) => number !== null && number > limit },
  'is less than': { numeric: true, test: (number, limit) => number !== null && number < limit },
  'is empty': { noValue: true, test: (cell) => cell.trim() === '' },
  'is not empty': { noValue: true, test: (cell) => cell.trim() !== '' },
};

const filterByColumn = {
  name: 'filter_by_column',
  label: 'FILTER BY COLUMN',
  category: CATEGORY,
  description:
    'Keeps only the rows where one column matches your condition — for example city is "Kraków", or amount is greater than 100.',
  keywords: ['csv', 'excel', 'where', 'rows where', 'condition', 'select rows', 'greater than', 'equals', 'empty cells'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Column number to check' },
    {
      name: 'condition',
      type: 'choice',
      choices: Object.keys(COLUMN_CONDITIONS),
      default: 'contains',
      description: 'Keep rows where the column…',
    },
    { name: 'value', type: 'string', default: '', description: 'Text or number to compare with' },
    DELIMITER_PARAM,
    HEADER_PARAM,
  ],
  example: {
    input: 'name;city;amount\nAnna;Kraków;120\nJan;Gdańsk;80\nOla;Kraków;45',
    params: { column: '3', condition: 'is greater than', value: '50' },
  },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    const condition = COLUMN_CONDITIONS[p.condition] ?? COLUMN_CONDITIONS.contains;
    if (!condition.noValue && p.value.trim() === '') {
      throw new OperationError('Type the text or number to compare with.');
    }
    if (!condition.numeric) {
      // Completely blank lines are not rows, so they are left out whatever the condition.
      return mapTable(text, p, (rows) => rows.filter((row) => condition.test(row.cells[index] ?? '', p.value)));
    }
    // The typed value and the column are read separately: "1.5" must work against a column of "2,5".
    const limit = parseLooseNumber(p.value, detectDecimalMark([p.value]));
    if (limit === null) {
      throw new OperationError(`"${p.value}" is not a number. Type a number such as 100 or 12,5.`);
    }
    return mapTable(text, p, (rows) => {
      const values = rows.map((row) => row.cells[index] ?? '');
      const decimalMark = detectDecimalMark(values);
      return rows.filter((row, i) => condition.test(parseLooseNumber(values[i], decimalMark), limit));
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
      const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiterOrNone(lines);
      const outputDelimiter = delimiter ?? LIST_OUTPUT_DELIMITER;
      const rows = lines.filter((line) => line.trim() !== '').map((line) => splitCells(line, delimiter));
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
        ...header.map((cells) => formatRow([cells[index] ?? '', 'count'], outputDelimiter)),
        ...sorted.map((entry) => formatRow([entry.value, String(entry.count)], outputDelimiter)),
      ];
    });
  },
};

const TOTALS_DECIMALS = 6;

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
    const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiterOrNone(filled);
    const allCells = filled.map((line) => splitCells(line, delimiter)[index] ?? '');
    // In a plain list a first row that is a number is data, even with "header" ticked.
    const firstIsData = isLoneNumber(splitCells(filled[0], delimiter));
    const cells = allCells.slice(p.has_header && !firstIsData ? 1 : 0);
    const decimalMark = detectDecimalMark(cells);
    const numbers = cells.map((cell) => parseLooseNumber(cell, decimalMark)).filter((value) => value !== null);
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

const PLACEHOLDER_RE = /\{([^{}\n]+)\}/g;

const fillTemplate = {
  name: 'fill_template',
  label: 'FILL A TEMPLATE',
  category: CATEGORY,
  description:
    'Writes your sentence once for every row, putting the row\'s values in place of {1}, {2}… — for messages, links, or commands made from a list.',
  keywords: ['mail merge', 'generate', 'repeat', 'placeholder', 'for each row', 'sql', 'bulk', 'template', 'serial letter'],
  parameters: [
    {
      name: 'template',
      type: 'text',
      required: true,
      description: 'Template — {1} is the first column, {2} the second, {line} the whole row',
    },
    DELIMITER_PARAM,
    {
      name: 'has_header',
      type: 'boolean',
      default: false,
      description: 'The first row is a header (then {column name} works too)',
    },
  ],
  example: {
    input: 'Anna;anna@example.com\nJan;jan@example.com',
    params: { template: 'Dear {1}, we will write to you at {2}.' },
  },
  run: (text, p) => {
    const template = decodeEscapes(p.template);
    return mapLines(text, (lines) => {
      const filled = lines.filter((line) => line.trim() !== '');
      if (filled.length === 0) return [];
      const delimiter = DELIMITERS[p.delimiter] ?? detectDelimiterOrNone(filled);
      const cellsOf = (line) => splitCells(line, delimiter);
      const names = p.has_header ? cellsOf(filled[0]).map((name) => name.trim().toLowerCase()) : [];
      return filled.slice(p.has_header ? 1 : 0).map((line) => {
        const cells = cellsOf(line);
        return template.replace(PLACEHOLDER_RE, (placeholder, key) => {
          const name = key.trim().toLowerCase();
          if (name === 'line') return line;
          const index = /^\d+$/.test(name) ? Number(name) - 1 : names.indexOf(name);
          return cells[index] ?? placeholder;
        });
      });
    });
  },
};

export const DATA_OPERATIONS = [
  fillTemplate,
  extractColumn,
  sortByColumn,
  filterByColumn,
  dedupeByColumn,
  countByColumn,
  columnTotals,
  convertDelimiter,
  wrapList,
  alignColumns,
  formatJson,
];
