/**
 * Read-only pane with the live result of the selected tool.
 */
import { formatCount } from './engine/fileIO.js';

export const RESULT_DISPLAY_LIMIT = 300_000;

function describeChange(inputStats, outputStats) {
  const diff = outputStats.lines - inputStats.lines;
  if (diff === 0) return '';
  return diff < 0
    ? ` · usunięto linii: ${formatCount(-diff)}`
    : ` · dodano linii: ${formatCount(diff)}`;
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
      return <Message>Wynik pojawi się tutaj, gdy tylko dodasz tekst po lewej.</Message>;
    }
    if (missing.length > 0) {
      return (
        <Message>
          Uzupełnij powyżej „{missing.map((param) => param.description).join('”, „')}”, aby zobaczyć wynik.
        </Message>
      );
    }
    if (result.status === 'error') {
      return <Message kind="error">{result.error}</Message>;
    }
    if (result.status === 'running' && !result.output) {
      return <Message>Pracuję nad tym…</Message>;
    }
    if (isDone && !hasOutput) {
      return <Message>Wynik jest pusty — nic w Twoim tekście nie pasowało.</Message>;
    }
    return (
      <textarea
        className={`unified-text-area result-text-area${result.status === 'running' ? ' is-updating' : ''}`}
        value={shown}
        readOnly
        aria-label="Wynik"
      />
    );
  };

  return (
    <section className="pane" aria-label="Wynik">
      <div className="text-header">
        <h2 className="pane-title">
          Wynik
          {result.status === 'running' && hasInput && missing.length === 0 && (
            <span className="pane-status"> · pracuję…</span>
          )}
        </h2>
        <div className="text-header-actions">
          <button type="button" className="btn-text-action" onClick={onCopy} disabled={!hasOutput} title="Skopiuj cały wynik (Ctrl/Cmd+Shift+C)">
            Kopiuj
          </button>
          <button type="button" className="btn-text-action" onClick={onDownload} disabled={!hasOutput} title="Zapisz cały wynik jako plik .txt">
            ↓ Pobierz
          </button>
          <button type="button" className="btn-text-action" onClick={onContinue} disabled={!isDone} title="Pracuj dalej na wyniku innym narzędziem (Ctrl/Cmd+Enter)">
            Użyj dalej →
          </button>
        </div>
      </div>

      <div className="pane-body">{renderBody()}</div>

      <div className="text-stats-footer">
        {hasOutput && result.stats
          ? `linii: ${formatCount(result.stats.lines)} · słów: ${formatCount(result.stats.words)} · znaków: ${formatCount(result.stats.characters)}${describeChange(inputStats, result.stats)}`
          : '\u00A0'}
        {isUnchanged && (
          <span className="pane-note pane-note-strong">
            {' '}
            Nic się nie zmieniło — to narzędzie nie znalazło w Twoim tekście nic do zrobienia. Sprawdź opcje powyżej.
          </span>
        )}
        {isTruncated && (
          <span className="pane-note">
            {' '}
            Widać pierwsze {formatCount(RESULT_DISPLAY_LIMIT)} znaków. Kopiuj i Pobierz dają całość.
          </span>
        )}
      </div>
    </section>
  );
}
