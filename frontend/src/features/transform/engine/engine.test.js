import { test } from 'node:test';
import assert from 'node:assert/strict';

import { OPERATIONS, groupOperations, missingRequired, runExample, runOperation } from './registry.js';
import { countStats, decodeEscapes, joinLines, splitLines } from './textUtils.js';
import { sortLines } from './ops/lines.js';
import { parseColumnSpec, parseRow } from './ops/data.js';

const run = runOperation;

test('every operation is well formed and its example runs', () => {
  const names = new Set();
  for (const op of OPERATIONS) {
    assert.ok(op.name && op.label && op.category && op.description, `metadata: ${op.name}`);
    assert.ok(!names.has(op.name), `duplicate name: ${op.name}`);
    names.add(op.name);
    const { input, output } = runExample(op);
    assert.equal(typeof output, 'string', `example output: ${op.name}`);
    assert.notEqual(output, input, `example should change the text: ${op.name}`);
  }
});

test('every operation survives empty text and a large input', () => {
  const big = 'Zażółć gęślą jaźń;12345;lorem ipsum 👍\r\n'.repeat(20000);
  const filled = { find: 'a', keywords: 'a', search_text: 'a', other: 'a', template: '{1}', column: '2', value: 'a' };
  for (const op of OPERATIONS) {
    if (op.name === 'base64_decode' || op.name === 'format_json') continue;
    assert.equal(typeof run(op.name, '', filled), 'string', `empty: ${op.name}`);
    assert.equal(typeof run(op.name, big, filled), 'string', `big: ${op.name}`);
  }
});

test('splitLines keeps the line-ending style and trailing newline', () => {
  const parsed = splitLines('a\r\nb\r\n');
  assert.deepEqual(parsed.lines, ['a', 'b']);
  assert.equal(joinLines(parsed.lines, parsed), 'a\r\nb\r\n');
  assert.deepEqual(splitLines('').lines, []);
  assert.deepEqual(splitLines('a\n\nb').lines, ['a', '', 'b']);
});

test('line operations keep CRLF and the final newline', () => {
  assert.equal(run('reverse_lines', 'a\r\nb\r\nc\r\n'), 'c\r\nb\r\na\r\n');
  assert.equal(run('remove_duplicates', 'a\r\na\n'), 'a\r\n');
  assert.equal(run('remove_empty_lines', 'a\n\n \nb'), 'a\nb');
  assert.equal(run('remove_empty_lines', 'a\n \nb', { remove_whitespace_only: false }), 'a\n \nb');
});

test('reverse twice gives the original text back', () => {
  const text = 'one\ntwo\nthree';
  assert.equal(run('reverse_lines', run('reverse_lines', text)), text);
});

test('sort understands Polish letters and numbers', () => {
  const lines = ['zebra', 'ąka', 'Ćma', 'ala', 'Łódź', 'lody', 'plik10', 'plik2'];
  assert.deepEqual(sortLines(lines, {}, 'pl'), ['ala', 'ąka', 'Ćma', 'lody', 'Łódź', 'plik2', 'plik10', 'zebra']);
  assert.deepEqual(sortLines(['b', 'a', 'c'], { reverse: true }, 'pl'), ['c', 'b', 'a']);
  assert.deepEqual(sortLines(['10', '9'], { numeric: false }, 'pl'), ['10', '9']);
  assert.equal(run('sort_lines', 'b\na\n'), 'a\nb\n');
});

test('remove duplicates options', () => {
  assert.equal(run('remove_duplicates', 'Apple\napple\n apple'), 'Apple\napple\n apple');
  assert.equal(run('remove_duplicates', 'Apple\napple', { case_insensitive: true }), 'Apple');
  assert.equal(run('remove_duplicates', 'a\n a ', { trim_before_compare: true }), 'a');
  assert.equal(run('remove_duplicates', 'e\u0301\n\u00e9'), 'e\u0301', 'NFC and NFD forms are the same line');
  assert.equal(run('remove_duplicates', 'b\na\nb', { keep_order: false }), 'a\nb');
});

test('count repeats lists the most frequent first', () => {
  assert.equal(run('count_duplicates', 'a\nb\na\n\na'), '3\ta\n1\tb');
  assert.equal(run('count_duplicates', 'a\nb\na', { only_repeated: true }), '2\ta');
});

test('shuffle is repeatable with a seed and keeps every line', () => {
  const text = 'a\nb\nc\nd\ne\nf';
  const once = run('shuffle_lines', text, { seed: 'x' });
  assert.equal(once, run('shuffle_lines', text, { seed: 'x' }));
  assert.deepEqual(once.split('\n').sort(), text.split('\n'));
});

test('join, split and number lines', () => {
  assert.equal(run('join_lines', 'a\nb\nc'), 'a, b, c');
  assert.equal(run('join_lines', 'a\nb', { delimiter: '\\t' }), 'a\tb');
  assert.equal(run('split_into_lines', 'a, b,c'), 'a\nb\nc');
  assert.equal(run('split_into_lines', 'a\tb', { delimiter: '\\t' }), 'a\nb');
  assert.throws(() => run('split_into_lines', 'a', { delimiter: '' }), /separator/);
  assert.equal(run('number_lines', 'a\n\nb'), '1. a\n\n2. b');
  assert.throws(() => run('number_lines', 'a', { start: 'x' }), /liczbą całkowitą/);
});

test('find & replace treats the replacement literally', () => {
  assert.equal(run('find_replace', 'Ala ala', { find: 'ala', replace: 'C:\\\\dir', case_sensitive: false }), 'C:\\dir C:\\dir');
  assert.equal(run('find_replace', 'a.b', { find: '.', replace: '$&$1' }), 'a$&$1b');
  assert.equal(run('find_replace', 'a,b', { find: ',', replace: '\\n' }), 'a\nb');
  assert.equal(run('find_replace', 'cat concat', { find: 'cat', replace: 'dog', whole_word: true }), 'dog concat');
  assert.equal(run('find_replace', 'żółw Żółw', { find: 'żółw', replace: 'x', case_sensitive: false }), 'x x');
});

test('find & replace regex mode and errors', () => {
  assert.equal(run('find_replace', 'a1 b22', { find: '(\\d+)', replace: '<$1>', use_regex: true }), 'a<1> b<22>');
  assert.throws(() => run('find_replace', 'a', { find: '(', use_regex: true }), /niepoprawny/);
  assert.throws(() => run('find_replace', 'a', {}), /Uzupełnij/);
  assert.equal(missingRequired(OPERATIONS.find((op) => op.name === 'find_replace'), {}).length, 1);
});

test('filters', () => {
  assert.equal(run('filter_lines', 'red apple\ngreen pear\nRed cherry', { keywords: 'red, pear' }), 'red apple\ngreen pear\nRed cherry');
  assert.equal(run('filter_lines', 'red apple\nred cherry', { keywords: 'red,apple', match_all: true }), 'red apple');
  assert.equal(run('filter_contains', 'Ala\nola', { search_text: 'ALA' }), 'Ala');
  assert.equal(run('filter_contains', 'Ala\nola', { search_text: 'ola', invert: true, case_sensitive: true }), 'Ala');
});

test('parameters of the wrong type fall back to defaults instead of crashing', () => {
  assert.equal(run('filter_contains', 'Ala\nola', { search_text: 'ALA', case_sensitive: 'false' }), 'Ala');
  assert.equal(run('join_lines', 'a\nb', { delimiter: 5 }), 'a5b');
  assert.equal(run('trim_lines', ' a ', { trim_type: 'sideways' }), 'a');
});

test('trim, prefix/suffix, clean up, remove accents', () => {
  assert.equal(run('trim_lines', '  a  \n\tb', { trim_type: 'z lewej' }), 'a  \nb');
  assert.equal(run('add_prefix_suffix', 'a\n\nb', { prefix: '- ' }), '- a\n\n- b');
  assert.equal(run('add_prefix_suffix', 'a\n\nb', { prefix: '- ', skip_empty: false }), '- a\n- \n- b');
  assert.equal(run('clean_whitespace', 'Hello   world\u00A0!  \n\n\n  Second\u200B\tline  '), 'Hello world !\n\nSecond line');
  assert.equal(run('clean_whitespace', '“a” ‘b’', { straighten_quotes: true }), '"a" \'b\'');
  assert.equal(run('remove_diacritics', 'Zażółć gęślą jaźń ŁÓDŹ straße'), 'Zazolc gesla jazn LODZ strasse');
});

test('extract e-mails, links and numbers', () => {
  const text = 'Mail anna@example.com, JAN@firma.com.pl or anna@example.com. See https://example.com/a?b=1, www.test.pl.';
  assert.equal(run('extract_matches', text), 'anna@example.com\nJAN@firma.com.pl');
  assert.equal(run('extract_matches', text, { unique: false }).split('\n').length, 3);
  assert.equal(run('extract_matches', text, { what: 'Linki (adresy stron)' }), 'https://example.com/a?b=1\nwww.test.pl');
  assert.equal(run('extract_matches', 'a 12 b -3,5', { what: 'Liczby' }), '12\n-3,5');
  assert.equal(run('extract_matches', 'nothing here'), '');
});

test('letter case works for non-English letters', () => {
  assert.equal(run('uppercase', 'zażółć'), 'ZAŻÓŁĆ');
  assert.equal(run('title_case', "żółw i NASA, don't don’t e-mail"), "Żółw I Nasa, Don't Don’t E-Mail");
  assert.equal(run('title_case', 'nasa USA', { lowercase_rest: false }), 'Nasa USA');
  assert.equal(run('sentence_case', 'ALA MA KOTA. żaba też! "ósmy" raz? (tak.)'), 'Ala ma kota. Żaba też! "Ósmy" raz? (Tak.)');
  assert.equal(run('sentence_case', 'first\n\nsecond'), 'First\n\nSecond');
  assert.equal(run('sentence_case', 'i saw NASA. ok', { lowercase_rest: false }), 'I saw NASA. Ok');
});

test('base64 round trip with unicode and helpful errors', () => {
  const text = 'zażółć 👍\nline 2';
  assert.equal(run('base64_encode', 'Hello, World!'), 'SGVsbG8sIFdvcmxkIQ==');
  assert.equal(run('base64_decode', run('base64_encode', text)), text);
  assert.equal(run('base64_decode', run('base64_encode', text, { url_safe: true })), text);
  assert.equal(run('base64_decode', '8J-YgA'), '😀');
  assert.equal(run('base64_decode', 'SGVs\nbG8='), 'Hello');
  assert.throws(() => run('base64_decode', 'hello world!'), /nie wygląda na Base64/);
  assert.throws(() => run('base64_decode', '/9j/4AAQ'), /dane binarne/);
  assert.throws(() => run('base64_decode', 'SGVsb'), /niekompletny/);
});

test('url encode and decode', () => {
  assert.equal(run('url_encode', 'a b&c/d'), 'a%20b%26c%2Fd');
  assert.equal(run('url_encode', 'a b/c', { safe_chars: '/' }), 'a%20b/c');
  assert.equal(run('url_encode', 'a b\nżółć'), 'a%20b\n%C5%BC%C3%B3%C5%82%C4%87');
  assert.equal(run('url_encode', 'a\nb', { each_line: false }), 'a%0Ab');
  assert.equal(run('url_decode', 'a+b%20c%FF%ZZ%C5%BC'), 'a+b c%FF%ZZż');
  assert.equal(run('url_decode', 'a+b', { plus_as_space: true }), 'a b');
});

test('columns and lists', () => {
  assert.deepEqual(parseRow('a,"b,c","d ""e"""', ','), ['a', 'b,c', 'd "e"']);
  assert.deepEqual(parseColumnSpec('1, 3-4'), [0, 2, 3]);
  assert.throws(() => parseColumnSpec('x'), /numer kolumny/);
  assert.equal(run('extract_column', 'a;b;c\n1;2;3', { columns: '2' }), 'b\n2');
  assert.equal(run('extract_column', 'a,b,c\n1,2,3\n', { columns: '3,1' }), 'c,a\n3,1\n');
  assert.equal(run('extract_column', 'a\tb\n1', { columns: '2' }), 'b\n');
  assert.throws(() => run('extract_column', 'abc', { columns: '1' }), /oddzielone/);
  assert.equal(run('wrap_list', "a\n\nit's\n b "), "'a', 'it''s', 'b'");
  assert.equal(run('wrap_list', 'a\nb', { format: 'JSON: ["a", "b", "c"]' }), '["a","b"]');
  assert.equal(run('align_columns', 'name,city\nAnna,Kraków'), 'name  city\nAnna  Kraków');
});

test('first / last lines', () => {
  const text = '1\n2\n3\n4\n5\n';
  assert.equal(run('keep_lines', text, { count: '2' }), '1\n2\n');
  assert.equal(run('keep_lines', text, { mode: 'Zostaw ostatnie linie', count: '2' }), '4\n5\n');
  assert.equal(run('keep_lines', text, { mode: 'Usuń pierwsze linie', count: '1' }), '2\n3\n4\n5\n');
  assert.equal(run('keep_lines', text, { mode: 'Usuń ostatnie linie', count: '4' }), '1\n');
  assert.equal(run('keep_lines', text, { mode: 'Usuń ostatnie linie', count: '0' }), text);
  assert.throws(() => run('keep_lines', text, { count: '-1' }), /liczbą całkowitą/);
});

test('change separator re-quotes cells when needed', () => {
  assert.equal(run('convert_delimiter', 'a;b;c\n1;2,5;3'), 'a,b,c\n1,"2,5",3');
  assert.equal(run('convert_delimiter', 'a,"x ""y""",c', { to: 'Średnik (;)' }), 'a;"x ""y""";c');
  assert.equal(run('convert_delimiter', 'a,b\n\n1,2\n', { to: 'Tabulator' }), 'a\tb\n\n1\t2\n');
  assert.equal(run('extract_column', 'a,"b,c",d', { columns: '2-3' }), '"b,c",d');
});

test('unique by column keeps the first row for each value', () => {
  const csv = 'name;email\nAnna;a@x.pl\nJan;j@x.pl\nAnia;A@X.PL\n';
  assert.equal(run('dedupe_by_column', csv, { column: '2' }), 'name;email\nAnna;a@x.pl\nJan;j@x.pl\n');
  assert.equal(run('dedupe_by_column', csv, { column: '2', case_insensitive: false }), csv);
  assert.equal(run('dedupe_by_column', 'a,1\na,2', { column: '1', has_header: false }), 'a,1');
  assert.throws(() => run('dedupe_by_column', csv, { column: '1,2' }), /jednej kolumny/);
});

test('sort by column keeps the header and understands numbers', () => {
  const csv = 'name,age\nJan,10\nAnna,9\nŻaneta,100';
  assert.equal(run('sort_by_column', csv, { column: '2' }), 'name,age\nAnna,9\nJan,10\nŻaneta,100');
  assert.equal(run('sort_by_column', csv, { column: '2', reverse: true }), 'name,age\nŻaneta,100\nJan,10\nAnna,9');
  assert.equal(run('sort_by_column', 'b,1\na,2', { column: '1', has_header: false }), 'a,2\nb,1');
});

test('compare two lists', () => {
  const first = 'anna\nJan\nola\nanna\n';
  const other = 'jan\nEwa\n\nola';
  assert.equal(run('compare_lists', first, { other }), 'Jan\nola\n');
  assert.equal(run('compare_lists', first, { other, mode: 'Tylko na pierwszej liście' }), 'anna\n');
  assert.equal(run('compare_lists', first, { other, mode: 'Tylko na drugiej liście' }), 'Ewa\n');
  assert.equal(run('compare_lists', first, { other, mode: 'Wszystko, bez powtórzeń' }), 'anna\nJan\nola\nEwa\n');
  assert.equal(run('compare_lists', first, { other, case_insensitive: false }), 'ola\n');
  assert.throws(() => run('compare_lists', first, {}), /Uzupełnij/);
});

test('json formatting', () => {
  assert.equal(run('format_json', '{"a":[1,2]}'), '{\n  "a": [\n    1,\n    2\n  ]\n}');
  assert.equal(run('format_json', '{ "a" : 1 }', { mode: 'Zwarty (jedna linia)' }), '{"a":1}');
  assert.throws(() => run('format_json', '{a:1}'), /nie jest poprawny JSON/);
});

test('search finds operations by plain-language keywords', () => {
  const names = (query) => groupOperations(query).flatMap((group) => group.operations.map((op) => op.name));
  assert.ok(names('polskie znaki').includes('remove_diacritics'));
  assert.ok(names('excel').includes('extract_column'));
  assert.ok(names('unique').includes('remove_duplicates'));
  assert.deepEqual(names('zzzz-nothing'), []);
  assert.equal(names('').length, OPERATIONS.length);
});

test('stats count characters as people see them (roughly) and helpers work', () => {
  assert.deepEqual(countStats(''), { lines: 0, words: 0, characters: 0 });
  assert.deepEqual(countStats('a b\nc 👍\n'), { lines: 2, words: 4, characters: 8 });
  assert.equal(decodeEscapes('a\\tb\\\\n'), 'a\tb\\n');
});

// --- Regression tests for problems found in review ---

function assertFast(fn, limitMs, label) {
  const started = performance.now();
  fn();
  const elapsed = performance.now() - started;
  assert.ok(elapsed < limitMs, `${label} took ${Math.round(elapsed)} ms`);
}

test('json formatting never changes the data itself', () => {
  const source = '{"id":12345678901234567890,"price":1.10,"s":"a, b: {c} \\" [d]","e":{},"l":[ ],"n":[1,-2.5e3,null,true]}';
  assert.equal(
    run('format_json', source),
    '{\n  "id": 12345678901234567890,\n  "price": 1.10,\n  "s": "a, b: {c} \\" [d]",\n  "e": {},\n  "l": [],\n  "n": [\n    1,\n    -2.5e3,\n    null,\n    true\n  ]\n}'
  );
  assert.equal(run('format_json', ` ${source} `, { mode: 'Zwarty (jedna linia)' }), source.replace('[ ]', '[]'));
  assert.equal(run('format_json', '\uFEFF{"a": 1}', { mode: 'Zwarty (jedna linia)' }), '{"a":1}');
  assert.equal(run('format_json', '"just text"'), '"just text"');
  assert.throws(() => run('format_json', '{"a": 1,}'), /nie jest poprawny JSON/);
});

test('clean up keeps emoji families and joiners inside words', () => {
  assert.equal(run('clean_whitespace', 'a\u200Bb 👨\u200D👩\u200D👧 می\u200Cخواهم'), 'ab 👨\u200D👩\u200D👧 می\u200Cخواهم');
});

test('remove accents only touches Latin letters', () => {
  assert.equal(run('remove_diacritics', 'Zażółć crème が ё й ❤️'), 'Zazolc creme が ё й ❤️');
});

test('extract: numbers, links and e-mails', () => {
  const numbers = (text) => run('extract_matches', text, { what: 'Liczby', unique: false }).split('\n');
  assert.deepEqual(numbers('Items: 1,2,3 date 2024-01-05'), ['1', '2', '3', '2024', '01', '05']);
  assert.deepEqual(numbers('1,234,567.89 and 1.234.567,89 and 3,14 and -5 and 1 000'), [
    '1,234,567.89', '1.234.567,89', '3,14', '-5', '1', '000',
  ]);
  assert.equal(
    run('extract_matches', 'See https://en.wikipedia.org/wiki/Foo_(bar), (https://x.pl/A) and https://x.pl/a.', { what: 'Linki (adresy stron)' }),
    'https://en.wikipedia.org/wiki/Foo_(bar)\nhttps://x.pl/A\nhttps://x.pl/a'
  );
  assert.equal(run('extract_matches', 'A@x.pl a@x.pl <b@y.com>'), 'A@x.pl\nb@y.com');
});

test('built-in patterns stay fast on text without spaces', () => {
  assertFast(() => run('extract_matches', 'a.'.repeat(150000)), 1000, 'e-mail scan');
  assertFast(() => run('sentence_case', `a${'\n'.repeat(100000)}!`), 1000, 'sentence case');
  assertFast(() => countStats('word '.repeat(400000)), 1000, 'stats');
  assert.equal(countStats(' a\u00A0b\n\tc  ').words, 3);
});

test('regex mode accepts escapes that other editors allow', () => {
  assert.equal(run('find_replace', 'a@b_c', { find: '\\@|\\_', replace: '-', use_regex: true }), 'a-b-c');
  assert.throws(() => run('find_replace', 'a', { find: '(', use_regex: true }), /Wzorzec jest niepoprawny/);
});

test('column ranges are bounded', () => {
  assert.throws(() => parseColumnSpec('1-2000000000'), /kolumny/);
  assert.equal(parseColumnSpec('1-500').length, 500);
});

test('url encoding survives broken characters', () => {
  assert.equal(run('url_encode', 'a\uD83Db'), 'a%EF%BF%BDb');
});

test('file decoding picks a sensible encoding', async () => {
  const { decodeBytes } = await import('./fileIO.js');
  const bytes = (...values) => Uint8Array.from(values);
  const ascii = (text) => [...text].map((ch) => ch.charCodeAt(0));
  // "zażółć" in Windows-1250 and "ąśź" in ISO-8859-2
  assert.deepEqual(decodeBytes(bytes(0x7a, 0x61, 0xbf, 0xf3, 0xb3, 0xe6)), { text: 'zażółć', encoding: 'Windows-1250' });
  assert.deepEqual(decodeBytes(bytes(0xb1, 0xb6, 0xbc)), { text: 'ąśź', encoding: 'ISO-8859-2' });
  assert.deepEqual(decodeBytes(bytes(0xb9, 0x9c, 0x9f)), { text: 'ąśź', encoding: 'Windows-1250' });
  // One damaged byte in a large UTF-8 file must not turn the whole file into gibberish.
  const large = decodeBytes(bytes(...new TextEncoder().encode('zażółć '.repeat(1000)), 0xff, ...ascii(' end')));
  assert.equal(large.encoding, 'UTF-8');
  assert.ok(large.text.startsWith('zażółć zażółć') && large.text.endsWith('\uFFFD end'));
});

test('count by column groups rows and puts the most frequent first', () => {
  const csv = 'city;name\nKraków;Anna\nGdańsk;Jan\nkraków;Ola\n\nKraków;Ewa\n';
  assert.equal(run('count_by_column', csv, { column: '1' }), 'city;liczba\nKraków;3\nGdańsk;1\n');
  assert.equal(
    run('count_by_column', csv, { column: '1', case_insensitive: false }),
    'city;liczba\nKraków;2\nGdańsk;1\nkraków;1\n'
  );
  assert.equal(run('count_by_column', 'a,x\nb,y\na,z', { column: '1', has_header: false }), 'a,2\nb,1');
});

test('column totals understand everyday number formats', () => {
  const totals = (text, params) => run('column_totals', text, { column: '2', ...params });
  assert.equal(
    totals('item;price\nA;1 234,50 zł\nB;10\nC;n/a\nD;-4,5\n'),
    'Znalezione liczby: 3\nSuma: 1240\nŚrednia: 413.333333\nNajmniejsza: -4.5\nNajwiększa: 1234.5\nPominięte (to nie liczby): 1\n'
  );
  assert.equal(totals('a,"1,234.50"\nb,$0.50', { has_header: false }), 'Znalezione liczby: 2\nSuma: 1235\nŚrednia: 617.5\nNajmniejsza: 0.5\nNajwiększa: 1234.5');
  assert.equal(totals('a;1.234.567\nb;0,1\nc;0,2', { has_header: false }).split('\n')[1], 'Suma: 1234567.3');
  assert.throws(() => totals('a;b\nx;y'), /nie ma liczb/);
});

test('a file can be re-read in an encoding chosen by the user', async () => {
  const { decodeBytes, ENCODING_CHOICES } = await import('./fileIO.js');
  const bytes = Uint8Array.from([0x6e, 0x69, 0xf1, 0x6f]); // "niño" in Windows-1252
  assert.deepEqual(decodeBytes(bytes, 'Windows-1252'), { text: 'niño', encoding: 'Windows-1252' });
  assert.equal(decodeBytes(bytes).encoding, 'Windows-1250');
  assert.ok(ENCODING_CHOICES.includes(decodeBytes(bytes).encoding));
  assert.throws(() => decodeBytes(bytes, 'made-up'), /kodowanie/i);
});

test('remove html keeps the words and drops the markup', () => {
  const html = '<div class="a"><h1>Tytuł &amp; reszta</h1><p>Zażółć <b>gęślą</b>&nbsp;jaźń<br>druga &lt;linia&gt; &#8211; &#x142;</p>'
    + '<script>var x = "<p>nie</p>";</script><style>p { color: red }</style><ul><li>jeden</li><li>dwa</li></ul></div>';
  assert.equal(run('strip_html', html), 'Tytuł & reszta\nZażółć gęślą jaźń\ndruga <linia> – ł\njeden\ndwa');
  assert.equal(run('strip_html', 'a < b and c > d'), 'a < b and c > d');
  assert.equal(run('strip_html', '<script>never closed'), '');
  assertFast(() => run('strip_html', '<script>'.repeat(200000)), 1000, 'strip html');
});

test('fill a template once per row', () => {
  const rows = 'Anna;Kraków\nJan;"Łódź; centrum"\n\n';
  assert.equal(
    run('fill_template', rows, { template: 'Hello {1} from {2}! ({line}) {9} {x}' }),
    'Hello Anna from Kraków! (Anna;Kraków) {9} {x}\nHello Jan from Łódź; centrum! (Jan;"Łódź; centrum") {9} {x}\n'
  );
  assert.equal(
    run('fill_template', 'name,city\nAnna,Kraków', { template: "UPDATE t SET city='{city}' WHERE name='{Name}';\\n--", has_header: true }),
    "UPDATE t SET city='Kraków' WHERE name='Anna';\n--"
  );
  assert.equal(run('fill_template', 'single\nvalues', { template: '[{1}]' }), '[single]\n[values]');
});

// --- Second review round ---

test('numbers in a column: the decimal mark is worked out from the whole column', () => {
  const sum = (cells) => run('column_totals', cells.join('\n'), { column: '1', has_header: false, delimiter: 'Tabulator' }).split('\n')[1];
  assert.equal(sum(['1,234', '2,500']), 'Suma: 3734');
  assert.equal(sum(['$1,234', '0.50']), 'Suma: 1234.5');
  assert.equal(sum(['1.234', '0,5']), 'Suma: 1234.5');
  assert.equal(sum(['1,234', '0,5']), 'Suma: 1.734');
  assert.equal(sum(['12.5', '1.25']), 'Suma: 13.75');
  assert.equal(sum(['v1.2.3', '7']), 'Suma: 7');
});

test('sort by column sorts real numbers by value', () => {
  const sorted = run('sort_by_column', ['-5', '3', '1.10', 'abc', '1.5', '-10'].join('\n'), { column: '1', has_header: false, delimiter: 'Tabulator' });
  assert.equal(sorted, ['-10', '-5', '1.10', '1.5', '3', 'abc'].join('\n'));
  assert.equal(
    run('sort_by_column', 'p\n1 200,50 zł\n99,90 zł\n1 000 zł', { column: '1', delimiter: 'Tabulator' }),
    'p\n99,90 zł\n1 000 zł\n1 200,50 zł'
  );
});

test('extract numbers keeps decimals in a comma-separated row', () => {
  const numbers = (text) => run('extract_matches', text, { what: 'Liczby', unique: false }).split('\n');
  assert.deepEqual(numbers('1.5,2.5,3.5'), ['1.5', '2.5', '3.5']);
  assert.deepEqual(numbers('1,5.2,5.3,5'), ['1,5', '2,5', '3,5']);
  assert.deepEqual(numbers('12.05.2024'), ['12', '05', '2024']);
});

test('small edge cases from review', () => {
  assert.throws(() => run('keep_lines', 'a\nb', { count: '  ' }), /liczbą całkowitą/);
  assert.equal(
    run('extract_matches', '(see https://x.pl/a_(b)). And (https://x.pl/c).', { what: 'Linki (adresy stron)' }),
    'https://x.pl/a_(b)\nhttps://x.pl/c'
  );
  assert.equal(
    run('find_replace', 'a@b @ c', { find: '\\@', replace: '#', use_regex: true, whole_word: true }),
    'a@b # c'
  );
});

test('table tools respect blank lines', () => {
  assert.equal(run('dedupe_by_column', 'n,e\na,X\nb,x\n\nc,y', { column: '2' }), 'n,e\na,X\n\nc,y');
  assert.equal(run('dedupe_by_column', '\nn,e\na,X\nb,x', { column: '2' }), '\nn,e\na,X');
  assert.equal(run('sort_by_column', '\nn,e\nb,2\n\na,1', { column: '1' }), '\nn,e\na,1\nb,2');
});

test('tools can be found with Polish words, with or without accents', async () => {
  const { KEYWORDS_PL } = await import('./keywordsPl.js');
  const names = new Set(OPERATIONS.map((op) => op.name));
  for (const name of Object.keys(KEYWORDS_PL)) assert.ok(names.has(name), `unknown tool: ${name}`);
  for (const name of names) assert.ok(KEYWORDS_PL[name]?.length > 0, `no Polish words for: ${name}`);
  const found = (query) => groupOperations(query).flatMap((group) => group.operations.map((op) => op.name));
  assert.ok(found('usuń duplikaty').includes('remove_duplicates'));
  assert.ok(found('usun puste').includes('remove_empty_lines'));
  assert.deepEqual(found('ZSUMUJ kolumne'), ['column_totals']);
  assert.ok(found('średnik').includes('convert_delimiter'));
  assert.ok(found('Semicolon').includes('convert_delimiter'));
  assert.deepEqual(found('xyzzy'), []);
});

// --- Third review round ---

test('only real numbers count as numbers', () => {
  assert.equal(
    run('column_totals', 'id;x\nORD-123;1\nORD-124;2\n5;3\n1e5;4', { column: '1' }),
    'Znalezione liczby: 1\nSuma: 5\nŚrednia: 5\nNajmniejsza: 5\nNajwiększa: 5\nPominięte (to nie liczby): 3'
  );
  assert.equal(
    run('column_totals', '12,5%\n€ 3,50\n1 234,50 PLN\n-1,5 zł\n(5)', { column: '1', has_header: false, delimiter: 'Tabulator' }).split('\n')[1],
    'Suma: 1249'
  );
  assert.equal(
    run('sort_by_column', 'zed@x.pl\nann2@x.pl\nbob@x.pl', { column: '1', has_header: false, delimiter: 'Tabulator' }),
    'ann2@x.pl\nbob@x.pl\nzed@x.pl'
  );
});

test('remove html copes with whole pages, tables and awkward tags', () => {
  const strip = (html) => run('strip_html', html);
  assert.equal(strip('<!DOCTYPE html><?xml version="1.0"?><html><head><title>T</title></head><body><p>Hi</p></body></html>'), 'Hi');
  assert.equal(strip('<table><tr><td>Name</td><td>City</td></tr><tr><td>Ann</td><th>Kr</th></tr></table>'), 'Name\tCity\nAnn\tKr');
  assert.equal(strip('<table>\n  <tr>\n    <td>Name</td>\n    <td>City</td>\n  </tr>\n</table>'), 'Name\tCity');
  assert.equal(strip('<a title="a>b" href=\'x>y\'>link</a> text'), 'link text');
  assert.equal(strip('Gr&uuml;&szlig;e caf&eacute; 5 &times; 3 &pound; &zdot;&oacute;&lstrok;&cacute; &Zdot;&Lstrok;'), 'Grüße café 5 × 3 £ żółć ŻŁ');
  assert.equal(strip('line one <b>bold</b>\nline two'), 'line one bold\nline two');
  assert.equal(strip('<header>Top</header><p>Body</p>'), 'Top\nBody');
  assertFast(() => strip('<a "'.repeat(200000)), 1500, 'unbalanced quotes');
  assertFast(() => strip("<a '".repeat(100000) + '<a "'.repeat(100000)), 1500, 'mixed quotes');
});

test('links inside Polish quotation marks are extracted cleanly', () => {
  assert.equal(
    run('extract_matches', 'Zobacz „https://x.pl/a” oraz «https://y.pl/b» i https://z.pl/q…', { what: 'Linki (adresy stron)' }),
    'https://x.pl/a\nhttps://y.pl/b\nhttps://z.pl/q'
  );
});

test('a plain column of values is not mistaken for a table', async () => {
  const { detectDelimiter } = await import('./ops/data.js');
  assert.throws(() => detectDelimiter(['12,5', '8', '1 234,00']), /oddzielone/);
  assert.equal(detectDelimiter(['name,note', 'Anna,"likes tea, coffee"', 'Jan,x']), ',');
  assert.equal(detectDelimiter(['a;b,c', 'd;e', 'f;g,h,i']), ';');
  assert.equal(detectDelimiter(['a\tb c', 'd\te f']), '\t');
  assert.equal(run('column_totals', '12,5\n8\n1 234,00', { has_header: false }).split('\n')[1], 'Suma: 1254.5');
  assert.equal(run('column_totals', 'price\n12,5\n8').split('\n')[1], 'Suma: 20.5');
  assert.equal(run('count_by_column', 'Kraków\nGdańsk\nkraków', { has_header: false }), 'Kraków\t2\nGdańsk\t1');
  assert.equal(run('sort_by_column', '10\n9\n100', { has_header: false }), '9\n10\n100');
  assert.equal(run('dedupe_by_column', 'a\nA\nb', { has_header: false }), 'a\nb');
  assert.throws(() => run('extract_column', 'abc\ndef', { columns: '2' }), /oddzielone/);
});

test('a first row that is a number is data, not a header', () => {
  assert.equal(run('column_totals', '12,5\n8\n1 234,00').split('\n')[1], 'Suma: 1254.5');
  assert.equal(run('column_totals', 'price\n12,5\n8').split('\n')[0], 'Znalezione liczby: 2');
  assert.equal(run('sort_by_column', '10\n9\n100'), '9\n10\n100');
  assert.equal(run('sort_by_column', 'amount\n10\n9'), 'amount\n9\n10');
  assert.equal(run('sort_by_column', 'b\na\nc'), 'b\na\nc');
});

test('fourth review: title lines and numeric headers', async () => {
  const { detectDelimiter } = await import('./ops/data.js');
  assert.equal(detectDelimiter(['Report', 'a,b,c', '1,2,3', '4,5,6']), ',');
  assert.equal(detectDelimiter(['a,b,c', '1,2,3', '4,5,6', 'Total']), ',');
  assert.throws(() => detectDelimiter(['12,5', '8', '3,10', '7']), /oddzielone/);
  assert.equal(
    run('sort_by_column', '2023;2024;2025\n5;3;1\n2;9;9', { column: '2' }),
    '2023;2024;2025\n5;3;1\n2;9;9'
  );
  assert.equal(run('column_totals', '2023;2024\n5;3\n2;9', { column: '2' }).split('\n')[1], 'Suma: 12');
  assert.equal(run('column_totals', '12,5\n8').split('\n')[1], 'Suma: 20.5');
});

test('filter by column', () => {
  const csv = 'name;city;amount\nAnna;Kraków;120,50\nJan;Gdańsk;80\nOla;kraków;\n\nEwa;Nowy Kraków;1 000\n';
  const filter = (params) => run('filter_by_column', csv, { column: '2', ...params });
  assert.equal(filter({ value: 'kraków' }), 'name;city;amount\nAnna;Kraków;120,50\nOla;kraków;\nEwa;Nowy Kraków;1 000\n');
  assert.equal(filter({ condition: 'jest dokładnie', value: 'kraków' }), 'name;city;amount\nAnna;Kraków;120,50\nOla;kraków;\n');
  assert.equal(filter({ condition: 'nie zawiera', value: 'kraków' }), 'name;city;amount\nJan;Gdańsk;80\n');
  assert.equal(filter({ column: '3', condition: 'jest większa niż', value: '100' }), 'name;city;amount\nAnna;Kraków;120,50\nEwa;Nowy Kraków;1 000\n');
  assert.equal(filter({ column: '3', condition: 'jest mniejsza niż', value: '100,5' }), 'name;city;amount\nJan;Gdańsk;80\n');
  assert.equal(filter({ column: '3', condition: 'jest pusta' }), 'name;city;amount\nOla;kraków;\n');
  assert.equal(filter({ column: '3', condition: 'nie jest pusta', has_header: false }).split('\n').length, 5);
  assert.throws(() => filter({ condition: 'jest większa niż', value: 'abc' }), /liczb/);
  assert.throws(() => filter({ value: '' }), /Wpisz tekst/);
});

test('filter by column: the typed value does not change how the column is read', () => {
  const greater = (rows, value) =>
    run('filter_by_column', rows.join('\n'), { column: '1', condition: 'jest większa niż', value, has_header: false, delimiter: 'Średnik (;)' });
  assert.equal(greater(['2,5;x', '3,5;x', '0,5;x'], '1.5'), '2,5;x\n3,5;x');
  assert.equal(greater(['1.234,50;x', '0,5;x'], '1.5'), '1.234,50;x');
  assert.equal(greater(['2.5;x', '0.5;x'], '1,5'), '2.5;x');
  assert.equal(run('filter_by_column', 'a\n\nb', { condition: 'jest pusta', has_header: false }), '');
  assert.equal(run('filter_by_column', 'a;1\n\nb;', { column: '2', condition: 'jest pusta', has_header: false }), 'b;');
});

test('options saved under their old English names still work', () => {
  assert.equal(runOperation('keep_lines', 'a\nb\nc', { mode: 'Keep the last lines', count: '1' }), 'c');
  assert.equal(runOperation('extract_matches', 'a 12 b', { what: 'Numbers' }), '12');
});
