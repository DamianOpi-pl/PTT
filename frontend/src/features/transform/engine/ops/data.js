/**
 * Operations for lists and table-like data (CSV exports, spreadsheets, JSON).
 */
import { reformatJson } from './jsonFormat.js';
import { OperationError, compareKey, decodeEscapes, joinLines, mapLines, splitLines } from '../textUtils.js';

const CATEGORY = 'Tabele i dane';

const DELIMITERS = {
  'Wykryj automatycznie': null,
  'Przecinek (,)': ',',
  'Średnik (;)': ';',
  Tabulator: '\t',
  'Kreska pionowa (|)': '|',
  Spacja: ' ',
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
      'Nie udało się rozpoznać, czym oddzielone są kolumny. Wybierz separator z listy.'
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
    throw new OperationError('Wpisz numer kolumny, na przykład 2, albo kilka: 1,3 lub 2-4.');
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
    throw new OperationError('Wpisz tutaj numer tylko jednej kolumny, na przykład 2.');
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
  default: 'Wykryj automatycznie',
  description: 'Czym oddzielone są kolumny',
};

const extractColumn = {
  name: 'extract_column',
  label: 'WYBIERZ KOLUMNY',
  category: CATEGORY,
  description:
    'Wyciąga jedną lub kilka kolumn z tekstu w formie tabeli, np. z eksportu CSV albo danych skopiowanych z arkusza.',
  keywords: ['csv', 'excel', 'spreadsheet', 'table', 'cut', 'field', 'tsv', 'column'],
  parameters: [
    { name: 'columns', type: 'string', default: '1', description: 'Numer(y) kolumn', hint: 'Przykłady: 2   albo   1,3   albo   2-4' },
    DELIMITER_PARAM,
  ],
  example: { input: 'imię;email;miasto\nAnna;anna@example.com;Kraków\nJan;jan@example.com;Gdańsk', params: { columns: '2' } },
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
  label: 'LISTA W CUDZYSŁOWACH',
  category: CATEGORY,
  description:
    'Zamienia listę (jeden element w linii) w jedną linię z elementami w cudzysłowach, po przecinku — gotową do zapytania do bazy, formuły albo kodu.',
  keywords: ['sql in', 'quotes', 'array', 'comma separated', 'excel column', 'json array', 'ids'],
  parameters: [
    {
      name: 'format',
      type: 'choice',
      choices: Object.keys(LIST_FORMATS),
      default: "'a', 'b', 'c'",
      description: 'Jak ma wyglądać wynik',
    },
  ],
  example: { input: 'jabłko\nbanan\nwiśnia' },
  run: (text, p) => {
    const items = splitLines(text).lines.map((line) => line.trim()).filter(Boolean);
    const format = LIST_FORMATS[p.format] ?? LIST_FORMATS["'a', 'b', 'c'"];
    return format(items);
  },
};

const alignColumns = {
  name: 'align_columns',
  label: 'WYRÓWNAJ TABELĘ',
  category: CATEGORY,
  description: 'Wyrównuje kolumny danych typu CSV, żeby dało się je wygodnie czytać jak tabelę.',
  keywords: ['csv', 'pretty table', 'columns', 'readable', 'spreadsheet', 'format table'],
  parameters: [DELIMITER_PARAM],
  example: { input: 'imię,miasto,wiek\nAnna,Kraków,31\nJan,Gdańsk,7' },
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
  label: 'SFORMATUJ JSON',
  category: CATEGORY,
  description: 'Sprawia, że dane JSON są czytelne (albo ściska je do jednej linii) i informuje, jeśli są uszkodzone.',
  keywords: ['pretty print', 'beautify', 'minify', 'validate', 'indent'],
  parameters: [
    {
      name: 'mode',
      type: 'choice',
      choices: ['Czytelny (z wcięciami)', 'Zwarty (jedna linia)'],
      default: 'Czytelny (z wcięciami)',
      description: 'Styl wyniku',
    },
  ],
  example: { input: '{"imię":"Anna","tagi":["a","b"],"aktywna":true}' },
  run: (text, p) => {
    if (text.trim() === '') return '';
    const source = text.replace(BOM_RE, '');
    try {
      JSON.parse(source);
    } catch (error) {
      throw new OperationError(`To nie jest poprawny JSON: ${error.message}`);
    }
    return reformatJson(source, p.mode === 'Zwarty (jedna linia)');
  },
};

const HEADER_PARAM = {
  name: 'has_header',
  type: 'boolean',
  default: true,
  description: 'Pierwszy wiersz to nagłówek (zostaw go na górze)',
};

const TARGET_DELIMITERS = ['Przecinek (,)', 'Średnik (;)', 'Tabulator', 'Kreska pionowa (|)'];

const convertDelimiter = {
  name: 'convert_delimiter',
  label: 'ZMIEŃ SEPARATOR',
  category: CATEGORY,
  description:
    'Zmienia znak oddzielający kolumny, np. średniki na przecinki. Naprawia pliki CSV, które w Excelu otwierają się w jednej kolumnie.',
  keywords: ['csv', 'excel', 'semicolon', 'comma', 'tab', 'tsv', 'one column', 'delimiter', 'convert'],
  parameters: [
    { ...DELIMITER_PARAM, description: 'Obecny separator' },
    {
      name: 'to',
      type: 'choice',
      choices: TARGET_DELIMITERS,
      default: 'Przecinek (,)',
      description: 'Nowy separator',
    },
  ],
  example: { input: 'imię;miasto;uwagi\nAnna;Kraków;lubi herbatę, kawę' },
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
  label: 'UNIKALNE PO KOLUMNIE',
  category: CATEGORY,
  description:
    'Usuwa wiersze, w których powtarza się wartość z jednej kolumny — np. zostawia tylko jeden wiersz na adres e-mail.',
  keywords: ['csv', 'excel', 'duplicates', 'duplicate rows', 'unique', 'email', 'distinct', 'column'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Numer porównywanej kolumny' },
    DELIMITER_PARAM,
    { name: 'case_insensitive', type: 'boolean', default: true, description: 'Traktuj „A@X.PL” i „a@x.pl” jako to samo' },
    HEADER_PARAM,
  ],
  example: {
    input: 'imię;email\nAnna;anna@example.com\nJan;jan@example.com\nAnia;ANNA@example.com',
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
  label: 'SORTUJ PO KOLUMNIE',
  category: CATEGORY,
  description: 'Sortuje wiersze tabeli według wartości w jednej kolumnie. Liczby są sortowane według wartości.',
  keywords: ['csv', 'excel', 'order rows', 'table', 'ascending', 'descending', 'column'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Numer kolumny, według której sortować' },
    DELIMITER_PARAM,
    { name: 'reverse', type: 'boolean', default: false, description: 'Odwrotna kolejność (najpierw największe / Z)' },
    HEADER_PARAM,
  ],
  example: { input: 'imię,wiek\nJan,10\nAnna,9\nŻaneta,100', params: { column: '2' } },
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
  zawiera: { test: (cell, value) => lower(cell).includes(lower(value)) },
  'nie zawiera': { test: (cell, value) => !lower(cell).includes(lower(value)) },
  'jest dokładnie': { test: (cell, value) => lower(cell) === lower(value) },
  'jest inna niż': { test: (cell, value) => lower(cell) !== lower(value) },
  'jest większa niż': { numeric: true, test: (number, limit) => number !== null && number > limit },
  'jest mniejsza niż': { numeric: true, test: (number, limit) => number !== null && number < limit },
  'jest pusta': { noValue: true, test: (cell) => cell.trim() === '' },
  'nie jest pusta': { noValue: true, test: (cell) => cell.trim() !== '' },
};

const filterByColumn = {
  name: 'filter_by_column',
  label: 'FILTRUJ PO KOLUMNIE',
  category: CATEGORY,
  description:
    'Zostawia tylko wiersze, w których jedna kolumna spełnia warunek — np. miasto to „Kraków” albo kwota jest większa niż 100.',
  keywords: ['csv', 'excel', 'where', 'rows where', 'condition', 'select rows', 'greater than', 'equals', 'empty cells'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Numer sprawdzanej kolumny' },
    {
      name: 'condition',
      type: 'choice',
      choices: Object.keys(COLUMN_CONDITIONS),
      default: 'zawiera',
      description: 'Zostaw wiersze, w których kolumna…',
    },
    { name: 'value', type: 'string', default: '', description: 'Tekst lub liczba do porównania' },
    DELIMITER_PARAM,
    HEADER_PARAM,
  ],
  example: {
    input: 'imię;miasto;kwota\nAnna;Kraków;120\nJan;Gdańsk;80\nOla;Kraków;45',
    params: { column: '3', condition: 'jest większa niż', value: '50' },
  },
  run: (text, p) => {
    const index = parseSingleColumn(p.column);
    const condition = COLUMN_CONDITIONS[p.condition] ?? COLUMN_CONDITIONS.zawiera;
    if (!condition.noValue && p.value.trim() === '') {
      throw new OperationError('Wpisz tekst lub liczbę do porównania.');
    }
    if (!condition.numeric) {
      // Completely blank lines are not rows, so they are left out whatever the condition.
      return mapTable(text, p, (rows) => rows.filter((row) => condition.test(row.cells[index] ?? '', p.value)));
    }
    // The typed value and the column are read separately: "1.5" must work against a column of "2,5".
    const limit = parseLooseNumber(p.value, detectDecimalMark([p.value]));
    if (limit === null) {
      throw new OperationError(`„${p.value}” to nie liczba. Wpisz liczbę, np. 100 albo 12,5.`);
    }
    return mapTable(text, p, (rows) => {
      const values = rows.map((row) => row.cells[index] ?? '');
      const decimalMark = detectDecimalMark(values);
      return rows.filter((row, i) => condition.test(parseLooseNumber(values[i], decimalMark), limit));
    });
  },
};

const COUNT_HEADER = 'liczba';

const countByColumn = {
  name: 'count_by_column',
  label: 'POLICZ PO KOLUMNIE',
  category: CATEGORY,
  description:
    'Liczy, ile wierszy przypada na każdą wartość w kolumnie — np. zamówienia na miasto albo osoby na dział.',
  keywords: ['csv', 'excel', 'group', 'pivot', 'how many', 'frequency', 'per', 'summary', 'tally'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Numer zliczanej kolumny' },
    DELIMITER_PARAM,
    { name: 'case_insensitive', type: 'boolean', default: true, description: 'Traktuj „Kraków” i „kraków” jako to samo' },
    { ...HEADER_PARAM, description: 'Pierwszy wiersz to nagłówek' },
  ],
  example: { input: 'miasto,imię\nKraków,Anna\nGdańsk,Jan\nKraków,Ola', params: { column: '1' } },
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
        ...header.map((cells) => formatRow([cells[index] ?? '', COUNT_HEADER], outputDelimiter)),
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
  label: 'ZSUMUJ KOLUMNĘ',
  category: CATEGORY,
  description:
    'Sumuje liczby w jednej kolumnie, a przy okazji pokazuje średnią oraz najmniejszą i największą wartość.',
  keywords: ['sum', 'total', 'average', 'mean', 'min', 'max', 'csv', 'excel', 'calculate', 'add numbers'],
  parameters: [
    { name: 'column', type: 'string', default: '1', description: 'Numer kolumny z liczbami' },
    DELIMITER_PARAM,
    { ...HEADER_PARAM, description: 'Pierwszy wiersz to nagłówek (pomiń go)' },
  ],
  example: { input: 'pozycja;cena\nKawa;12,50\nHerbata;8\nTort;1 234,00', params: { column: '2' } },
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
      throw new OperationError('W tej kolumnie nie ma liczb. Sprawdź numer kolumny i separator.');
    }
    const sum = numbers.reduce((total, value) => total + value, 0);
    const smallest = numbers.reduce((a, b) => Math.min(a, b));
    const largest = numbers.reduce((a, b) => Math.max(a, b));
    const skipped = cells.length - numbers.length;
    const report = [
      `Znalezione liczby: ${numbers.length}`,
      `Suma: ${formatTotal(sum)}`,
      `Średnia: ${formatTotal(sum / numbers.length)}`,
      `Najmniejsza: ${formatTotal(smallest)}`,
      `Największa: ${formatTotal(largest)}`,
      ...(skipped > 0 ? [`Pominięte (to nie liczby): ${skipped}`] : []),
    ];
    return joinLines(report, { eol, trailingNewline });
  },
};

const PLACEHOLDER_RE = /\{([^{}\n]+)\}/g;

const fillTemplate = {
  name: 'fill_template',
  label: 'WYPEŁNIJ SZABLON',
  category: CATEGORY,
  description:
    'Wypisuje Twoje zdanie raz dla każdego wiersza, wstawiając jego wartości w miejsce {1}, {2}… — do wiadomości, linków albo poleceń tworzonych z listy.',
  keywords: ['mail merge', 'generate', 'repeat', 'placeholder', 'for each row', 'sql', 'bulk', 'template', 'serial letter'],
  parameters: [
    {
      name: 'template',
      type: 'text',
      required: true,
      description: 'Szablon — {1} to pierwsza kolumna, {2} druga, {linia} cały wiersz',
    },
    DELIMITER_PARAM,
    {
      name: 'has_header',
      type: 'boolean',
      default: false,
      description: 'Pierwszy wiersz to nagłówek (wtedy działa też {nazwa kolumny})',
    },
  ],
  example: {
    input: 'Anna;anna@example.com\nJan;jan@example.com',
    params: { template: 'Dzień dobry, {1}! Napiszemy na adres {2}.' },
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
          if (name === 'linia' || name === 'line') return line;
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
