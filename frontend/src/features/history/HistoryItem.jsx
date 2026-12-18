/**
 * History Item Component
 */
import { getOperation } from '../transform/engine/registry.js';

export default function HistoryItem({ item, onView, onDelete, onRerun, isSelected }) {
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString('pl-PL');
  };

  return (
    <div className={`history-item ${isSelected ? 'selected' : ''}`}>
      <div className="item-header">
        <h3>{getOperation(item.operation)?.label ?? item.operation.replace(/_/g, ' ')}</h3>
        <span className="item-date">{formatDate(item.created_at)}</span>
      </div>

      <div className="item-preview">
        <div className="preview-section">
          <span className="preview-label">Tekst:</span>
          <p>{item.input_preview}</p>
        </div>
        <div className="preview-section">
          <span className="preview-label">Wynik:</span>
          <p>{item.output_preview}</p>
        </div>
      </div>

      <div className="item-actions">
        <button onClick={onView} className="btn-small">
          Pokaż
        </button>
        <button onClick={onRerun} className="btn-small">
          Uruchom ponownie
        </button>
        <button onClick={onDelete} className="btn-small btn-danger-small">
          Usuń
        </button>
      </div>
    </div>
  );
}
