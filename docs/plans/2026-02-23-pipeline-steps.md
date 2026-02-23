# Pipeline Steps View Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the two-state Before/After toggle with a linear pipeline of numbered steps (`#start`, `#1`, `#2`...) where each step stores editable text, chaining transforms forward, with copy and download inline in the text header.

**Architecture:** Pure frontend change — `steps[]` array replaces `inputText`/`outputText`/`viewMode` state. The active step's text is always the textarea value (always editable). Editing truncates all downstream steps. Transforming appends a new step. Copy/Download move to the text-header row; stats move below the textarea; the action-bar section is removed.

**Tech Stack:** React 18, plain CSS. No test framework — verification via `npm run lint` and `npm run dev` visual inspection.

---

## Task 1: Replace state in Transform.jsx

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Remove old state, add new**

Find these three lines near the top of the component:
```js
const [inputText, setInputText] = useState('');
const [outputText, setOutputText] = useState('');
const [viewMode, setViewMode] = useState('before'); // 'before' or 'after'
```

Replace them with:
```js
const [steps, setSteps] = useState([{ text: '' }]);
const [activeStep, setActiveStep] = useState(0);
```

**Step 2: Update derived values**

Find and replace these three derived-value lines (they appear together just before the `return`):
```js
const hasText = inputText.trim().length > 0;

// Calculate text statistics based on current view mode
const currentText = viewMode === 'before' ? inputText : outputText;
const currentStats = {
  lines: currentText ? currentText.split('\n').length : 0,
  words: currentText.trim() ? currentText.trim().split(/\s+/).filter(Boolean).length : 0,
  chars: currentText.length,
};
```

Replace with:
```js
const currentText = steps[activeStep]?.text ?? '';
const hasText = currentText.trim().length > 0;
const currentStats = {
  lines: currentText ? currentText.split('\n').length : 0,
  words: currentText.trim() ? currentText.trim().split(/\s+/).filter(Boolean).length : 0,
  chars: currentText.length,
};
```

**Step 3: Lint check**

```bash
cd frontend && npm run lint
```
Expected: zero errors.

---

## Task 2: Update all event handlers

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Replace handleTransform**

Find the entire `handleTransform` function and replace it:
```js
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
```

**Step 2: Add handleTextChange**

Add this new handler right after handleTransform:
```js
const handleTextChange = (value) => {
  setSteps(prev => [
    ...prev.slice(0, activeStep),
    { text: value },
  ]);
};
```

**Step 3: Update handleSaveToHistory**

Find and replace the entire `handleSaveToHistory`:
```js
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
    alert('Saved to history!');
  } catch (err) {
    setError('Failed to save to history');
    console.error('Save error:', err);
  }
};
```

**Step 4: Update handleCopyToClipboard**

Find and replace the entire `handleCopyToClipboard`:
```js
const handleCopyToClipboard = async () => {
  if (!currentText) return;

  try {
    await navigator.clipboard.writeText(currentText);
    alert('Copied to clipboard!');
  } catch (err) {
    console.error('Copy failed:', err);
  }
};
```

**Step 5: Update handleDownload**

Find and replace the entire `handleDownload`:
```js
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
```

**Step 6: Lint check**

```bash
cd frontend && npm run lint
```
Expected: zero errors.

---

## Task 3: Rewrite the JSX — tab bar, textarea, remove action-bar

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Replace the text-section JSX**

Find the entire `{/* Unified Text Section with Before/After Toggle */}` div and replace it with:
```jsx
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
    </div>
  </div>

  {/* Operation Instruction */}
  {activeStep === 0 && selectedOperation && (
    <div className="operation-instruction">
      {getOperationInstruction(selectedOperation.name)}
    </div>
  )}

  <textarea
    className="unified-text-area"
    value={currentText}
    onChange={(e) => handleTextChange(e.target.value)}
    placeholder={activeStep === 0 ? 'Paste or type your text here...' : ''}
  />

  <div className="text-stats-footer">
    {currentStats.lines} lines · {currentStats.words} words · {currentStats.chars} characters
  </div>
</div>
```

**Step 2: Remove the action-bar block**

Inside the `controls-wrapper`, find and delete the entire "Secondary Actions" block — from `{/* Secondary Actions - Only in After View */}` through its closing `)}`:
```jsx
{/* Secondary Actions - Only in After View */}
{viewMode === 'after' && outputText && (
  <div className="action-bar">
    ...
  </div>
)}
```

Delete it entirely.

**Step 3: Update Save to History visibility condition**

The Save to History button was inside the removed action-bar. Add it back inside `transform-action`, after the Transform button, only for authenticated users:

Find the `{/* Transform Action - Solo */}` div and update it:
```jsx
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
```

**Step 4: Lint check**

```bash
cd frontend && npm run lint
```
Expected: zero errors.

**Step 5: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx
git commit -m "feat: replace before/after toggle with pipeline steps view"
```

---

## Task 4: Update transform.css — tab bar styles

**Files:**
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Replace `.view-toggle` and `.toggle-btn` rules**

Find these rules:
```css
/* Before / After segmented toggle */
.view-toggle { ... }
.toggle-btn { ... }
.toggle-btn + .toggle-btn { ... }
.toggle-btn.active { ... }
.toggle-btn:hover:not(.active):not(:disabled) { ... }
.toggle-btn:disabled { ... }
```

Replace the entire block with:
```css
/* Pipeline step tabs */
.step-tabs {
  display: flex;
  gap: 0;
  overflow-x: auto;
  flex-shrink: 0;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  overflow: hidden;
}

.step-tab {
  padding: var(--space-2) var(--space-4);
  background: transparent;
  border: none;
  border-right: 1px solid var(--border);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  letter-spacing: 0.06em;
  white-space: nowrap;
  transition: all var(--transition-fast);
  font-family: 'SF Mono', 'Monaco', 'Consolas', monospace;
}

.step-tab:last-child {
  border-right: none;
}

.step-tab.active {
  background: var(--charcoal);
  color: var(--cream);
}

.step-tab:hover:not(.active) {
  background: var(--bg-primary);
  color: var(--text-primary);
}
```

**Step 2: Add text-header-actions, btn-text-action, text-stats-footer**

After the `.step-tab` rules, add:
```css
/* Inline Copy / Download buttons */
.text-header-actions {
  display: flex;
  gap: var(--space-2);
  align-items: center;
  margin-left: auto;
}

.btn-text-action {
  padding: var(--space-2) var(--space-4);
  background: transparent;
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--text-secondary);
  cursor: pointer;
  letter-spacing: 0.04em;
  transition: all var(--transition-fast);
}

.btn-text-action:hover:not(:disabled) {
  border-color: var(--accent);
  color: var(--accent);
}

.btn-text-action:disabled {
  opacity: 0.3;
  cursor: not-allowed;
}

/* Stats line below textarea */
.text-stats-footer {
  margin-top: var(--space-2);
  font-size: 0.75rem;
  color: var(--text-secondary);
  font-weight: 400;
  opacity: 0.7;
  letter-spacing: 0.01em;
}
```

**Step 3: Update .transform-action to allow side-by-side Save button**

Find:
```css
/* Transform Action */
.transform-action {
  padding: var(--space-6) var(--space-8);
  border-top: 1px solid var(--border);
  display: flex;
  justify-content: center;
}
```

Replace with:
```css
/* Transform Action */
.transform-action {
  padding: var(--space-6) var(--space-8);
  border-top: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-4);
}

.btn-save-history {
  padding: var(--space-3) var(--space-6);
  font-size: 0.8rem;
}
```

**Step 4: Lint check**

```bash
cd frontend && npm run lint
```
Expected: zero errors.

**Step 5: Visual check**

```bash
cd frontend && npm run dev
```

Verify at `/`:
- Only `[ #start ]` tab appears when no transforms have run
- Typing text enables the Transform button
- Clicking Transform adds `[ #1 ]` tab and switches to it (showing the output)
- Clicking Transform again from `#1` adds `[ #2 ]`
- Editing text in `#1` removes `#2` and any later steps
- Copy button copies the current step's text
- Download saves `step-1-{ts}.txt` (or `step-start-{ts}.txt` for `#start`)
- Stats appear below the textarea
- `npm run lint` still passes

**Step 6: Commit**

```bash
git add frontend/src/features/transform/transform.css
git commit -m "style: add step-tabs, text-header-actions, stats-footer for pipeline view"
```

---

## Completion Checklist

- [ ] `steps[]` + `activeStep` state replaces `inputText` / `outputText` / `viewMode`
- [ ] `handleTextChange` truncates downstream steps on edit
- [ ] `handleTransform` appends a new step and advances `activeStep`
- [ ] Tab bar shows `#start`, `#1`, `#2`... with active tab highlighted
- [ ] Textarea is always editable (no `readOnly`)
- [ ] Copy and Download buttons are in the text-header row
- [ ] Stats line is below the textarea
- [ ] Action-bar section is removed
- [ ] Save to History appears next to Transform button for authenticated users
- [ ] `npm run lint` passes with zero errors
