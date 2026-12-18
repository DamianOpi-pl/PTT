/**
 * History Component - View and manage transformation history
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { historyAPI } from '../../services/api';
import HistoryItem from './HistoryItem';
import PageLayout from '../../components/PageLayout';
import './history.css';

export default function History() {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedItem, setSelectedItem] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    loadHistory();
  }, []);

  const loadHistory = async () => {
    setLoading(true);
    setError('');

    try {
      const data = await historyAPI.getAll();
      setHistory(data);
    } catch (err) {
      setError('Failed to load history');
      console.error('History load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleView = async (id) => {
    try {
      const item = await historyAPI.getOne(id);
      setSelectedItem(item);
    } catch (err) {
      setError('Failed to load item details');
      console.error('View error:', err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Are you sure you want to delete this item?')) {
      return;
    }

    try {
      await historyAPI.delete(id);
      setHistory(history.filter((item) => item.id !== id));
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
    } catch (err) {
      setError('Failed to delete item');
      console.error('Delete error:', err);
    }
  };

  /** Open the tool again with the saved text and options filled in. */
  const handleRerun = async (id) => {
    try {
      const item = await historyAPI.getOne(id);
      navigate(`/?tool=${encodeURIComponent(item.operation)}`, {
        state: { text: item.input_text ?? '', parameters: item.parameters ?? {} },
      });
    } catch (err) {
      setError('Failed to rerun transformation');
      console.error('Rerun error:', err);
    }
  };

  const closeDetail = () => {
    setSelectedItem(null);
  };

  if (loading) {
    return (
      <PageLayout>
        <div className="loading">Loading history...</div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
    <div className="history-container">
      <div className="history-header">
        <h1>Transformation History</h1>
        <p>View and manage your past transformations</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      {history.length === 0 ? (
        <div className="empty-state">
          <p>No transformation history yet.</p>
          <p>
            Transform some text and save it to see it here!{' '}
            <a href="/">Go to Transformer</a>
          </p>
        </div>
      ) : (
        <div className="history-content">
          <div className="history-list">
            {history.map((item) => (
              <HistoryItem
                key={item.id}
                item={item}
                onView={() => handleView(item.id)}
                onDelete={() => handleDelete(item.id)}
                onRerun={() => handleRerun(item.id)}
                isSelected={selectedItem?.id === item.id}
              />
            ))}
          </div>

          {selectedItem && (
            <div className="history-detail">
              <div className="detail-header">
                <h2>Transformation Details</h2>
                <button onClick={closeDetail} className="close-btn">
                  ×
                </button>
              </div>

              <div className="detail-content">
                <div className="detail-section">
                  <h3>Operation</h3>
                  <p className="operation-name">{selectedItem.operation}</p>
                </div>

                {Object.keys(selectedItem.parameters).length > 0 && (
                  <div className="detail-section">
                    <h3>Parameters</h3>
                    <pre className="parameters-json">
                      {JSON.stringify(selectedItem.parameters, null, 2)}
                    </pre>
                  </div>
                )}

                <div className="detail-section">
                  <h3>Input Text</h3>
                  <pre className="text-preview">{selectedItem.input_text}</pre>
                </div>

                <div className="detail-section">
                  <h3>Output Text</h3>
                  <pre className="text-preview">{selectedItem.output_text}</pre>
                </div>

                <div className="detail-actions">
                  <button
                    onClick={() => handleRerun(selectedItem.id)}
                    className="btn-action"
                  >
                    Rerun Transformation
                  </button>
                  <button
                    onClick={() => handleDelete(selectedItem.id)}
                    className="btn-action btn-danger"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
    </PageLayout>
  );
}
