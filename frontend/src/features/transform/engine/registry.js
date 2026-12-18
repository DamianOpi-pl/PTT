/**
 * Single source of truth for all text operations.
 * The sidebar, the parameter form, the help page and the runner all read from here.
 */
import { OperationError } from './textUtils.js';
import { LINE_OPERATIONS } from './ops/lines.js';
import { TEXT_OPERATIONS } from './ops/text.js';
import { FORMAT_OPERATIONS } from './ops/format.js';
import { DATA_OPERATIONS } from './ops/data.js';
import { ENCODING_OPERATIONS } from './ops/encoding.js';

export const CATEGORY_ORDER = ['Lines', 'Text', 'Data', 'Format', 'Encoding'];

export const OPERATIONS = [
  ...LINE_OPERATIONS,
  ...TEXT_OPERATIONS,
  ...DATA_OPERATIONS,
  ...FORMAT_OPERATIONS,
  ...ENCODING_OPERATIONS,
];

const BY_NAME = new Map(OPERATIONS.map((op) => [op.name, op]));

export function getOperation(name) {
  return BY_NAME.get(name) ?? null;
}

function resolveValue(param, raw) {
  if (param.type === 'boolean') {
    return typeof raw === 'boolean' ? raw : Boolean(param.default);
  }
  if (param.type === 'choice') {
    return param.choices.includes(raw) ? raw : param.default;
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
    throw new OperationError(`Unknown operation: ${name}`);
  }
  if (typeof text !== 'string') {
    throw new OperationError('The input must be text.');
  }
  const missing = missingRequired(operation, rawParams);
  if (missing.length > 0) {
    throw new OperationError(`Please fill in: ${missing.map((param) => param.description).join(', ')}`);
  }
  return operation.run(text, resolveParams(operation, rawParams));
}

function matchesQuery(operation, query) {
  const haystack = [operation.label, operation.description, ...(operation.keywords ?? [])]
    .join(' ')
    .toLowerCase();
  return query.split(/\s+/).every((word) => haystack.includes(word));
}

/** Operations grouped by category, optionally filtered by a plain-language search. */
export function groupOperations(search = '') {
  const query = search.trim().toLowerCase();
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
