/**
 * Runs operations off the main thread so the page stays responsive with very large texts.
 */
import { runOperation } from './registry.js';
import { countStats } from './textUtils.js';

function describeError(error) {
  if (error?.name === 'OperationError') {
    return error.message;
  }
  if (error instanceof RangeError) {
    return 'The result is too large for the browser to handle. Try a smaller part of the text.';
  }
  return `Something went wrong while processing the text (${error?.message ?? 'unknown error'}).`;
}

self.onmessage = (event) => {
  const { id, name, text, params } = event.data;
  const startedAt = performance.now();
  try {
    const output = runOperation(name, text, params);
    self.postMessage({
      id,
      ok: true,
      output,
      stats: countStats(output),
      durationMs: performance.now() - startedAt,
    });
  } catch (error) {
    self.postMessage({ id, ok: false, error: describeError(error) });
  }
};
