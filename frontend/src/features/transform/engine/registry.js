/**
 * Single source of truth for all text operations.
 * The sidebar, the parameter form, the help page and the runner all read from here.
 */
import { OperationError } from './textUtils.js';
import { KEYWORDS_PL } from './keywordsPl.js';
import { LINE_OPERATIONS } from './ops/lines.js';
import { TEXT_OPERATIONS } from './ops/text.js';
import { FORMAT_OPERATIONS } from './ops/format.js';
import { DATA_OPERATIONS } from './ops/data.js';
import { ENCODING_OPERATIONS } from './ops/encoding.js';
import { LEGACY_CHOICES } from './legacyChoices.js';

export const CATEGORY_ORDER = ['Linie', 'Tekst', 'Tabele i dane', 'Wielkość liter', 'Kodowanie'];

export const OPERATIONS = [
  ...LINE_OPERATIONS,
  ...TEXT_OPERATIONS,
  ...DATA_OPERATIONS,
  ...FORMAT_OPERATIONS,
  ...ENCODING_OPERATIONS,
];

const ACCENTS_RE = /[\u0300-\u036f]/g;
const BY_NAME = new Map(OPERATIONS.map((op) => [op.name, op]));

export function getOperation(name) {
  return BY_NAME.get(name) ?? null;
}

function resolveValue(param, raw) {
  if (param.type === 'boolean') {
    return typeof raw === 'boolean' ? raw : Boolean(param.default);
  }
  if (param.type === 'choice') {
    if (param.choices.includes(raw)) return raw;
    // Entries saved to history before the interface was translated still use the English names.
    const translated = LEGACY_CHOICES[raw];
    return param.choices.includes(translated) ? translated : param.default;
  }
  return raw === undefined || raw === null ? String(param.default ?? '') : String(raw);
}

/** Fill in defaults and coerce types so `run` always gets a complete, valid object. */
export function resolveParams(operation, rawParams = {}) {
  return Object.fromEntries(
    operation.parameters.map((param) => [param.name, resolveValue(param, rawParams?.[param.name])])
  );
}

/** Required parameters the user has not filled in yet. */
export function missingRequired(operation, rawParams = {}) {
  const resolved = resolveParams(operation, rawParams);
  return operation.parameters.filter((param) => param.required && resolved[param.name] === '');
}

export function runOperation(name, text, rawParams = {}) {
  const operation = getOperation(name);
  if (!operation) {
    throw new OperationError(`Nieznane narzędzie: ${name}`);
  }
  if (typeof text !== 'string') {
    throw new OperationError('Dane wejściowe muszą być tekstem.');
  }
  const missing = missingRequired(operation, rawParams);
  if (missing.length > 0) {
    throw new OperationError(`Uzupełnij: ${missing.map((param) => param.description).join(', ')}`);
  }
  return operation.run(text, resolveParams(operation, rawParams));
}

/** Lower case and without accents, so "usun" finds "usuń" and "ZSUMUJ" finds "zsumuj". */
function searchForm(text) {
  return text.toLowerCase().normalize('NFD').replace(ACCENTS_RE, '').replaceAll('ł', 'l');
}

const SEARCH_TEXT = new Map(
  OPERATIONS.map((op) => [
    op.name,
    searchForm([op.label, op.description, ...(op.keywords ?? []), ...(KEYWORDS_PL[op.name] ?? [])].join(' ')),
  ])
);

function matchesQuery(operation, query) {
  const haystack = SEARCH_TEXT.get(operation.name);
  return query.split(/\s+/).every((word) => haystack.includes(word));
}

/** Operations grouped by category, optionally filtered by a plain-language search. */
export function groupOperations(search = '') {
  const query = searchForm(search.trim());
  const visible = query ? OPERATIONS.filter((op) => matchesQuery(op, query)) : OPERATIONS;
  return CATEGORY_ORDER.map((category) => ({
    category,
    operations: visible.filter((op) => op.category === category),
  })).filter((group) => group.operations.length > 0);
}

/** Example shown on the help page, computed by actually running the operation. */
export function runExample(operation) {
  const { input, params = {} } = operation.example;
  return { input, params, output: runOperation(operation.name, input, params) };
}
