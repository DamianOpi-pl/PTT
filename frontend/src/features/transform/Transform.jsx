/**
 * Transform page: paste or drop text on the left, pick a tool, get the result on the right.
 * Everything runs in the browser — the text never leaves the user's computer.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { historyAPI } from '../../services/api';
import { useAuth } from '../../services/authContext';
import PageLayout from '../../components/PageLayout';
import OperationsSidebar from './OperationsSidebar';
import ParametersPanel from './ParametersPanel';
import ResultPane from './ResultPane';
import { OPERATIONS, getOperation, missingRequired, resolveParams } from './engine/registry.js';
import { countStats } from './engine/textUtils.js';
import { useTransformRunner } from './engine/useTransformRunner.js';
import { ENCODING_CHOICES, FileReadError, downloadText, formatBytes, formatCount, readTextFile } from './engine/fileIO.js';
import './transform.css';

const LAST_OPERATION_KEY = 'ptt.lastOperation';
const TOOL_PARAM = 'tool';
const PAGE_TITLE = 'PTT - Powerful Text Transformer';
const NO_PARAMETERS = Object.freeze({});
const LEAVE_WARNING_CHARS = 2000;
const INPUT_SYNC_MS = 250;
const TOAST_MS = 2500;
const CLEAR_CONFIRM_MS = 3000;
// Above this size the input is shown as a read-only preview so the page stays fast.
const INPUT_EDIT_LIMIT = 1_000_000;
const INPUT_PREVIEW_CHARS = 200_000;
const HTTP_TOO_LARGE = 413;

function loadLastOperation() {
  try {
    return getOperation(localStorage.getItem(LAST_OPERATION_KEY)) ?? OPERATIONS[0];
  } catch {
    return OPERATIONS[0];
  }
}

function rememberOperation(name) {
  try {
    localStorage.setItem(LAST_OPERATION_KEY, name);
  } catch {
    // Storage can be unavailable (private mode); remembering the tool is optional.
  }
}

/** "orders.csv" + sort_lines -> "orders-sort_lines.csv"; pasted text -> "sort_lines-result.txt" */
function resultFileName(sourceName, operationName) {
  if (!sourceName) return `${operationName}-result.txt`;
  const dot = sourceName.lastIndexOf('.');
  const base = dot > 0 ? sourceName.slice(0, dot) : sourceName;
  const extension = dot > 0 ? sourceName.slice(dot) : '.txt';
  return `${base}-${operationName}${extension}`;
}

export default function Transform() {
  const { isAuthenticated } = useAuth();
  // The selected tool lives in the address (?tool=sort_lines) so it can be bookmarked and shared.
  const [searchParams, setSearchParams] = useSearchParams();
  // Without ?tool= in the address (e.g. after clicking the logo) stay on the tool used last.
  const [lastOperation, setLastOperation] = useState(loadLastOperation);
  const operation = getOperation(searchParams.get(TOOL_PARAM)) ?? lastOperation;
  // The opened file: { name, file, encoding }. Kept so it can be re-read in another encoding.
  const [source, setSource] = useState(null);
  // Options are kept per tool, so switching tools and coming back does not lose them.
  // History's "run again" hands over the saved text and options through the router.
  const location = useLocation();
  const navigate = useNavigate();
  const handover = location.state;
  // Use the hand-over once: left in the browser history it would overwrite later edits on reload or Back.
  useEffect(() => {
    if (handover) navigate(`${location.pathname}${location.search}`, { replace: true, state: null });
  }, [handover, navigate, location.pathname, location.search]);
  const [parametersByTool, setParametersByTool] = useState(() =>
    handover?.parameters ? { [operation.name]: handover.parameters } : {}
  );
  const parameters = parametersByTool[operation.name] ?? NO_PARAMETERS;
  const setParameters = (values) => setParametersByTool((prev) => ({ ...prev, [operation.name]: values }));
  const [steps, setSteps] = useState(() => [
    { text: typeof handover?.text === 'string' ? handover.text : '' },
  ]);
  const [activeStep, setActiveStep] = useState(0);
  const [inputVersion, setInputVersion] = useState(0);
  const [error, setError] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);
  const [toast, setToast] = useState(null);
  const [wrapLines, setWrapLines] = useState(true);

  const inputRef = useRef(null);
  const syncTimerRef = useRef(null);
  const toastTimerRef = useRef(null);
  const clearTimerRef = useRef(null);

  const currentText = steps[activeStep]?.text ?? '';
  const hasText = currentText.length > 0;
  const isLargeInput = currentText.length > INPUT_EDIT_LIMIT;

  const missing = useMemo(() => missingRequired(operation, parameters), [operation, parameters]);
  const request = useMemo(
    () =>
      hasText && missing.length === 0
        ? { name: operation.name, text: currentText, params: resolveParams(operation, parameters) }
        : null,
    [hasText, missing, operation, parameters, currentText]
  );
  const result = useTransformRunner(request);
  const inputStats = useMemo(() => countStats(currentText), [currentText]);
  // Tell people when a tool had nothing to do, instead of leaving them comparing two identical texts.
  const isUnchanged = result.status === 'done' && result.request?.text === currentText && result.output === currentText;

  useEffect(
    () => () => {
      clearTimeout(syncTimerRef.current);
      clearTimeout(toastTimerRef.current);
      clearTimeout(clearTimerRef.current);
    },
    []
  );

  useEffect(() => {
    document.title = `${operation.label} · ${PAGE_TITLE}`;
    return () => {
      document.title = PAGE_TITLE;
    };
  }, [operation]);

  // Closing or reloading the tab would throw the work away, so ask first when there is real work.
  const hasUnsavedWork = steps.length > 1 || currentText.length > LEAVE_WARNING_CHARS;
  useEffect(() => {
    if (!hasUnsavedWork) return undefined;
    const warn = (event) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedWork]);

  const showToast = (message) => {
    clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => setToast(null), TOAST_MS);
  };

  /** Save what was typed into the active step (later steps depended on the old text, so drop them). */
  const commitInput = (value) => {
    setSteps((prev) =>
      (prev[activeStep]?.text ?? '') === value ? prev : [...prev.slice(0, activeStep), { text: value }]
    );
  };

  /**
   * A text box always reports "\n" line breaks. Files from Windows use "\r\n", so put those
   * back; otherwise merely clicking into the box would count as an edit and change the file.
   */
  const readBox = () => {
    const value = inputRef.current.value;
    return currentText.includes('\r\n') ? value.replace(/\n/g, '\r\n') : value;
  };

  const flushInput = () => {
    clearTimeout(syncTimerRef.current);
    if (inputRef.current && !isLargeInput) {
      commitInput(readBox());
    }
  };

  /**
   * Commit text that is still waiting in the box. Returns true when it differed, i.e. the
   * result on screen belongs to the older text and must not be copied or continued from.
   */
  const commitPendingInput = () => {
    clearTimeout(syncTimerRef.current);
    if (!inputRef.current || isLargeInput) return false;
    const typed = readBox();
    if (typed === currentText) return false;
    commitInput(typed);
    showToast('Updating the result — try again in a moment');
    return true;
  };

  const handleInputChange = () => {
    // The text is no longer what the file held, so re-reading the file must not replace it.
    if (source) setSource(null);
    clearTimeout(syncTimerRef.current);
    syncTimerRef.current = setTimeout(() => {
      if (inputRef.current) commitInput(readBox());
    }, INPUT_SYNC_MS);
  };

  /** Replace the text of the active step from code (file, clear). */
  const replaceInput = (text) => {
    clearTimeout(syncTimerRef.current);
    setSteps((prev) => [...prev.slice(0, activeStep), { text }]);
    setInputVersion((version) => version + 1);
  };

  /** Very large pastes skip the text box (which would freeze) and go straight into the step. */
  const handlePaste = (e) => {
    const pasted = e.clipboardData?.getData('text') ?? '';
    if (pasted.length <= INPUT_EDIT_LIMIT) return;
    e.preventDefault();
    const box = e.target;
    // Keep what is already in the box: put the paste where the cursor / selection is.
    const combined = isLargeInput
      ? pasted
      : box.value.slice(0, box.selectionStart) + pasted + box.value.slice(box.selectionEnd);
    replaceInput(combined);
    setSource(null);
    showToast(`Pasted ${formatCount(pasted.length)} characters`);
  };

  const selectOperation = (next) => {
    flushInput();
    setSearchParams({ [TOOL_PARAM]: next.name });
    setError('');
    rememberOperation(next.name);
    setLastOperation(next);
  };

  /** Fill in the tool's sample text so a new user can see what it does. */
  const handleTryExample = () => {
    replaceInput(operation.example.input);
    setParameters(operation.example.params ?? {});
    setSource(null);
  };

  const goToStep = (index) => {
    if (index === activeStep) return;
    flushInput();
    setActiveStep(index);
  };

  const handleContinue = () => {
    if (commitPendingInput() || result.status !== 'done') return;
    setSteps((prev) => [...prev.slice(0, activeStep + 1), { text: result.output, label: operation.label }]);
    setActiveStep(activeStep + 1);
  };

  const handleCopy = async () => {
    if (commitPendingInput() || result.status !== 'done' || !result.output) return;
    try {
      await navigator.clipboard.writeText(result.output);
      showToast('Result copied');
    } catch {
      showToast('Could not copy automatically — use Download instead');
    }
  };

  const handleDownload = () => {
    if (commitPendingInput() || result.status !== 'done' || !result.output) return;
    downloadText(result.output, resultFileName(source?.name, operation.name));
  };

  const loadFile = async (file, forcedEncoding) => {
    if (!file) return;
    setError('');
    try {
      const { text, encoding } = await readTextFile(file, forcedEncoding);
      replaceInput(text);
      setSource({ name: file.name, file, encoding });
      showToast(`Loaded ${file.name} (${formatBytes(file.size)}, ${encoding})`);
    } catch (err) {
      setError(err instanceof FileReadError ? err.message : 'The file could not be opened.');
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    loadFile(e.dataTransfer.files[0]);
  };

  const handleFileUpload = (e) => {
    loadFile(e.target.files[0]);
    e.target.value = '';
  };

  const handleClear = () => {
    if (steps.length > 1 && !clearConfirm) {
      setClearConfirm(true);
      clearTimerRef.current = setTimeout(() => setClearConfirm(false), CLEAR_CONFIRM_MS);
      return;
    }
    clearTimeout(clearTimerRef.current);
    clearTimeout(syncTimerRef.current);
    setClearConfirm(false);
    setSteps([{ text: '' }]);
    setActiveStep(0);
    setInputVersion((version) => version + 1);
    setSource(null);
    setError('');
  };

  const handleSaveToHistory = async () => {
    if (commitPendingInput() || result.status !== 'done') return;
    try {
      await historyAPI.create({
        operation: operation.name,
        parameters: request.params,
        input_text: currentText,
        output_text: result.output,
        statistics: { input: inputStats, output: result.stats },
      });
      showToast('Saved to history');
    } catch (err) {
      setError(
        err.response?.status === HTTP_TOO_LARGE
          ? 'This text is too large to save to history. You can still download the result.'
          : 'Could not save to history. Please try again.'
      );
    }
  };

  const handleKeyDown = (e) => {
    if (!(e.ctrlKey || e.metaKey)) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      handleContinue();
    } else if (e.shiftKey && e.key.toLowerCase() === 'c') {
      e.preventDefault();
      handleCopy();
    }
  };

  const canClear = steps.length > 1 || hasText;

  return (
    <PageLayout showAd={true}>
      <div className="transform-container" onKeyDown={handleKeyDown}>
        <div className="transform-content">
          <OperationsSidebar selectedName={operation.name} onSelect={selectOperation} />

          <div className="main-content">
            <header className="tool-intro">
              <h1 className="tool-title">{operation.label}</h1>
              <p className="tool-description">{operation.description}</p>
              <p className="tool-privacy">Works in your browser — your text is not sent anywhere.</p>
            </header>

            {error && (
              <div className="error-message" role="alert">
                {error}
              </div>
            )}

            <ParametersPanel
              operation={operation}
              values={parameters}
              onChange={setParameters}
              missing={hasText ? missing : []}
            />

            <div className={`panes${wrapLines ? '' : ' no-wrap'}`}>
              <section className="pane" aria-label="Your text">
                <div className="text-header">
                  <div className="step-tabs">
                    {steps.map((step, i) => (
                      <button
                        type="button"
                        key={i}
                        className={`step-tab${activeStep === i ? ' active' : ''}`}
                        title={i === 0 ? 'The text you started with' : `After: ${step.label ?? 'step ' + i}`}
                        onClick={() => goToStep(i)}
                      >
                        {i === 0 ? 'Your text' : `Step ${i}`}
                      </button>
                    ))}
                  </div>

                  <div className="text-header-actions">
                    {!hasText && (
                      <button
                        type="button"
                        className="btn-text-action btn-example"
                        onClick={handleTryExample}
                        title="Fill in a small sample to see what this tool does"
                      >
                        Try an example
                      </button>
                    )}
                    <label className="btn-text-action" title="Open a text file from your computer (.txt, .csv, .log, .json…)">
                      ↑ Open file
                      <input type="file" style={{ display: 'none' }} onChange={handleFileUpload} />
                    </label>
                    <button
                      type="button"
                      className={`btn-text-action${clearConfirm ? ' confirm-active' : ''}`}
                      onClick={handleClear}
                      disabled={!canClear}
                      title={clearConfirm ? 'Click again to remove the text and all steps' : 'Remove the text and start over'}
                    >
                      {clearConfirm ? 'Sure?' : 'Clear'}
                    </button>
                  </div>
                </div>

                <div
                  className={`drop-zone pane-body${isDragOver ? ' drag-over' : ''}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={handleDrop}
                >
                  {isDragOver && (
                    <div className="drop-overlay">
                      <span>Drop your file here</span>
                    </div>
                  )}
                  <textarea
                    key={`${activeStep}:${inputVersion}:${isLargeInput}`}
                    ref={inputRef}
                    className="unified-text-area"
                    defaultValue={isLargeInput ? currentText.slice(0, INPUT_PREVIEW_CHARS) : currentText}
                    readOnly={isLargeInput}
                    onChange={handleInputChange}
                    onPaste={handlePaste}
                    onBlur={flushInput}
                    spellCheck={false}
                    aria-label="Your text"
                    placeholder="Paste your text here, or drop a file (.txt, .csv, .log…)"
                  />
                </div>

                <div className="text-stats-footer">
                  {formatCount(inputStats.lines)} lines · {formatCount(inputStats.words)} words ·{' '}
                  {formatCount(inputStats.characters)} characters
                  <button
                    type="button"
                    className="wrap-toggle"
                    onClick={() => setWrapLines((wrap) => !wrap)}
                    title="Wrapping suits ordinary text; turn it off to keep table rows on one line"
                  >
                    {wrapLines ? 'Long lines: wrapped' : 'Long lines: not wrapped'}
                  </button>
                  {source && activeStep === 0 && (
                    <label className="encoding-picker" title="If letters such as ą, é or ü look wrong, try another encoding">
                      {' · '}Letters look wrong? Read file as{' '}
                      <select value={source.encoding} onChange={(e) => loadFile(source.file, e.target.value)}>
                        {ENCODING_CHOICES.map((choice) => (
                          <option key={choice} value={choice}>
                            {choice}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {isLargeInput && (
                    <span className="pane-note">
                      {' '}
                      Large text: showing only the beginning, but all of it is processed. Use Clear to start over.
                    </span>
                  )}
                </div>
              </section>

              <ResultPane
                result={result}
                hasInput={hasText}
                missing={missing}
                inputStats={inputStats}
                isUnchanged={isUnchanged}
                onCopy={handleCopy}
                onDownload={handleDownload}
                onContinue={handleContinue}
              />
            </div>

            <div className="transform-action">
              <button
                type="button"
                onClick={handleCopy}
                className="btn-transform"
                disabled={result.status !== 'done' || !result.output}
              >
                <span>Copy result</span>
              </button>

              {isAuthenticated && result.status === 'done' && (
                <button type="button" onClick={handleSaveToHistory} className="btn-secondary btn-save-history">
                  Save to History
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
      <div className="toast" role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </PageLayout>
  );
}
