/**
 * Operations that work on whole lines.
 */
import {
  OperationError,
  compareKey,
  createRandom,
  decodeEscapes,
  joinLines,
  mapLines,
  splitLines,
} from '../textUtils.js';

const CATEGORY = 'Linie';

/** Sort the way people expect: ą next to a, file2 before file10. */
export function sortLines(lines, { reverse = false, caseInsensitive = false, numeric = true } = {}, locale) {
  const collator = new Intl.Collator(locale, {
    numeric,
    sensitivity: caseInsensitive ? 'accent' : 'variant',
  });
  const sorted = [...lines].sort(collator.compare);
  return reverse ? sorted.reverse() : sorted;
}

export function uniqueLines(lines, options) {
  const seen = new Set();
  return lines.filter((line) => {
    const key = compareKey(line, options);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

const removeEmptyLines = {
  name: 'remove_empty_lines',
  label: 'USUŃ PUSTE LINIE',
  category: CATEGORY,
  description: 'Usuwa puste linie, tak że w każdej pozostałej coś jest.',
  keywords: ['blank', 'gaps', 'empty rows', 'clean up'],
  parameters: [
    {
      name: 'remove_whitespace_only',
      type: 'boolean',
      default: true,
      description: 'Usuń też linie zawierające same spacje lub tabulatory',
    },
  ],
  example: { input: 'jabłko\n\nbanan\n\nwiśnia' },
  run: (text, p) =>
    mapLines(text, (lines) =>
      lines.filter((line) => (p.remove_whitespace_only ? line.trim() !== '' : line !== ''))
    ),
};

const removeDuplicates = {
  name: 'remove_duplicates',
  label: 'USUŃ DUPLIKATY',
  category: CATEGORY,
  description: 'Zostawia pierwsze wystąpienie każdej linii, a powtórzenia usuwa.',
  keywords: ['unique', 'dedupe', 'repeated', 'distinct', 'same lines'],
  parameters: [
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Traktuj „Jabłko” i „jabłko” jako tę samą linię',
    },
    {
      name: 'trim_before_compare',
      type: 'boolean',
      default: false,
      description: 'Przy porównywaniu pomijaj spacje na początku i końcu linii',
    },
    {
      name: 'keep_order',
      type: 'boolean',
      default: true,
      description: 'Zachowaj pierwotną kolejność (wyłącz, aby wynik dodatkowo posortować)',
    },
  ],
  example: { input: 'jabłko\nbanan\njabłko\nwiśnia\nbanan' },
  run: (text, p) =>
    mapLines(text, (lines) => {
      const unique = uniqueLines(lines, {
        caseInsensitive: p.case_insensitive,
        trim: p.trim_before_compare,
      });
      return p.keep_order ? unique : sortLines(unique);
    }),
};

const countDuplicates = {
  name: 'count_duplicates',
  label: 'POLICZ POWTÓRZENIA',
  category: CATEGORY,
  description: 'Liczy, ile razy występuje każda linia, i pokazuje najczęstsze na górze.',
  keywords: ['frequency', 'how many', 'occurrences', 'tally', 'statistics', 'count'],
  parameters: [
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Traktuj „Jabłko” i „jabłko” jako tę samą linię',
    },
    {
      name: 'only_repeated',
      type: 'boolean',
      default: false,
      description: 'Pokaż tylko linie, które występują więcej niż raz',
    },
  ],
  example: { input: 'jabłko\nbanan\njabłko\nwiśnia\njabłko\nbanan' },
  run: (text, p) => {
    const { lines, eol } = splitLines(text);
    const counts = new Map();
    for (const line of lines) {
      const key = compareKey(line, { caseInsensitive: p.case_insensitive, trim: true });
      if (key === '') continue;
      const entry = counts.get(key);
      counts.set(key, { line: entry?.line ?? line.trim(), count: (entry?.count ?? 0) + 1 });
    }
    const rows = [...counts.values()]
      .filter((entry) => !p.only_repeated || entry.count > 1)
      .sort((a, b) => b.count - a.count)
      .map((entry) => `${entry.count}\t${entry.line}`);
    return joinLines(rows, { eol });
  },
};

const sortLinesOp = {
  name: 'sort_lines',
  label: 'SORTUJ LINIE',
  category: CATEGORY,
  description: 'Układa linie alfabetycznie. Rozumie polskie litery i liczby.',
  keywords: ['alphabetical', 'order', 'a-z', 'arrange', 'ascending', 'descending'],
  parameters: [
    { name: 'reverse', type: 'boolean', default: false, description: 'Odwrotna kolejność (od Z do A)' },
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: false,
      description: 'Nie rozróżniaj wielkich i małych liter',
    },
    {
      name: 'numeric',
      type: 'boolean',
      default: true,
      description: 'Sortuj liczby według wartości (2 przed 10)',
    },
  ],
  example: { input: 'banan\nplik10\njabłko\nplik2' },
  run: (text, p) =>
    mapLines(text, (lines) =>
      sortLines(lines, {
        reverse: p.reverse,
        caseInsensitive: p.case_insensitive,
        numeric: p.numeric,
      })
    ),
};

const normalizeNewlines = {
  name: 'normalize_newlines',
  label: 'NAPRAW KOŃCE LINII',
  category: CATEGORY,
  description:
    'Ujednolica znaki końca linii. Przydatne, gdy plik wygląda dobrze na jednym komputerze, a na innym się rozsypuje.',
  keywords: ['crlf', 'lf', 'windows', 'unix', 'mac', 'newline', 'line endings'],
  parameters: [
    {
      name: 'newline_type',
      type: 'choice',
      choices: ['LF', 'CRLF'],
      default: 'LF',
      description: 'LF dla Maca/Linuksa/internetu, CRLF dla Windows',
    },
  ],
  example: { input: 'linia1\r\nlinia2\r\nlinia3' },
  run: (text, p) => {
    const { lines, trailingNewline } = splitLines(text);
    return joinLines(lines, { eol: p.newline_type === 'CRLF' ? '\r\n' : '\n', trailingNewline });
  },
};

const reverseLines = {
  name: 'reverse_lines',
  label: 'ODWRÓĆ KOLEJNOŚĆ',
  category: CATEGORY,
  description: 'Odwraca listę do góry nogami: ostatnia linia staje się pierwszą.',
  keywords: ['flip', 'backwards', 'invert order', 'upside down'],
  parameters: [],
  example: { input: 'pierwsza\ndruga\ntrzecia' },
  run: (text) => mapLines(text, (lines) => [...lines].reverse()),
};

const shuffleLines = {
  name: 'shuffle_lines',
  label: 'WYMIESZAJ LINIE',
  category: CATEGORY,
  description: 'Ustawia linie w losowej kolejności, np. żeby wylosować zwycięzców albo wymieszać listę.',
  keywords: ['random', 'randomize', 'mix', 'draw', 'lottery'],
  parameters: [
    {
      name: 'seed',
      type: 'string',
      default: '',
      description: 'Opcjonalne słowo lub liczba, aby uzyskać ponownie to samo losowanie',
    },
  ],
  example: { input: 'a\nb\nc\nd', params: { seed: 'demo' } },
  run: (text, p) =>
    mapLines(text, (lines) => {
      const random = createRandom(p.seed);
      const shuffled = [...lines];
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      return shuffled;
    }),
};

const joinLinesOp = {
  name: 'join_lines',
  label: 'POŁĄCZ LINIE',
  category: CATEGORY,
  description: 'Zamienia wiele linii w jedną, wstawiając separator między elementy.',
  keywords: ['merge', 'combine', 'one line', 'comma separated', 'concatenate'],
  parameters: [
    {
      name: 'delimiter',
      type: 'string',
      default: ', ',
      description: 'Tekst wstawiany między elementy',
      hint: 'Wpisz \\t, aby wstawić tabulator',
    },
  ],
  example: { input: 'jabłko\nbanan\nwiśnia' },
  run: (text, p) => splitLines(text).lines.join(decodeEscapes(p.delimiter)),
};

const splitIntoLines = {
  name: 'split_into_lines',
  label: 'PODZIEL NA LINIE',
  category: CATEGORY,
  description: 'Dzieli jedną długą linię na osobne linie w miejscach, gdzie występuje separator.',
  keywords: ['separate', 'break', 'comma to lines', 'one per line', 'explode'],
  parameters: [
    {
      name: 'delimiter',
      type: 'string',
      default: ',',
      description: 'Separator, według którego dzielić',
      hint: 'Wpisz \\t, aby wstawić tabulator',
    },
    {
      name: 'trim_items',
      type: 'boolean',
      default: true,
      description: 'Usuń spacje wokół każdego elementu',
    },
  ],
  example: { input: 'jabłko, banan, wiśnia' },
  run: (text, p) => {
    const delimiter = decodeEscapes(p.delimiter);
    if (delimiter === '') {
      throw new OperationError('Wpisz separator, według którego dzielić, na przykład przecinek.');
    }
    const parts = text.split(delimiter);
    return (p.trim_items ? parts.map((part) => part.trim()) : parts).join('\n');
  },
};

const numberLines = {
  name: 'number_lines',
  label: 'PONUMERUJ LINIE',
  category: CATEGORY,
  description: 'Dodaje 1, 2, 3… na początku każdej linii.',
  keywords: ['numbering', 'enumerate', 'ordered list', 'line numbers', 'count lines'],
  parameters: [
    { name: 'start', type: 'string', default: '1', description: 'Pierwszy numer' },
    {
      name: 'separator',
      type: 'string',
      default: '. ',
      description: 'Tekst między numerem a linią',
    },
    {
      name: 'skip_empty',
      type: 'boolean',
      default: true,
      description: 'Nie numeruj pustych linii',
    },
  ],
  example: { input: 'jabłko\nbanan\nwiśnia' },
  run: (text, p) => {
    const start = Number.parseInt(p.start, 10);
    if (Number.isNaN(start)) {
      throw new OperationError('„Pierwszy numer” musi być liczbą całkowitą, na przykład 1.');
    }
    const separator = decodeEscapes(p.separator);
    return mapLines(text, (lines) => {
      let next = start;
      return lines.map((line) => {
        if (p.skip_empty && line.trim() === '') return line;
        const numbered = `${next}${separator}${line}`;
        next += 1;
        return numbered;
      });
    });
  },
};

const KEEP_MODES = {
  'Zostaw pierwsze linie': (lines, n) => lines.slice(0, n),
  'Zostaw ostatnie linie': (lines, n) => (n === 0 ? [] : lines.slice(-n)),
  'Usuń pierwsze linie': (lines, n) => lines.slice(n),
  'Usuń ostatnie linie': (lines, n) => (n === 0 ? lines : lines.slice(0, -n)),
};

const keepLines = {
  name: 'keep_lines',
  label: 'PIERWSZE / OSTATNIE LINIE',
  category: CATEGORY,
  description: 'Zostawia albo usuwa wybraną liczbę linii z góry lub z dołu — przydatne, by wziąć próbkę z ogromnego pliku albo pozbyć się nagłówka.',
  keywords: ['head', 'tail', 'top', 'bottom', 'sample', 'skip header', 'limit', 'truncate', 'first rows'],
  parameters: [
    {
      name: 'mode',
      type: 'choice',
      choices: Object.keys(KEEP_MODES),
      default: 'Zostaw pierwsze linie',
      description: 'Co zrobić',
    },
    { name: 'count', type: 'string', default: '10', description: 'Ile linii' },
  ],
  example: { input: 'nagłówek\nwiersz 1\nwiersz 2\nwiersz 3', params: { mode: 'Usuń pierwsze linie', count: '1' } },
  run: (text, p) => {
    const count = Number(p.count.trim());
    if (p.count.trim() === '' || !Number.isInteger(count) || count < 0) {
      throw new OperationError('„Ile linii” musi być liczbą całkowitą, na przykład 10.');
    }
    return mapLines(text, (lines) => (KEEP_MODES[p.mode] ?? KEEP_MODES['Zostaw pierwsze linie'])(lines, count));
  },
};

function keySet(lines, options) {
  return new Set(lines.map((line) => compareKey(line, options)).filter((key) => key !== ''));
}

const COMPARE_MODES = {
  'Na obu listach': (first, second, options) => {
    const inSecond = keySet(second, options);
    return first.filter((line) => inSecond.has(compareKey(line, options)));
  },
  'Tylko na pierwszej liście': (first, second, options) => {
    const inSecond = keySet(second, options);
    return first.filter((line) => !inSecond.has(compareKey(line, options)));
  },
  'Tylko na drugiej liście': (first, second, options) => {
    const inFirst = keySet(first, options);
    return second.filter((line) => !inFirst.has(compareKey(line, options)));
  },
  'Wszystko, bez powtórzeń': (first, second) => [...first, ...second],
};

const compareLists = {
  name: 'compare_lists',
  label: 'PORÓWNAJ DWIE LISTY',
  category: CATEGORY,
  description:
    'Porównuje Twoją listę z drugą: pokazuje część wspólną, to, czego brakuje na jednej z nich, albo obie połączone.',
  keywords: ['difference', 'missing', 'intersection', 'common', 'merge', 'union', 'who is missing', 'diff', 'match'],
  parameters: [
    {
      name: 'other',
      type: 'text',
      required: true,
      description: 'Druga lista (jeden element w linii)',
    },
    {
      name: 'mode',
      type: 'choice',
      choices: Object.keys(COMPARE_MODES),
      default: 'Na obu listach',
      description: 'Pokaż elementy, które są…',
    },
    {
      name: 'case_insensitive',
      type: 'boolean',
      default: true,
      description: 'Traktuj „Anna” i „anna” jako ten sam element',
    },
  ],
  example: {
    input: 'anna@example.com\njan@example.com\nola@example.com',
    params: { other: 'jan@example.com\newa@example.com', mode: 'Tylko na pierwszej liście' },
  },
  run: (text, p) => {
    const options = { caseInsensitive: p.case_insensitive, trim: true };
    const compare = COMPARE_MODES[p.mode] ?? COMPARE_MODES['Na obu listach'];
    const second = splitLines(p.other).lines;
    return mapLines(text, (first) =>
      uniqueLines(compare(first, second, options), options).filter((line) => line.trim() !== '')
    );
  },
};

export const LINE_OPERATIONS = [
  removeEmptyLines,
  removeDuplicates,
  countDuplicates,
  compareLists,
  sortLinesOp,
  reverseLines,
  shuffleLines,
  numberLines,
  keepLines,
  joinLinesOp,
  splitIntoLines,
  normalizeNewlines,
];
