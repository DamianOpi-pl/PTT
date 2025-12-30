/**
 * History Item Component
 */
export default function HistoryItem({ item, onView, onDelete, onRerun, isSelected }) {
  const formatDate = (dateString) => {
    const date = new Date(dateString);
    return date.toLocaleString();
  };

  return (
    <div className={`history-item ${isSelected ? 'selected' : ''}`}>
      <div className="item-header">
        <h3>{item.operation.replace(/_/g, ' ')}</h3>
        <span className="item-date">{formatDate(item.created_at)}</span>
      </div>

      <div className="item-preview">
        <div className="preview-section">
          <span className="preview-label">Input:</span>
          <p>{item.input_preview}</p>
        </div>
        <div className="preview-section">
          <span className="preview-label">Output:</span>
          <p>{item.output_preview}</p>
        </div>
      </div>

      <div className="item-actions">
        <button onClick={onView} className="btn-small">
          View
        </button>
        <button onClick={onRerun} className="btn-small">
          Rerun
        </button>
        <button onClick={onDelete} className="btn-small btn-danger-small">
          Delete
        </button>
      </div>
    </div>
  );
}
