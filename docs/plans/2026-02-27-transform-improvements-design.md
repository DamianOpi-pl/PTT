# Transform Improvements — Design Doc

**Date:** 2026-02-27
**Status:** Approved
**Inspiration:** https://aztekium.pl/texter.py

## Overview

Three independent, layered improvements to the PTT text transformer. Each layer is shippable on its own.

---

## Layer 1 — Bug Fixes & UX Polish

### Bug Fixes

**Operation name mismatches** (frontend references non-existent backend names):

| Frontend reference | Backend actual name | Fix |
|---|---|---|
| `remove_duplicate_lines` | `remove_duplicates` | Update `displayMap` + `OPERATION_CATEGORIES` |
| `trim_whitespace` | `trim_lines` | Update `displayMap` |

These mismatches mean the operations appear under "Other" (uncategorized) instead of their proper category, and display names fall back to the raw API name.

**Also verify:** `normalize_newlines` — confirm backend name matches.

### Replace `alert()` with Toast Notifications

Current: `handleCopyToClipboard` and `handleSaveToHistory` call `alert()` (blocking modal).

Replacement: A lightweight `<Toast>` component:
- Renders a small `<div>` positioned bottom-right (fixed)
- Auto-dismisses after 2 seconds
- No library needed — ~30 lines of JSX + CSS
- State: `const [toast, setToast] = useState(null)` in Transform
- Helper: `showToast(message)` sets state, `setTimeout` clears it

### Ctrl+Enter Keyboard Shortcut

Add `onKeyDown` handler to the textarea:
```js
if (e.ctrlKey && e.key === 'Enter' && !loading && selectedOperation && hasText) {
  e.preventDefault();
  handleTransform();
}
```

### Files Changed (Layer 1)

- `frontend/src/features/transform/Transform.jsx` — fix name refs, add toast state, add keydown handler
- `frontend/src/features/transform/transform.css` — add `.toast` styles
- `frontend/src/features/transform/operationCategories.js` — fix `remove_duplicate_lines` → `remove_duplicates`

No backend changes.

---

## Layer 2 — New Operations (13 ops)

All new backend operations follow `BaseOperation` pattern: stateless, `@registry.register` decorated, `execute(text) -> str`, parameter schema via `get_parameter_schema()`.

### Format Category (was empty)

| Operation | name | Parameters |
|---|---|---|
| Uppercase | `uppercase` | none |
| Lowercase | `lowercase` | none |
| Title Case | `title_case` | none |
| Sentence Case | `sentence_case` | none |

`sentence_case`: capitalize first letter of each sentence (after `.`, `!`, `?` + optional spaces).

### Lines Category (extend existing)

| Operation | name | Parameters |
|---|---|---|
| Reverse Order | `reverse_lines` | none |
| Shuffle Lines | `shuffle_lines` | `seed` (int, optional, for reproducible shuffle) |
| Join Lines | `join_lines` | `delimiter` (string, default: `, `) |
| Split Into Lines | `split_into_lines` | `delimiter` (string, default: `,`), `trim_items` (bool, default: True) |

### Text Category (extend existing)

| Operation | name | Parameters |
|---|---|---|
| Add Prefix/Suffix | `add_prefix_suffix` | `prefix` (string, default: `''`), `suffix` (string, default: `''`) |

### Encoding Category (was empty)

| Operation | name | Parameters |
|---|---|---|
| Base64 Encode | `base64_encode` | `url_safe` (bool, default: False) |
| Base64 Decode | `base64_decode` | `url_safe` (bool, default: False) |
| URL Encode | `url_encode` | `safe_chars` (string, default: `''`) |
| URL Decode | `url_decode` | none |

### Files Changed (Layer 2)

**Backend — one file per operation:**
- `backend/apps/transformer/operations/uppercase.py`
- `backend/apps/transformer/operations/lowercase.py`
- `backend/apps/transformer/operations/title_case.py`
- `backend/apps/transformer/operations/sentence_case.py`
- `backend/apps/transformer/operations/reverse_lines.py`
- `backend/apps/transformer/operations/shuffle_lines.py`
- `backend/apps/transformer/operations/join_lines.py`
- `backend/apps/transformer/operations/split_into_lines.py`
- `backend/apps/transformer/operations/add_prefix_suffix.py`
- `backend/apps/transformer/operations/base64_encode.py`
- `backend/apps/transformer/operations/base64_decode.py`
- `backend/apps/transformer/operations/url_encode.py`
- `backend/apps/transformer/operations/url_decode.py`
- `backend/apps/transformer/operations/__init__.py` — add 13 imports

**Frontend:**
- `frontend/src/features/transform/operationCategories.js` — populate Format + Encoding, extend Lines + Text
- `frontend/src/features/transform/Transform.jsx` — add 13 display names + instruction text

No migrations. No model changes.

### Tests (Layer 2)

Backend unit tests for each operation:
- `backend/apps/transformer/tests/test_uppercase.py` (and so on per op)
- Cover: empty input, typical input, edge cases per operation

---

## Layer 3 — UX Features

### 1. Client-Side Live Preview

Simple operations whose logic can be replicated in JS run instantly in the browser as text changes (300ms debounce), without clicking Transform.

**Operations with JS mirror functions:**

| Backend name | JS implementation |
|---|---|
| `uppercase` | `text.toUpperCase()` |
| `lowercase` | `text.toLowerCase()` |
| `title_case` | regex word-boundary capitalize |
| `sentence_case` | regex sentence-boundary capitalize |
| `remove_empty_lines` | `lines.filter(l => l.trim())` |
| `trim_lines` | `lines.map(l => l.trim())` |
| `remove_duplicates` | `[...new Set(lines)]` |
| `reverse_lines` | `[...lines].reverse()` |

**UI indicator:** When live preview is active, a subtle `PREVIEW` badge appears above the textarea (cream text, charcoal bg). Clicking Transform commits the result as a pipeline step (same as current flow — the preview doesn't mutate `steps`).

**Architecture:**
- `clientSideOps` map in `Transform.jsx`: `{ [opName]: (text, params) => string }`
- `useMemo` or `useEffect` (debounced) computes `previewText` when selected op is in the map
- Textarea shows `previewText ?? currentText` with a CSS class `.preview-active` for the badge

### 2. Drag-and-Drop File Upload

The textarea wrapper gets `onDragOver` / `onDrop` handlers:
- `onDragOver`: add `.drag-over` class (shows overlay with "Drop .txt file here" message)
- `onDrop`: read `.txt` file via `FileReader.readAsText()`, set text of current step
- Accept `.txt` only; show a toast error for other types

A click-to-upload fallback: a small "Upload file" button in `text-header-actions` (alongside Copy and Download).

### 3. Clear/Reset Button

Button in `text-header-actions` (alongside Copy, Download):
- Label: `✕ Clear`
- If `steps.length === 1` and text is empty: no-op (already clear)
- If `steps.length > 1` OR text is non-empty: `window.confirm('Clear all steps?')` → on yes: reset state
- Reset: `setSteps([{ text: '' }])`, `setActiveStep(0)`, `setStatistics(null)`

### Files Changed (Layer 3)

- `frontend/src/features/transform/Transform.jsx` — preview logic, drag-drop handlers, clear button, client-side op map
- `frontend/src/features/transform/transform.css` — `.drag-over` overlay, `.preview-active` badge, clear button styles

No backend changes.

---

## Summary

| Layer | Backend changes | Frontend changes | Risk |
|---|---|---|---|
| 1 — Fixes & Polish | None | 3 files | Low |
| 2 — New Ops | 14 files (13 ops + __init__) | 2 files | Low (additive) |
| 3 — UX Features | None | 2 files | Medium |
