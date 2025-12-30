/**
 * Transform Component - Text First Workflow with Before/After Toggle
 */
import { useState, useEffect } from 'react';
import { transformAPI, historyAPI } from '../../services/api';
import { useAuth } from '../../services/authContext';
import './transform.css';

export default function Transform() {
  const { isAuthenticated } = useAuth();
  const [operations, setOperations] = useState([]);
  const [selectedOperation, setSelectedOperation] = useState(null);
  const [parameters, setParameters] = useState({});
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [additionalOps, setAdditionalOps] = useState({
    remove_empty_lines: false,
    remove_duplicates: false,
    trim_left: false,
    trim_right: false,
  });
  const [showUseCaseModal, setShowUseCaseModal] = useState(false);
  const [selectedUseCaseOp, setSelectedUseCaseOp] = useState(null);
  const [copySuccess, setCopySuccess] = useState(false);

  // Pipeline stages
  const [pipeline, setPipeline] = useState([
    {
      id: 0,
      name: 'Original',
      operation: null,
      parameters: {},
      text: '',
      statistics: null,
    }
  ]);
  const [activeStageIndex, setActiveStageIndex] = useState(0);

  // Map operations to display names
  const getOperationDisplay = (opName) => {
    const displayMap = {
      'remove_empty_lines': 'REMOVE EMPTY',
      'remove_duplicates': 'REMOVE DUPLICATES',
      'sort_lines': 'SORT LINES',
      'reverse_lines': 'REVERSE ORDER',
      'number_lines': 'ADD NUMBERS',
      'find_replace': 'FIND & REPLACE',
      'filter_lines': 'FILTER KEYWORDS',
      'filter_contains': 'FILTER CONTAINS',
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
      'remove_duplicates': 'Paste text with duplicate lines to remove repeating entries',
      'sort_lines': 'Paste text to sort lines alphabetically',
      'find_replace': 'Paste text and specify what to find and replace',
      'filter_lines': 'Paste text and enter keywords to filter by',
      'filter_contains': 'Paste text and specify what lines should contain or not contain',
      'trim_lines': 'Paste text to remove leading and trailing whitespace from each line',
      'normalize_newlines': 'Paste text to normalize line endings',
    };

    return instructionMap[opName] || 'Select an operation and paste your text below';
  };

  // Get use cases for each operation
  const getOperationUseCases = (opName) => {
    const useCasesMap = {
      'normalize_newlines': {
        title: 'Normalize Newlines',
        description: 'Standardizes line endings in your text',
        cases: [
          'Cross-platform files: Text copied from Windows showing weird ^M characters on Mac/Linux',
          'Git/Version Control: Preventing "LF will be replaced by CRLF" warnings and merge conflicts',
          'Data Processing: CSV/text files from different sources (Excel exports vs database dumps)',
          'File Compatibility: Preparing text for upload to Linux server (LF) or Windows apps (CRLF)',
          'Programming: Fixing bash scripts failing on Windows or batch files failing on Unix'
        ],
        example: 'Export data from Excel (CRLF), combine with Unix server log (LF), normalize for Python script processing'
      },
      'sort_lines': {
        title: 'Sort Lines',
        description: 'Sorts lines alphabetically',
        cases: [
          'Organizing lists: Sort names, items, or categories alphabetically',
          'Code cleanup: Organize imports, dependencies, or configuration entries',
          'Data analysis: Sort data rows for easier comparison',
          'Deduplication prep: Sorting makes duplicate detection easier'
        ],
        example: 'Sort a list of email addresses or product names alphabetically'
      },
      'remove_duplicates': {
        title: 'Remove Duplicate Lines',
        description: 'Removes repeating lines from text',
        cases: [
          'Clean datasets: Remove duplicate entries from lists or logs',
          'Email lists: Deduplicate contact lists from multiple sources',
          'Log analysis: Remove repeated log entries for cleaner analysis',
          'Code cleanup: Remove duplicate import statements or configuration lines'
        ],
        example: 'Merge customer lists from different departments and remove duplicates'
      },
      'find_replace': {
        title: 'Find & Replace',
        description: 'Replace text patterns throughout the document',
        cases: [
          'Bulk editing: Change variable names, URLs, or product codes',
          'Data formatting: Replace separators (comma to tab, semicolon to pipe)',
          'Text cleanup: Remove unwanted characters or fix common typos',
          'Code refactoring: Rename functions or update API endpoints'
        ],
        example: 'Replace all instances of "http://" with "https://" in a list of URLs'
      },
      'filter_lines': {
        title: 'Filter by Keywords',
        description: 'Keep only lines containing specific keywords',
        cases: [
          'Log filtering: Extract error messages or specific events from logs',
          'Data extraction: Pull records matching certain criteria',
          'Code search: Find lines with specific function calls or variables',
          'Text analysis: Extract sentences containing key terms'
        ],
        example: 'Filter server logs to show only lines containing "ERROR" or "FATAL"'
      },
      'filter_contains': {
        title: 'Filter Contains',
        description: 'Keep lines that contain (or don\'t contain) specific text',
        cases: [
          'Negative filtering: Remove lines containing unwanted patterns',
          'Data cleanup: Exclude test data, internal IDs, or placeholder text',
          'Log analysis: Remove noise by excluding common informational messages',
          'List refinement: Keep only entries that don\'t match exclusion criteria'
        ],
        example: 'Remove all lines containing "localhost" or "127.0.0.1" from configuration'
      },
      'number_lines': {
        title: 'Add Line Numbers',
        description: 'Adds sequential numbers to each line',
        cases: [
          'Documentation: Number steps in procedures or instructions',
          'Code review: Add line numbers for referencing in discussions',
          'Indexing: Create numbered lists from plain text',
          'Data tracking: Add IDs to rows for reference'
        ],
        example: 'Convert a plain checklist into a numbered task list'
      },
      'reverse_lines': {
        title: 'Reverse Line Order',
        description: 'Reverses the order of lines',
        cases: [
          'Chronological sorting: Reverse logs to show newest entries first',
          'Stack operations: Flip LIFO/FIFO order',
          'Data reordering: Change ascending to descending sort',
          'Text manipulation: Reverse ordered lists or sequences'
        ],
        example: 'Reverse a log file to see the most recent entries at the top'
      },
      'uppercase': {
        title: 'Uppercase',
        description: 'Converts all text to uppercase',
        cases: [
          'Headers: Create section titles or headings',
          'Data normalization: Standardize text for comparison',
          'Constants: Format configuration keys or environment variables',
          'Emphasis: Highlight important text'
        ],
        example: 'Convert SQL keywords or environment variable names to uppercase'
      },
      'lowercase': {
        title: 'Lowercase',
        description: 'Converts all text to lowercase',
        cases: [
          'Data normalization: Standardize email addresses or usernames',
          'URL formatting: Convert domain names to standard lowercase',
          'Text comparison: Case-insensitive matching preparation',
          'Code style: Convert variable names to camelCase/snake_case prep'
        ],
        example: 'Normalize email addresses for deduplication'
      },
      'title_case': {
        title: 'Title Case',
        description: 'Capitalizes the first letter of each word',
        cases: [
          'Formatting names: Proper capitalization for person or place names',
          'Titles: Format article, book, or product titles',
          'Headers: Create professional-looking section headers',
          'Data cleanup: Fix all-caps or all-lowercase text'
        ],
        example: 'Convert "john smith" or "JOHN SMITH" to "John Smith"'
      }
    };

    return useCasesMap[opName] || null;
  };


  // Get current active stage
  const activeStage = pipeline[activeStageIndex];
  const isOriginalStage = activeStageIndex === 0;
  const isLastStage = activeStageIndex === pipeline.length - 1;

  useEffect(() => {
    const loadOperations = async () => {
      try {
        const ops = await transformAPI.getOperations();
        // Filter out operations that are now available as additional operations
        const filteredOps = ops.filter(op =>
          op.name !== 'remove_empty_lines' &&
          op.name !== 'trim_lines'
        );
        setOperations(filteredOps);
        if (filteredOps.length > 0) {
          setSelectedOperation(filteredOps[0]);
        }
      } catch (err) {
        console.error('Failed to load operations:', err);
      }
    };

    loadOperations();
  }, []);

  // Load stage when switching
  useEffect(() => {
    if (activeStage.operation) {
      const op = operations.find(o => o.name === activeStage.operation);
      if (op) {
        setSelectedOperation(op);
        setParameters(activeStage.parameters || {});
      }
    }
  }, [activeStageIndex, operations]);

  const handleTransform = async () => {
    // Get input text based on stage type
    let inputText;
    if (isOriginalStage) {
      // Original stage: use its own text
      inputText = activeStage.text;
    } else if (isLastStage) {
      // Last stage creating new stage: use current stage's text
      inputText = activeStage.text;
    } else {
      // Middle stage re-transforming: use previous stage's text
      inputText = pipeline[activeStageIndex - 1]?.text || '';
    }

    if (!inputText.trim()) {
      setError('Please enter some text to transform');
      return;
    }

    if (!selectedOperation) {
      setError('Please select an operation');
      return;
    }

    setLoading(true);
    setError('');

    try {
      // Run the main operation
      let result = await transformAPI.transform(
        inputText,
        selectedOperation.name,
        parameters
      );

      let currentText = result.output_text;

      // Apply additional operations in sequence
      const additionalOpsToRun = [];

      if (additionalOps.remove_empty_lines) {
        additionalOpsToRun.push({ name: 'remove_empty_lines', params: {} });
      }
      if (additionalOps.remove_duplicates) {
        additionalOpsToRun.push({ name: 'remove_duplicates', params: {} });
      }

      if (additionalOps.trim_left && additionalOps.trim_right) {
        additionalOpsToRun.push({ name: 'trim_lines', params: { trim_type: 'both' } });
      } else if (additionalOps.trim_left) {
        additionalOpsToRun.push({ name: 'trim_lines', params: { trim_type: 'left' } });
      } else if (additionalOps.trim_right) {
        additionalOpsToRun.push({ name: 'trim_lines', params: { trim_type: 'right' } });
      }

      for (const op of additionalOpsToRun) {
        result = await transformAPI.transform(
          currentText,
          op.name,
          op.params
        );
        currentText = result.output_text;
      }

      // Create new stage or update existing
      if (isLastStage && !isOriginalStage) {
        // Add new stage
        const newStage = {
          id: pipeline.length,
          name: getOperationDisplay(selectedOperation.name),
          operation: selectedOperation.name,
          parameters: { ...parameters },
          text: currentText,
          statistics: result.statistics,
        };

        setPipeline([...pipeline, newStage]);
        setActiveStageIndex(pipeline.length); // Move to new stage
      } else if (isOriginalStage) {
        // First transformation from Original - create first operation stage
        const newStage = {
          id: 1,
          name: getOperationDisplay(selectedOperation.name),
          operation: selectedOperation.name,
          parameters: { ...parameters },
          text: currentText,
          statistics: result.statistics,
        };

        setPipeline([...pipeline, newStage]);
        setActiveStageIndex(1);
      } else {
        // Update existing stage and recalculate subsequent stages
        const updatedPipeline = [...pipeline];
        updatedPipeline[activeStageIndex] = {
          ...activeStage,
          name: getOperationDisplay(selectedOperation.name),
          operation: selectedOperation.name,
          parameters: { ...parameters },
          text: currentText,
          statistics: result.statistics,
        };

        // Recalculate all stages after this one
        for (let i = activeStageIndex + 1; i < updatedPipeline.length; i++) {
          const stage = updatedPipeline[i];
          const prevText = updatedPipeline[i - 1].text;

          // Re-run the operation for this stage
          const stageResult = await transformAPI.transform(
            prevText,
            stage.operation,
            stage.parameters
          );

          updatedPipeline[i] = {
            ...stage,
            text: stageResult.output_text,
            statistics: stageResult.statistics,
          };
        }

        setPipeline(updatedPipeline);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Transformation failed');
      console.error('Transform error:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveToHistory = async () => {
    if (!activeStage.text || isOriginalStage) {
      setError('Nothing to save. Please run a transformation first.');
      return;
    }

    try {
      await historyAPI.create({
        operation: activeStage.operation,
        parameters: activeStage.parameters,
        input_text: pipeline[0].text,
        output_text: activeStage.text,
        statistics: activeStage.statistics,
      });
      alert('Saved to history!');
    } catch (err) {
      setError('Failed to save to history');
      console.error('Save error:', err);
    }
  };

  const handleCopyToClipboard = async () => {
    if (!activeStage.text) return;

    try {
      await navigator.clipboard.writeText(activeStage.text);
      setCopySuccess(true);
      setTimeout(() => setCopySuccess(false), 2000);
    } catch (err) {
      console.error('Copy failed:', err);
    }
  };

  const handleDownload = () => {
    if (!activeStage.text) return;

    // Format: ptt-YYYY-MM-DD-HH-MM-SS-linecount.txt
    const now = new Date();
    const datetime = now.toISOString()
      .replace('T', '-')
      .replace(/:/g, '-')
      .split('.')[0];
    const lineCount = activeStage.text.split('\n').length;
    const filename = `ptt-${datetime}-${lineCount}.txt`;

    const blob = new Blob([activeStage.text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleDeleteStage = (stageIndex) => {
    if (stageIndex === 0) return; // Can't delete original

    const updatedPipeline = pipeline.filter((_, index) => index !== stageIndex);
    setPipeline(updatedPipeline);

    // Adjust active stage index
    if (activeStageIndex >= stageIndex) {
      setActiveStageIndex(Math.max(0, activeStageIndex - 1));
    }
  };

  const hasText = activeStage.text.trim().length > 0;

  // Calculate text statistics based on current stage
  const currentText = activeStage.text;
  const currentStats = {
    lines: currentText ? currentText.split('\n').length : 0,
    words: currentText.trim() ? currentText.trim().split(/\s+/).filter(Boolean).length : 0,
    chars: currentText.length,
  };

  return (
    <div className="transform-container">
      <div className="transform-header">
        <h1>Text Transformer</h1>
        <p>Start by entering your text below</p>
      </div>

      {error && <div className="error-message">{error}</div>}

      <div className="transform-content">
        {/* Main Content Area */}
        <div className="main-content">
          {/* Unified Text Section with Before/After Toggle */}
          <div className="text-section">
            <div className="text-header">
              <div className="text-header-left">
                <div className="pipeline-stages">
                  {pipeline.map((stage, index) => (
                    <div key={stage.id} className="stage-tab-wrapper">
                      <button
                        className={`stage-tab ${activeStageIndex === index ? 'active' : ''}`}
                        onClick={() => setActiveStageIndex(index)}
                      >
                        {stage.name}
                      </button>
                      {index > 0 && (
                        <button
                          className="stage-delete"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Delete stage "${stage.name}"?`)) {
                              handleDeleteStage(index);
                            }
                          }}
                          title="Delete stage"
                        >
                          <i className="fa-solid fa-xmark"></i>
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-count">
                {currentStats.lines} lines · {currentStats.words} words · {currentStats.chars} characters
              </div>
            </div>

            {/* Operation Instruction */}
            {isOriginalStage && selectedOperation && (
              <div className="operation-instruction">
                {getOperationInstruction(selectedOperation.name)}
              </div>
            )}

            <div className="text-editor-wrapper with-line-numbers">
              <div className="line-numbers">
                {currentText.split('\n').map((_, index) => (
                  <div key={index} className="line-number">
                    {index + 1}
                  </div>
                ))}
                {!isOriginalStage && activeStage.text && (
                  <div className="line-numbers-actions">
                    <button
                      onClick={handleCopyToClipboard}
                      className={`btn-line-action ${copySuccess ? 'success' : ''}`}
                      title="Copy to clipboard"
                    >
                      <i className={`fa-solid ${copySuccess ? 'fa-check' : 'fa-copy'}`}></i>
                    </button>
                    <button
                      onClick={handleDownload}
                      className="btn-line-action"
                      title="Download as file"
                    >
                      <i className="fa-solid fa-download"></i>
                    </button>
                  </div>
                )}
              </div>
              <textarea
                className="unified-text-area"
                value={currentText}
                onChange={(e) => {
                  if (isOriginalStage) {
                    const updatedPipeline = [...pipeline];
                    updatedPipeline[0] = { ...updatedPipeline[0], text: e.target.value };
                    setPipeline(updatedPipeline);
                  }
                }}
                readOnly={!isOriginalStage}
                placeholder={isOriginalStage ? "Paste or type your text here..." : "Result of transformation..."}
                onScroll={(e) => {
                  const lineNumbers = e.target.previousElementSibling;
                  if (lineNumbers) {
                    lineNumbers.scrollTop = e.target.scrollTop;
                  }
                }}
              />
            </div>
          </div>

          {/* Operation Selector */}
          <div className="operation-selector-section">
            <h3 className="section-title">Select Operation</h3>
            <div className="operation-buttons-grid">
              {operations
                .sort((a, b) => getOperationDisplay(a.name).localeCompare(getOperationDisplay(b.name)))
                .map((op) => (
                  <div key={op.name} className="operation-btn-wrapper">
                    <button
                      className={`operation-btn ${selectedOperation?.name === op.name ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedOperation(op);
                        setParameters({});
                        setError('');
                      }}
                    >
                      {getOperationDisplay(op.name)}
                    </button>
                    {getOperationUseCases(op.name) && (
                      <button
                        className="operation-info-icon"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedUseCaseOp(op.name);
                          setShowUseCaseModal(true);
                        }}
                        title="Show use cases"
                      >
                        <i className="fa-solid fa-circle-info"></i>
                      </button>
                    )}
                  </div>
                ))}
            </div>
          </div>

          {/* Unified Options Panel */}
          <div className="controls-wrapper">
            <div
              className="unified-options-panel"
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !loading && selectedOperation && hasText) {
                  handleTransform();
                }
              }}
            >
              <h3 className="section-title">Operation Options</h3>

              {/* Operation Parameters - if operation has them */}
              {selectedOperation && selectedOperation.parameters && selectedOperation.parameters.length > 0 && (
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
              )}

              {/* Additional Operations Section */}
              {selectedOperation && selectedOperation.parameters && selectedOperation.parameters.length > 0 && (
                <div className="section-divider"></div>
              )}

              <div className="additional-ops-section">
                <p className="additional-ops-description">
                  Additional operations (applied after main transformation)
                </p>
                <div className="additional-ops-grid">
                  <label className="additional-op-checkbox">
                    <input
                      type="checkbox"
                      checked={additionalOps.remove_empty_lines}
                      onChange={(e) =>
                        setAdditionalOps({
                          ...additionalOps,
                          remove_empty_lines: e.target.checked,
                        })
                      }
                    />
                    <span>Remove empty lines</span>
                  </label>

                  <label className="additional-op-checkbox">
                    <input
                      type="checkbox"
                      checked={additionalOps.remove_duplicates}
                      onChange={(e) =>
                        setAdditionalOps({
                          ...additionalOps,
                          remove_duplicates: e.target.checked,
                        })
                      }
                    />
                    <span>Remove duplicate lines</span>
                  </label>

                  <label className="additional-op-checkbox">
                    <input
                      type="checkbox"
                      checked={additionalOps.trim_left}
                      onChange={(e) =>
                        setAdditionalOps({
                          ...additionalOps,
                          trim_left: e.target.checked,
                        })
                      }
                    />
                    <span>Trim left</span>
                  </label>

                  <label className="additional-op-checkbox">
                    <input
                      type="checkbox"
                      checked={additionalOps.trim_right}
                      onChange={(e) =>
                        setAdditionalOps({
                          ...additionalOps,
                          trim_right: e.target.checked,
                        })
                      }
                    />
                    <span>Trim right</span>
                  </label>
                </div>
              </div>
            </div>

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

            {/* Secondary Actions - Show for transformed stages */}
            {!isOriginalStage && activeStage.text && (
              <div className="action-bar">
                {isAuthenticated && (
                  <div className="action-buttons">
                    <button
                      onClick={handleSaveToHistory}
                      className="btn-secondary"
                    >
                      Save to History
                    </button>
                  </div>
                )}

                {activeStage.statistics && (
                  <div className="stats-quick">
                    <div className="stat-quick">
                      <div className="stat-quick-label">Lines</div>
                      <div className={`stat-quick-value ${activeStage.statistics.input.lines !== activeStage.statistics.output.lines ? 'changed' : ''}`}>
                        {activeStage.statistics.input.lines} → {activeStage.statistics.output.lines}
                      </div>
                    </div>
                    <div className="stat-quick">
                      <div className="stat-quick-label">Words</div>
                      <div className={`stat-quick-value ${activeStage.statistics.input.words !== activeStage.statistics.output.words ? 'changed' : ''}`}>
                        {activeStage.statistics.input.words} → {activeStage.statistics.output.words}
                      </div>
                    </div>
                    <div className="stat-quick">
                      <div className="stat-quick-label">Chars</div>
                      <div className={`stat-quick-value ${activeStage.statistics.input.characters !== activeStage.statistics.output.characters ? 'changed' : ''}`}>
                        {activeStage.statistics.input.characters} → {activeStage.statistics.output.characters}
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

      {/* Use Case Modal */}
      {showUseCaseModal && selectedUseCaseOp && (
        <div className="modal-overlay" onClick={() => setShowUseCaseModal(false)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <button
              className="modal-close"
              onClick={() => setShowUseCaseModal(false)}
            >
              <i className="fa-solid fa-xmark"></i>
            </button>

            {(() => {
              const useCases = getOperationUseCases(selectedUseCaseOp);
              return (
                <>
                  <h2 className="modal-title">{useCases.title}</h2>
                  <p className="modal-description">{useCases.description}</p>

                  <div className="modal-section">
                    <h3>Use Cases:</h3>
                    <ul className="use-cases-list">
                      {useCases.cases.map((useCase, index) => (
                        <li key={index}>{useCase}</li>
                      ))}
                    </ul>
                  </div>

                  <div className="modal-section modal-example">
                    <h3>Example:</h3>
                    <p>{useCases.example}</p>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
}
