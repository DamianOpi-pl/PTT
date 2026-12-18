/**
 * History Component - View and manage transformation history
 */
import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { historyAPI } from '../../services/api';
import HistoryItem from './HistoryItem';
import { getOperation } from '../transform/engine/registry.js';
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
      setError('Nie udało się wczytać historii');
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
      setError('Nie udało się wczytać szczegółów');
      console.error('View error:', err);
    }
  };

  const handleDelete = async (id) => {
    if (!confirm('Na pewno usunąć ten wpis?')) {
      return;
    }

    try {
      await historyAPI.delete(id);
      setHistory(history.filter((item) => item.id !== id));
      if (selectedItem?.id === id) {
        setSelectedItem(null);
      }
    } catch (err) {
      setError('Nie udało się usunąć wpisu');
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
      setError('Nie udało się uruchomić ponownie');
      console.error('Rerun error:', err);
    }
  };

  const closeDetail = () => {
    setSelectedItem(null);
  };

  if (loading) {
    return (
      <PageLayout>
        <div className="loading">Wczytywanie historii…</div>
      </PageLayout>
    );
  }

  return (
    <PageLayout>
    <div className="history-container">
      <div className="history-header">
        <h1>Historia</h1>
        <p>Przeglądaj zapisane wyniki i wracaj do nich</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      {history.length === 0 ? (
        <div className="empty-state">
          <p>Historia jest jeszcze pusta.</p>
          <p>
            Przetwórz jakiś tekst i zapisz wynik, a pojawi się tutaj.{' '}
            <a href="/">Przejdź do narzędzi</a>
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
                <h2>Szczegóły</h2>
                <button onClick={closeDetail} className="close-btn">
                  ×
                </button>
              </div>

              <div className="detail-content">
                <div className="detail-section">
                  <h3>Narzędzie</h3>
                  <p className="operation-name">{getOperation(selectedItem.operation)?.label ?? selectedItem.operation}</p>
                </div>

                {Object.keys(selectedItem.parameters).length > 0 && (
                  <div className="detail-section">
                    <h3>Opcje</h3>
                    <pre className="parameters-json">
                      {JSON.stringify(selectedItem.parameters, null, 2)}
                    </pre>
                  </div>
                )}

                <div className="detail-section">
                  <h3>Tekst wejściowy</h3>
                  <pre className="text-preview">{selectedItem.input_text}</pre>
                </div>

                <div className="detail-section">
                  <h3>Wynik</h3>
                  <pre className="text-preview">{selectedItem.output_text}</pre>
                </div>

                <div className="detail-actions">
                  <button
                    onClick={() => handleRerun(selectedItem.id)}
                    className="btn-action"
                  >
                    Uruchom ponownie
                  </button>
                  <button
                    onClick={() => handleDelete(selectedItem.id)}
                    className="btn-action btn-danger"
                  >
                    Usuń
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
