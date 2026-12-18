/**
 * Read-only pane with the live result of the selected tool.
 */
import { formatCount } from './engine/fileIO.js';

export const RESULT_DISPLAY_LIMIT = 300_000;

function describeChange(inputStats, outputStats) {
  const diff = outputStats.lines - inputStats.lines;
  if (diff === 0) return '';
  const lines = Math.abs(diff) === 1 ? 'line' : 'lines';
  return diff < 0
    ? ` · ${formatCount(-diff)} ${lines} removed`
    : ` · ${formatCount(diff)} ${lines} added`;
}

function Message({ kind = 'info', children }) {
  return (
    <div className={`result-message result-message-${kind}`} role={kind === 'error' ? 'alert' : 'status'}>
      {children}
    </div>
  );
}

export default function ResultPane({ result, hasInput, missing, inputStats, isUnchanged, onCopy, onDownload, onContinue }) {
  const isDone = result.status === 'done';
  const hasOutput = isDone && result.output !== '';
  const isTruncated = hasOutput && result.output.length > RESULT_DISPLAY_LIMIT;
  const shown = isTruncated ? result.output.slice(0, RESULT_DISPLAY_LIMIT) : result.output;

  const renderBody = () => {
    if (!hasInput) {
      return <Message>Your result will appear here as soon as you add some text on the left.</Message>;
    }
    if (missing.length > 0) {
      return (
        <Message>
          Fill in “{missing.map((param) => param.description).join('”, “')}” above to see the result.
        </Message>
      );
    }
    if (result.status === 'error') {
      return <Message kind="error">{result.error}</Message>;
    }
    if (result.status === 'running' && !result.output) {
      return <Message>Working on it…</Message>;
    }
    if (isDone && !hasOutput) {
      return <Message>The result is empty — nothing in your text matched.</Message>;
    }
    return (
      <textarea
        className={`unified-text-area result-text-area${result.status === 'running' ? ' is-updating' : ''}`}
        value={shown}
        readOnly
        aria-label="Result"
      />
    );
  };

  return (
    <section className="pane" aria-label="Result">
      <div className="text-header">
        <h2 className="pane-title">
          Result
          {result.status === 'running' && hasInput && missing.length === 0 && (
            <span className="pane-status"> · working…</span>
          )}
        </h2>
        <div className="text-header-actions">
          <button type="button" className="btn-text-action" onClick={onCopy} disabled={!hasOutput} title="Copy the whole result (Ctrl/Cmd+Shift+C)">
            Copy
          </button>
          <button type="button" className="btn-text-action" onClick={onDownload} disabled={!hasOutput} title="Save the whole result as a .txt file">
            ↓ Download
          </button>
          <button type="button" className="btn-text-action" onClick={onContinue} disabled={!isDone} title="Keep working on the result with another tool (Ctrl/Cmd+Enter)">
            Use as input →
          </button>
        </div>
      </div>

      <div className="pane-body">{renderBody()}</div>

      <div className="text-stats-footer">
        {hasOutput && result.stats
          ? `${formatCount(result.stats.lines)} lines · ${formatCount(result.stats.words)} words · ${formatCount(result.stats.characters)} characters${describeChange(inputStats, result.stats)}`
          : '\u00A0'}
        {isUnchanged && (
          <span className="pane-note pane-note-strong">
            {' '}
            Nothing changed — this tool found nothing to do in your text. Check the options above.
          </span>
        )}
        {isTruncated && (
          <span className="pane-note">
            {' '}
            Showing the first {formatCount(RESULT_DISPLAY_LIMIT)} characters. Copy and Download give you everything.
          </span>
        )}
      </div>
    </section>
  );
}
