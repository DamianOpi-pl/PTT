# Escape Sequences in Find & Replace — Design Doc

**Date:** 2026-02-27
**Status:** Approved

## Overview

Extend the `find_replace` operation to interpret escape sequences (`\n`, `\t`, `\r`, `\\`) in both the `find` and `replace` fields, so users can e.g. replace newlines with commas without needing regex.

---

## Design

### Backend — `find_replace.py`

Add a private `_decode_escapes(s: str) -> str` helper that maps:

| Typed | Becomes |
|---|---|
| `\n` | newline (`\n`) |
| `\t` | tab (`\t`) |
| `\r` | carriage return (`\r`) |
| `\\` | literal backslash (`\`) |

Call it on both `find` and `replace` before the existing replace logic. No new parameters.

Add a `hint` field to the `find` and `replace` parameter schema entries:
```python
'hint': r'Use \n (newline), \t (tab), \\ (backslash)'
```

### Frontend — `Transform.jsx`

The generic string parameter renderer already renders `<label>` + `<input>`. Add one conditional line: if `param.hint` is present, render a `<span className="param-hint">` below the input.

### Styles — `transform.css`

One new rule:
```css
.param-hint {
  font-size: 0.72rem;
  color: var(--text-muted);
  margin-top: 2px;
}
```

---

## Files Changed

| File | Change |
|---|---|
| `backend/apps/transformer/operations/find_replace.py` | Add `_decode_escapes`, apply to find + replace, add hints to schema |
| `backend/apps/transformer/tests/test_operations.py` | Add escape sequence test cases |
| `frontend/src/features/transform/Transform.jsx` | Render `param.hint` below string inputs |
| `frontend/src/features/transform/transform.css` | Add `.param-hint` style |

No migrations. No new operations. No new API endpoints.

---

## Tests

- `\n` in `find` matches actual newlines in text
- `\n` in `replace` inserts actual newlines
- `\t` in `replace` inserts tabs
- `\\` decodes to a single literal backslash
- Plain text without escape sequences is unchanged (regression)
- `case_sensitive=False` still works after decoding
