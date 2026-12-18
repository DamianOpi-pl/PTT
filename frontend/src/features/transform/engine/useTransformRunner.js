/**
 * Runs the selected operation on the current text and returns a live result.
 * Work happens in a Web Worker; only the newest request counts.
 */
import { useEffect, useRef, useState } from 'react';
import { runOperation } from './registry.js';
import { countStats } from './textUtils.js';

const LARGE_TEXT_CHARS = 500_000;
const DEBOUNCE_MS = 200;
const DEBOUNCE_LARGE_MS = 700;
const TIMEOUT_MS = 30_000;
const TIMEOUT_MESSAGE =
  'Trwa to zbyt długo, więc przetwarzanie zostało przerwane. Spróbuj na mniejszym fragmencie tekstu albo z prostszym wyszukiwaniem.';

const INLINE_LIMIT_CHARS = 2_000_000;
const NO_WORKER_MESSAGE =
  'Przeglądarka nie zdołała uruchomić pomocnika działającego w tle, potrzebnego przy tak dużym tekście. Odśwież stronę albo spróbuj na mniejszym fragmencie.';
const EMPTY = { request: null, status: 'idle', output: '', stats: null, error: '', durationMs: 0 };

function createWorker() {
  return new Worker(new URL('./transform.worker.js', import.meta.url), { type: 'module' });
}

/** Fallback for browsers where the worker cannot start. */
function runInline(request) {
  try {
    const output = runOperation(request.name, request.text, request.params);
    return { status: 'done', output, stats: countStats(output) };
  } catch (error) {
    return { status: 'error', error: error?.message ?? 'Coś poszło nie tak.' };
  }
}

/**
 * @param {{name: string, text: string, params: object} | null} request
 *        Must keep the same identity while nothing changed (wrap in useMemo).
 */
export function useTransformRunner(request) {
  const [result, setResult] = useState(EMPTY);
  const workerRef = useRef(null);
  const workerBrokenRef = useRef(false);
  const busyRef = useRef(false);
  const jobRef = useRef(0);
  const timeoutRef = useRef(null);

  useEffect(
    () => () => {
      workerRef.current?.terminate();
      clearTimeout(timeoutRef.current);
    },
    []
  );

  useEffect(() => {
    if (!request) return undefined;

    const start = () => {
      jobRef.current += 1;
      const id = jobRef.current;
      clearTimeout(timeoutRef.current);
      if (busyRef.current && workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }

      const finish = (payload) => {
        if (id !== jobRef.current) return;
        busyRef.current = false;
        clearTimeout(timeoutRef.current);
        setResult({ ...EMPTY, request, ...payload });
      };
      const dropWorker = () => {
        workerRef.current?.terminate();
        workerRef.current = null;
      };

      // Without a worker the page itself does the work, which would freeze it on big texts.
      const runWithoutWorker = () =>
        request.text.length > INLINE_LIMIT_CHARS
          ? { status: 'error', error: NO_WORKER_MESSAGE }
          : runInline(request);

      if (workerBrokenRef.current) {
        finish(runWithoutWorker());
        return;
      }

      try {
        workerRef.current = workerRef.current ?? createWorker();
        const worker = workerRef.current;
        worker.onmessage = ({ data }) => {
          if (data.id !== id) return;
          finish(
            data.ok
              ? { status: 'done', output: data.output, stats: data.stats, durationMs: data.durationMs }
              : { status: 'error', error: data.error }
          );
        };
        worker.onerror = () => {
          // One crash does not mean workers are unusable: the next request gets a fresh one.
          dropWorker();
          finish(runWithoutWorker());
        };
        busyRef.current = true;
        timeoutRef.current = setTimeout(() => {
          dropWorker();
          finish({ status: 'error', error: TIMEOUT_MESSAGE });
        }, TIMEOUT_MS);
        worker.postMessage({ id, name: request.name, text: request.text, params: request.params });
      } catch {
        workerBrokenRef.current = true;
        dropWorker();
        finish(runWithoutWorker());
      }
    };

    const delay = request.text.length > LARGE_TEXT_CHARS ? DEBOUNCE_LARGE_MS : DEBOUNCE_MS;
    const timer = setTimeout(start, delay);
    return () => clearTimeout(timer);
  }, [request]);

  if (!request) return EMPTY;
  if (result.request === request) return result;
  // While recalculating, keep showing the previous output only if it came from the same tool.
  const previous = result.request?.name === request.name ? result : EMPTY;
  return { ...previous, status: 'running', error: '' };
}
