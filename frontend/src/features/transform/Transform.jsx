/**
 * Transform Component - Text First Workflow with Before/After Toggle
 */
import { useState, useEffect } from 'react';
import { transformAPI, historyAPI } from '../../services/api';
import { useAuth } from '../../services/authContext';
import PageLayout from '../../components/PageLayout';
import { OPERATION_CATEGORIES, UNCATEGORIZED } from './operationCategories';
import './transform.css';

export default function Transform() {
  const { isAuthenticated } = useAuth();
  const [operations, setOperations] = useState([]);
  const [selectedOperation, setSelectedOperation] = useState(null);
  const [parameters, setParameters] = useState({});
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [viewMode, setViewMode] = useState('before'); // 'before' or 'after'
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState(new Set());

  // Map operations to display names
  const getOperationDisplay = (opName) => {
    const displayMap = {
      'remove_empty_lines': 'REMOVE EMPTY',
      'remove_duplicate_lines': 'REMOVE DUPLICATES',
      'sort_lines': 'SORT LINES',
      'reverse_lines': 'REVERSE ORDER',
      'number_lines': 'ADD NUMBERS',
      'find_replace': 'FIND & REPLACE',
      'filter_lines': 'FILTER KEYWORDS',
      'filter_contains': 'ROW FILTER',
      'trim_whitespace': 'TRIM SPACES',
      'uppercase': 'UPPERCASE',
      'lowercase': 'LOWERCASE',
      'title_case': 'TITLE CASE',
    };

    return displayMap[opName] || opName.replace(/_/g, ' ').toUpperCase();
  };

  // Get instruction text for each operation
  const getOperationInstruction = (opName) => {
    const instructionMap = {
      'remove_empty_lines': 'Paste text with empty lines to remove them',
      'remove_duplicate_lines': 'Paste text with duplicate lines to remove repeating entries',
      'sort_lines': 'Paste text to sort lines alphabetically',
      'find_replace': 'Paste text and specify what to find and replace',
      'filter_lines': 'Paste text and enter keywords to filter by',
      'filter_contains': 'Paste text and specify what lines should contain or not contain',
      'trim_lines': 'Paste text to remove leading and trailing whitespace from each line',
      'normalize_newlines': 'Paste text to normalize line endings',
    };

    return instructionMap[opName] || 'Select an operation and paste your text below';
  };

  const buildCategoryGroups = (ops, search) => {
    const searchLower = search.trim().toLowerCase();
    const assigned = new Set();
    const groups = Object.entries(OPERATION_CATEGORIES).map(([category, opNames]) => {
      const catOps = ops
        .filter(op => opNames.includes(op.name))
        .filter(op => !searchLower || getOperationDisplay(op.name).toLowerCase().includes(searchLower));
      opNames.forEach(n => assigned.add(n));
      return { category, ops: catOps };
    });
    const uncategorized = ops
      .filter(op => !assigned.has(op.name))
      .filter(op => !searchLower || getOperationDisplay(op.name).toLowerCase().includes(searchLower));
    if (uncategorized.length > 0) {
      groups.push({ category: UNCATEGORIZED, ops: uncategorized });
    }
    return searchLower
      ? groups.filter(g => g.ops.length > 0)
      : groups;
  };

  const toggleCategory = (category) => {
    setCollapsedCategories(prev => {
      const next = new Set(prev);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  };

  useEffect(() => {
    const loadOperations = async () => {
      try {
        const ops = await transformAPI.getOperations();
        setOperations(ops);
        if (ops.length > 0) {
          setSelectedOperation(ops[0]);
        }
      } catch (err) {
        console.error('Failed to load operations:', err);
      }
    };

    loadOperations();
  }, []);

  useEffect(() => {
    if (!selectedOperation) return;
    const entry = Object.entries(OPERATION_CATEGORIES).find(([, names]) =>
      names.includes(selectedOperation.name)
    );
    if (entry) {
      setCollapsedCategories(prev => {
        const next = new Set(prev);
        next.delete(entry[0]);
        return next;
      });
    }
  }, [selectedOperation]);

  const handleTransform = async () => {
    if (!inputText.trim()) {
      setError('Please enter some text to transform');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await transformAPI.transform(
        inputText,
        selectedOperation.name,
        parameters
      );

      setOutputText(result.output_text);
      setStatistics(result.statistics);
      setViewMode('after'); // Switch to after view automatically
    } catch (err) {
      setError(err.response?.data?.error || 'Transformation failed');
      console.error('Transform error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToHistory = async () => {
    if (!outputText) {
      setError('Nothing to save. Please run a transformation first.');
      return;
    }

    try {
      await historyAPI.create({
        operation: selectedOperation.name,
        parameters,
        input_text: inputText,
        output_text: outputText,
        statistics,
      });
      alert('Saved to history!');
    } catch (err) {
      setError('Failed to save to history');
      console.error('Save error:', err);
    }
  };

  const handleCopyToClipboard = async () => {
    if (!outputText) return;

    try {
      await navigator.clipboard.writeText(outputText);
      alert('Copied to clipboard!');
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleDownload = () => {
    if (!outputText) return;

    const blob = new Blob([outputText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `transformed-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const hasText = inputText.trim().length > 0;

  // Calculate text statistics based on current view mode
  const currentText = viewMode === 'before' ? inputText : outputText;
  const currentStats = {
    lines: currentText ? currentText.split('\n').length : 0,
    words: currentText.trim() ? currentText.trim().split(/\s+/).filter(Boolean).length : 0,
    chars: currentText.length,
  };

  return (
    <PageLayout showAd={true}>
    <div className="transform-container">
      <div className="transform-header">
        <h1>Text Transformer</h1>
        <p>Start by entering your text below</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="transform-content">
        {/* Full-height Operations Sidebar */}
        <div className="operations-sidebar">
          <div className="sidebar-search">
            <input
              type="text"
              className="sidebar-search-input"
              placeholder="Filter operations..."
              value={sidebarSearch}
              onChange={(e) => setSidebarSearch(e.target.value)}
            />
          </div>

          {buildCategoryGroups(operations, sidebarSearch).map(({ category, ops: catOps }) => {
            const isCollapsed = !sidebarSearch && collapsedCategories.has(category);
            return (
              <div key={category} className="operation-category">
                <button
                  className="category-toggle"
                  onClick={() => toggleCategory(category)}
                  aria-expanded={!isCollapsed}
                >
                  <span className="category-name">{category}</span>
                  {!sidebarSearch && (
                    <span className="category-count">({catOps.length})</span>
                  )}
                  <span className={`category-chevron${isCollapsed ? ' collapsed' : ''}`}>
                    ▾
                  </span>
                </button>

                {!isCollapsed && catOps.map((op) => (
                  <div
                    key={op.name}
                    className={`operation-option${selectedOperation?.name === op.name ? ' active' : ''}`}
                    onClick={() => {
                      setSelectedOperation(op);
                      setParameters({});
                    }}
                  >
                    <label>{getOperationDisplay(op.name)}</label>
                  </div>
                ))}
              </div>
            );
          })}
        </div>

        {/* Main Content Area */}
        <div className="main-content">
          {/* Unified Text Section with Before/After Toggle */}
          <div className="text-section">
            <div className="text-header">
              <div className="view-toggle">
                <button
                  className={`toggle-btn ${viewMode === 'before' ? 'active' : ''}`}
                  onClick={() => setViewMode('before')}
                >
                  Before
                </button>
                <button
                  className={`toggle-btn ${viewMode === 'after' ? 'active' : ''}`}
                  onClick={() => setViewMode('after')}
                  disabled={!outputText}
                >
                  After
                </button>
              </div>
              <div className="text-count">
                {currentStats.lines} lines · {currentStats.words} words · {currentStats.chars} characters
              </div>
            </div>

            {/* Operation Instruction */}
            {viewMode === 'before' && selectedOperation && (
              <div className="operation-instruction">
                {getOperationInstruction(selectedOperation.name)}
              </div>
            )}

            <textarea
              className="unified-text-area"
              value={currentText}
              onChange={(e) => viewMode === 'before' && setInputText(e.target.value)}
              readOnly={viewMode === 'after'}
              placeholder={viewMode === 'before' ? "Paste or type your text here..." : "Click 'Transform' to see the result..."}
            />
          </div>

          {/* Parameters and Controls */}
          <div className={`controls-wrapper ${hasText ? 'has-text' : ''}`}>
            {/* Parameters Panel - Shows if operation has parameters */}
            {selectedOperation && selectedOperation.parameters && selectedOperation.parameters.length > 0 && (
              <div
                className="parameters-panel"
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !loading && selectedOperation && hasText) {
                    handleTransform();
                  }
                }}
              >
                <div className="parameters-grid">
                  {selectedOperation.parameters.map((param) => (
                    <div key={param.name} className="param-group">
                      <h4>{param.name.replace(/_/g, ' ')}</h4>

                      {param.type === 'boolean' && (
                        <label className="checkbox-label">
                          <input
                            type="checkbox"
                            checked={parameters[param.name] ?? param.default ?? false}
                            onChange={(e) => setParameters({
                              ...parameters,
                              [param.name]: e.target.checked
                            })}
                          />
                          <span>{param.description || param.name}</span>
                        </label>
                      )}

                      {param.type === 'string' && (
                        <div className="param-field">
                          <label>{param.description}</label>
                          <input
                            type="text"
                            value={parameters[param.name] ?? param.default ?? ''}
                            onChange={(e) => setParameters({
                              ...parameters,
                              [param.name]: e.target.value
                            })}
                            placeholder={param.default}
                          />
                        </div>
                      )}

                      {param.type === 'choice' && (
                        <div className="param-field">
                          <label>{param.description}</label>
                          <select
                            value={parameters[param.name] ?? param.default ?? ''}
                            onChange={(e) => setParameters({
                              ...parameters,
                              [param.name]: e.target.value
                            })}
                          >
                            {param.choices?.map(choice => (
                              <option key={choice} value={choice}>
                                {choice}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Transform Action - Solo */}
            <div className="transform-action">
              <button
                onClick={handleTransform}
                className="btn-transform"
                disabled={loading || !selectedOperation || !hasText}
              >
                <span>{loading ? 'Transforming...' : 'Transform'}</span>
              </button>
            </div>

            {/* Secondary Actions - Only in After View */}
            {viewMode === 'after' && outputText && (
              <div className="action-bar">
                <div className="action-buttons">
                  <button
                    onClick={handleCopyToClipboard}
                    className="btn-secondary"
                  >
                    Copy
                  </button>

                  <button
                    onClick={handleDownload}
                    className="btn-secondary"
                  >
                    Download
                  </button>

                  {/* Save to History - Only show for authenticated users */}
                  {isAuthenticated && (
                    <button
                      onClick={handleSaveToHistory}
                      className="btn-secondary"
                    >
                      Save to History
                    </button>
                  )}
                </div>

                {statistics && (
                  <div className="stats-quick">
                    <div className="stat-quick">
                      <div className="stat-quick-label">Lines</div>
                      <div className={`stat-quick-value ${statistics.input.lines !== statistics.output.lines ? 'changed' : ''}`}>
                        {statistics.input.lines} → {statistics.output.lines}
                      </div>
                    </div>
                    <div className="stat-quick">
                      <div className="stat-quick-label">Words</div>
                      <div className={`stat-quick-value ${statistics.input.words !== statistics.output.words ? 'changed' : ''}`}>
                        {statistics.input.words} → {statistics.output.words}
                      </div>
                    </div>
                    <div className="stat-quick">
                      <div className="stat-quick-label">Chars</div>
                      <div className={`stat-quick-value ${statistics.input.characters !== statistics.output.characters ? 'changed' : ''}`}>
                        {statistics.input.characters} → {statistics.output.characters}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Empty State Prompt */}
        {!hasText && (
          <div className="empty-state-prompt">
            <div className="arrow">↑</div>
            <p>Enter your text to begin</p>
          </div>
        )}
      </div>
    </div>
    </PageLayout>
  );
}
