# Help Page — Design Doc

**Date:** 2026-02-27
**Status:** Approved

## Overview

A dedicated `/help` page — a fully static operation reference listing all 21 operations with before/after examples. No API calls, no JS state beyond routing. Public route, visible to everyone.

---

## Route & Navigation

- New public route `/help` → `Help.jsx`
- "Help" link added to Navbar, visible in both auth states, before the auth-specific links

---

## Page Structure

Single scrollable page using the existing `PageLayout` wrapper:

1. Page title: "Operations Reference"
2. Subtitle: "21 operations across 4 categories."
3. Four category sections: **Lines**, **Text**, **Format**, **Encoding**
4. Each section: bold category heading + a card per operation

---

## Operation Card

```
┌─────────────────────────────────────────────────┐
│ OPERATION NAME                                  │
│ Short description of what it does.              │
├─────────────────────┬───────────────────────────┤
│ Input               │ Output                    │
│ ...                 │ ...                       │
├─────────────────────┴───────────────────────────┤
│ Parameters: param1 · param2 · param3            │  ← only if has params
└─────────────────────────────────────────────────┘
```

- Name: uppercase, bold
- Description: one sentence
- Before/after: side-by-side `<pre>` blocks (stack vertically on mobile < 600px)
- Parameters: compact single line at bottom, omitted entirely if no params

---

## All 21 Operations with Examples

### Lines

| Op | Input | Output | Params |
|---|---|---|---|
| Remove Empty Lines | `line1\n\nline2\n\nline3` | `line1\nline2\nline3` | — |
| Remove Duplicates | `apple\nbanana\napple\ncherry` | `apple\nbanana\ncherry` | keep order, case-insensitive, trim before compare |
| Sort Lines | `banana\napple\ncherry` | `apple\nbanana\ncherry` | descending, case-insensitive |
| Normalize Newlines | `line1\r\nline2\r\nline3` | `line1\nline2\nline3` | target (LF / CRLF) |
| Reverse Order | `first\nsecond\nthird` | `third\nsecond\nfirst` | — |
| Shuffle Lines | `a\nb\nc\nd` | `c\na\nd\nb` | seed (optional, for reproducible shuffle) |
| Join Lines | `apple\nbanana\ncherry` | `apple, banana, cherry` | delimiter (default: `, `) |
| Split Into Lines | `apple, banana, cherry` | `apple\nbanana\ncherry` | delimiter (default: `,`), trim items |

### Text

| Op | Input | Output | Params |
|---|---|---|---|
| Find & Replace | `hello there` (find: `hello`, replace: `hi`) | `hi there` | find, replace, case-sensitive; supports `\n` `\t` `\r` `\\` |
| Filter by Keywords | `info: ok\nerror: fail\nwarn: slow` (keyword: `error`) | `error: fail` | keywords, match mode (any/all), case-insensitive, invert |
| Row Filter | `apple pie\nbanana split\napple cider` (contains: `apple`) | `apple pie\napple cider` | text, case-insensitive, invert |
| Trim Lines | `  hello  \n  world  ` | `hello\nworld` | mode (both / left / right) |
| Add Prefix / Suffix | `apple\nbanana` (prefix: `- `) | `- apple\n- banana` | prefix, suffix |

### Format

| Op | Input | Output |
|---|---|---|
| Uppercase | `Hello World` | `HELLO WORLD` |
| Lowercase | `Hello World` | `hello world` |
| Title Case | `the quick brown fox` | `The Quick Brown Fox` |
| Sentence Case | `hello world. how are you.` | `Hello world. How are you.` |

### Encoding

| Op | Input | Output | Params |
|---|---|---|---|
| Base64 Encode | `Hello World` | `SGVsbG8gV29ybGQ=` | url-safe mode |
| Base64 Decode | `SGVsbG8gV29ybGQ=` | `Hello World` | url-safe mode |
| URL Encode | `hello world & more` | `hello%20world%20%26%20more` | safe chars |
| URL Decode | `hello%20world%20%26%20more` | `hello world & more` | — |

---

## Files Changed

| File | Change |
|---|---|
| `frontend/src/features/help/Help.jsx` | New — static page with all 21 cards |
| `frontend/src/features/help/help.css` | New — card, before/after panel, category heading styles |
| `frontend/src/App.jsx` | Add `import Help` + `<Route path="/help" element={<Help />} />` |
| `frontend/src/components/Navbar.jsx` | Add `<Link to="/help" className="navbar-link">Help</Link>` |

No backend changes. No new API endpoints. Fully static.
