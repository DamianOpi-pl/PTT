/**
 * Transform Component - Text First Workflow with Before/After Toggle
 */
import { useState, useEffect, useRef } from 'react';
import { transformAPI, historyAPI } from '../../services/api';
import { useAuth } from '../../services/authContext';
import PageLayout from '../../components/PageLayout';
import { OPERATION_CATEGORIES, UNCATEGORIZED } from './operationCategories';
import './transform.css';

// Client-side implementations of simple stateless operations (no API call needed)
const CLIENT_SIDE_OPS = {
  uppercase: (text) => text.toUpperCase(),
  lowercase: (text) => text.toLowerCase(),
  title_case: (text) => text.replace(/\b\w/g, c => c.toUpperCase()),
  sentence_case: (text) => text.toLowerCase().replace(
    /(^|[.!?]\s+)([a-z])/g,
    (_, pre, ch) => pre + ch.toUpperCase()
  ),
  remove_empty_lines: (text) => text.split('\n').filter(l => l.trim()).join('\n'),
  trim_lines: (text) => text.split('\n').map(l => l.trim()).join('\n'),
  remove_duplicates: (text) => [...new Set(text.split('\n'))].join('\n'),
  reverse_lines: (text) => text.split('\n').reverse().join('\n'),
};

export default function Transform() {
  const { isAuthenticated } = useAuth();
  const [operations, setOperations] = useState([]);
  const [selectedOperation, setSelectedOperation] = useState(null);
  const [parameters, setParameters] = useState({});
  const [steps, setSteps] = useState([{ text: '' }]);
  const [activeStep, setActiveStep] = useState(0);
  const [statistics, setStatistics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState(new Set());

  const [previewText, setPreviewText] = useState(null);

  const [isDragOver, setIsDragOver] = useState(false);
  const [clearConfirm, setClearConfirm] = useState(false);

  const [toast, setToast] = useState(null);
  const toastTimerRef = useRef(null);

  // Derive currentText early — used in useEffect dependency arrays below
  const currentText = steps[activeStep]?.text ?? '';
  const hasText = currentText.trim().length > 0;

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    };
  }, []);

  const showToast = (message) => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast(message);
    toastTimerRef.current = setTimeout(() => setToast(null), 2000);
  };

  // Map operations to display names
  const getOperationDisplay = (opName) => {
    const displayMap = {
      'remove_empty_lines': 'REMOVE EMPTY',
      'remove_duplicates': 'REMOVE DUPLICATES',
      'sort_lines': 'SORT LINES',
      'reverse_lines': 'REVERSE ORDER',
      'shuffle_lines': 'SHUFFLE LINES',
      'join_lines': 'JOIN LINES',
      'split_into_lines': 'SPLIT TO LINES',
      'number_lines': 'ADD NUMBERS',
      'find_replace': 'FIND & REPLACE',
      'filter_lines': 'FILTER KEYWORDS',
      'filter_contains': 'ROW FILTER',
      'trim_lines': 'TRIM SPACES',
      'add_prefix_suffix': 'PREFIX / SUFFIX',
      'uppercase': 'UPPERCASE',
      'lowercase': 'LOWERCASE',
      'title_case': 'TITLE CASE',
      'sentence_case': 'SENTENCE CASE',
      'base64_encode': 'BASE64 ENCODE',
      'base64_decode': 'BASE64 DECODE',
      'url_encode': 'URL ENCODE',
      'url_decode': 'URL DECODE',
    };

    return displayMap[opName] || opName.replace(/_/g, ' ').toUpperCase();
  };

  // Get instruction text for each operation
  const getOperationInstruction = (opName) => {
    const instructionMap = {
      'remove_empty_lines': 'Paste text with empty lines to remove them',
      'remove_duplicates': 'Paste text with duplicate lines to remove repeating entries',
      'sort_lines': 'Paste text to sort lines alphabetically',
      'find_replace': 'Paste text and specify what to find and replace',
      'filter_lines': 'Paste text and enter keywords to filter by',
      'filter_contains': 'Paste text and specify what lines should contain or not contain',
      'trim_lines': 'Paste text to remove leading and trailing whitespace from each line',
      'add_prefix_suffix': 'Paste text and specify a prefix or suffix to add to each line',
      'normalize_newlines': 'Paste text to normalize line endings',
      'reverse_lines': 'Paste text to reverse the order of lines',
      'shuffle_lines': 'Paste text to shuffle lines into random order',
      'join_lines': 'Paste multi-line text to join all lines into one (with delimiter)',
      'split_into_lines': 'Paste text with a delimiter to split it into separate lines',
      'uppercase': 'Paste text to convert all letters to uppercase',
      'lowercase': 'Paste text to convert all letters to lowercase',
      'title_case': 'Paste text to capitalize the first letter of each word',
      'sentence_case': 'Paste text to capitalize the first letter of each sentence',
      'base64_encode': 'Paste text to convert it to Base64 encoding',
      'base64_decode': 'Paste Base64 encoded text to decode it back to plain text',
      'url_encode': 'Paste text to percent-encode it for safe use in URLs',
      'url_decode': 'Paste URL-encoded text to decode it back to readable form',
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

  useEffect(() => {
    if (!selectedOperation || !currentText) {
      setPreviewText(null);
      return;
    }

    const clientFn = CLIENT_SIDE_OPS[selectedOperation.name];
    if (!clientFn) {
      setPreviewText(null);
      return;
    }

    const timer = setTimeout(() => {
      try {
        setPreviewText(clientFn(currentText));
      } catch {
        setPreviewText(null);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [currentText, selectedOperation]);

  const handleTransform = async () => {
    if (!currentText.trim()) {
      setError('Please enter some text to transform');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const result = await transformAPI.transform(
        currentText,
        selectedOperation.name,
        parameters
      );

      const newStep = { text: result.output_text };
      setSteps(prev => [...prev.slice(0, activeStep + 1), newStep]);
      setActiveStep(activeStep + 1);
      setStatistics(result.statistics);
    } catch (err) {
      setError(err.response?.data?.error || 'Transformation failed');
      console.error('Transform error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleTextChange = (value) => {
    setSteps(prev => [
      ...prev.slice(0, activeStep),
      { text: value },
    ]);
  };

  const handleSaveToHistory = async () => {
    if (steps.length < 2) {
      setError('Nothing to save. Please run a transformation first.');
      return;
    }

    try {
      await historyAPI.create({
        operation: selectedOperation.name,
        parameters,
        input_text: steps[0].text,
        output_text: currentText,
        statistics,
      });
      showToast('Saved to history');
    } catch (err) {
      setError('Failed to save to history');
      console.error('Save error:', err);
    }
  };

  const handleCopyToClipboard = async () => {
    if (!currentText) return;

    try {
      await navigator.clipboard.writeText(currentText);
      showToast('Copied to clipboard');
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleDownload = () => {
    if (!currentText) return;

    const label = activeStep === 0 ? 'start' : String(activeStep);
    const blob = new Blob([currentText], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `step-${label}-${Date.now()}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragOver(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragOver(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);

    const file = e.dataTransfer.files[0];
    if (!file) return;

    if (!file.name.endsWith('.txt') && file.type !== 'text/plain') {
      showToast('Only .txt files are supported');
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => handleTextChange(ev.target.result);
    reader.readAsText(file);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => handleTextChange(ev.target.result);
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleClear = () => {
    const hasContent = steps.length > 1 || currentText.trim().length > 0;
    if (!hasContent) return;

    if (steps.length > 1) {
      if (!clearConfirm) {
        setClearConfirm(true);
        setTimeout(() => setClearConfirm(false), 3000);
        return;
      }
      setClearConfirm(false);
    }

    setSteps([{ text: '' }]);
    setActiveStep(0);
    setStatistics(null);
    setPreviewText(null);
  };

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
          {/* Pipeline Steps Text Section */}
          <div className="text-section">
            <div className="text-header">
              <div className="step-tabs">
                {steps.map((_, i) => (
                  <button
                    key={i}
                    className={`step-tab${activeStep === i ? ' active' : ''}`}
                    onClick={() => setActiveStep(i)}
                  >
                    {i === 0 ? '#start' : `#${i}`}
                  </button>
                ))}
              </div>

              <div className="text-header-actions">
                <button
                  className={`btn-text-action${clearConfirm ? ' confirm-active' : ''}`}
                  onClick={handleClear}
                  disabled={steps.length === 1 && !currentText}
                  title={clearConfirm ? 'Click again to confirm clear' : 'Clear all text and steps'}
                >
                  {clearConfirm ? 'Sure?' : 'Clear'}
                </button>
                <button
                  className="btn-text-action"
                  onClick={handleCopyToClipboard}
                  disabled={!currentText}
                  title="Copy to clipboard"
                >
                  Copy
                </button>
                <button
                  className="btn-text-action"
                  onClick={handleDownload}
                  disabled={!currentText}
                  title="Download as .txt"
                >
                  ↓ .txt
                </button>
                <label className="btn-text-action" title="Upload .txt file">
                  ↑ Upload
                  <input
                    type="file"
                    accept=".txt,text/plain"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                  />
                </label>
              </div>
            </div>

            {/* Operation Instruction */}
            {activeStep === 0 && selectedOperation && (
              <div className="operation-instruction">
                {getOperationInstruction(selectedOperation.name)}
              </div>
            )}

            <div
              className={`drop-zone${isDragOver ? ' drag-over' : ''}`}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
            >
              {isDragOver && (
                <div className="drop-overlay">
                  <span>Drop .txt file here</span>
                </div>
              )}
              {previewText !== null && previewText !== currentText && (
                <div className="preview-badge">PREVIEW</div>
              )}
              <textarea
                className={`unified-text-area${previewText !== null && previewText !== currentText ? ' preview-active' : ''}`}
                value={previewText !== null ? previewText : currentText}
                onChange={(e) => {
                  setPreviewText(null);
                  handleTextChange(e.target.value);
                }}
                onKeyDown={(e) => {
                  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !loading && selectedOperation && hasText) {
                    e.preventDefault();
                    handleTransform();
                  }
                }}
                placeholder={activeStep === 0 ? 'Paste or type your text here...' : ''}
              />
            </div>

            <div className="text-stats-footer">
              {currentStats.lines} lines · {currentStats.words} words · {currentStats.chars} characters
            </div>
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
                          {param.hint && <span className="param-hint">{param.hint}</span>}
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

            {/* Transform Action */}
            <div className="transform-action">
              <button
                onClick={handleTransform}
                className="btn-transform"
                disabled={loading || !selectedOperation || !hasText}
              >
                <span>{loading ? 'Transforming...' : 'Transform'}</span>
              </button>

              {isAuthenticated && steps.length >= 2 && (
                <button
                  onClick={handleSaveToHistory}
                  className="btn-secondary btn-save-history"
                >
                  Save to History
                </button>
              )}
            </div>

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
      <div className="toast" role="status" aria-live="polite">
        {toast ?? ''}
      </div>
    </PageLayout>
  );
}
