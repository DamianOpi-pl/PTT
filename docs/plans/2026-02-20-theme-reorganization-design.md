# Theme Reorganization Design

**Date:** 2026-02-20
**Status:** Approved
**Approach:** Token expansion + shared component layer + layout restructure

## Context

Visual audit of the frontend identified three problems blocking future growth to ~30 operations and AdSense monetization:

1. **No design token foundation beyond colors** — spacing, z-index, shadows, border-radius, and transitions are magic numbers copy-pasted across 6 CSS files
2. **No shared component layer** — buttons, error messages, modals, and form primitives are duplicated across feature CSS files with inconsistent styles
3. **Layout not built for ads or scale** — full-width transform page leaves no room for an AdSense rail; the operations sidebar uses fragile runtime string-matching and will overflow at 30 operations

## Constraints

- Desktop primary audience
- AdSense monetization (fixed slot sizes: 300×250, 300×600, 728×90)
- ~30 operations total (currently 8)
- Visual identity (cream/charcoal/sage palette) stays unchanged
- No React component logic changes — CSS and layout only

---

## Section 1: Token layer (`index.css`)

Expand `:root` with the following token groups. Existing color tokens are unchanged.

### Spacing scale
```css
--space-1: 0.25rem;
--space-2: 0.5rem;
--space-3: 0.75rem;
--space-4: 1rem;
--space-6: 1.5rem;
--space-8: 2rem;
--space-12: 3rem;
--space-16: 4rem;
```

### Z-index scale
Fixes current navbar/modal collision (both at 1000) and arbitrary footer (999).
```css
--z-base: 1;
--z-sticky: 100;
--z-navbar: 200;
--z-modal: 300;
```

### Border radius
```css
--radius-sm: 4px;
--radius-md: 8px;
--radius-full: 9999px;
```

### Shadow scale
```css
--shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.06);
--shadow-md: 0 4px 12px rgba(0, 0, 0, 0.10);
--shadow-lg: 0 20px 60px rgba(0, 0, 0, 0.20);
```

### Transition tokens
Replaces ~30 inline occurrences of `0.2s cubic-bezier(0.4, 0, 0.2, 1)`.
```css
--transition-fast: 0.15s cubic-bezier(0.4, 0, 0.2, 1);
--transition-base: 0.25s cubic-bezier(0.4, 0, 0.2, 1);
--transition-slow: 0.4s cubic-bezier(0.4, 0, 0.2, 1);
```

### Semantic color fix
`--success` and `--accent` are currently the same value (`#5f8d7d`), conflating interactive highlight with confirmation feedback.
```css
--accent: #5f8d7d;        /* unchanged — interactive highlight */
--success: #4a9268;       /* richer green — confirmation/success states */
```

### Stale color purge
`#667eea` in `App.css` (`.loading` spinner) replaced with `var(--accent)`.

### Layout tokens
```css
--sidebar-width: 220px;
--ad-rail-width: 300px;
--page-max-width: 1400px;
```

---

## Section 2: Shared component layer (`components.css`)

New file: `frontend/src/components.css`, imported once in `main.jsx`.

### What moves here

| Pattern | Currently in | Action |
|---|---|---|
| `.btn-primary` | `auth.css` only | Move to shared |
| `.btn-secondary` | `transform.css` only | Move to shared |
| `.btn-small` | `history.css` only | Move to shared |
| `.btn-action` | `history.css` only | Move to shared |
| `.error-message` | `auth.css` + `transform.css` (different styles) | Canonicalize in shared, remove both local definitions |
| `.modal-overlay/content/close/title/description/section` | `transform.css` | Move to shared |
| `.form-group` + label + input | `auth.css` | Move to shared |
| `@keyframes successPulse` | `transform.css` | Move to shared (button feedback, not page-specific) |

### What stays in feature CSS files

Only layout-specific overrides. Example: `auth.css` keeps `.btn-primary { width: 100% }` as an override on top of the shared base, but the base button styles live in `components.css`.

---

## Section 3: Layout restructure

### 3a. `PageLayout` component

New files: `frontend/src/components/PageLayout.jsx` + `PageLayout.css`

**Props:**
- `showAd?: boolean` (default `false`) — renders the right-rail ad slot
- `children` — page content

**Layout grid (desktop, `showAd=true`):**
```
┌─────────────────────────────────────────────────────┐
│                    NAVBAR (z: 200)                   │
├────────────────────────────────────────┬────────────┤
│                                        │            │
│            page content slot          │  ad rail   │
│           (flex: 1, grows)             │  (300px)   │
│                                        │  sticky    │
├────────────────────────────────────────┴────────────┤
│               FOOTER (position: static)              │
└─────────────────────────────────────────────────────┘
         max-width: var(--page-max-width), centered
```

**Footer change:** moves from `position: fixed` to `position: static`. The fixed footer currently overlaps bottom content — this is a bug fix alongside the layout change.

**Page usage:**
- `Transform.jsx` → `<PageLayout showAd={true}>`
- `History.jsx` → `<PageLayout showAd={false}>`
- `Login.jsx` / `Register.jsx` → `<PageLayout showAd={false}>`

### 3b. Ad rail

- Sticky column, `width: var(--ad-rail-width)` (300px), `top: 80px` (clears navbar)
- **Slot 1:** 300×250 AdSense rectangle — primary, always present when rail is shown
- **Slot 2:** 300×600 half-page — optional, added when traffic warrants
- **Responsive fallback (≤1024px):** rail collapses to zero; a 728×90 leaderboard slot inserts between the operations sidebar and the textarea instead
- **Below 768px:** no ads (mobile excluded from current scope)

### 3c. Operations sidebar redesign

**Width:** 260px → `var(--sidebar-width)` (220px). Saved 40px goes to the editor.

**New structure:**
```
┌─────────────────────┐
│ [filter input]      │  ← instant client-side filter, no API
├─────────────────────┤
│ ▾ LINES        (4)  │  ← collapsible; count badge
│   Remove Empty      │
│   Remove Dups       │
│   Sort Lines        │
│   ...               │
├─────────────────────┤
│ ▸ TEXT         (3)  │  ← collapsed if no op in category is selected
│ ▸ FORMAT       (2)  │
│ ▸ ENCODING     (0)  │  ← future category, zero ops now, still listed
└─────────────────────┘
```

**Category config:** extracted from runtime string-matching into a static map.

New file: `frontend/src/features/transform/operationCategories.js`
```js
export const OPERATION_CATEGORIES = {
  Lines:    ['remove_empty_lines', 'remove_duplicate_lines', 'sort_lines', 'normalize_newlines'],
  Text:     ['find_replace', 'filter_lines', 'filter_contains', 'trim_lines'],
  Format:   [],       // future
  Encoding: [],       // future
}
```

Adding a new operation = add its name to the right array. No logic changes.

**Collapsed state rule:** categories collapse by default unless they contain the currently selected operation.

---

## Files changed

| File | Change |
|---|---|
| `frontend/src/index.css` | Add token groups; fix `--success`; add layout tokens |
| `frontend/src/App.css` | Replace `#667eea` with `var(--accent)` |
| `frontend/src/main.jsx` | Import `components.css` |
| `frontend/src/components.css` | **New** — shared component patterns |
| `frontend/src/components/PageLayout.jsx` | **New** — layout wrapper with ad rail slot |
| `frontend/src/components/PageLayout.css` | **New** — page grid, ad rail, footer fix |
| `frontend/src/features/auth/auth.css` | Remove patterns moved to `components.css`; keep auth-specific overrides |
| `frontend/src/features/transform/transform.css` | Remove patterns moved to `components.css`; update to use tokens |
| `frontend/src/features/transform/Transform.jsx` | Wrap in `<PageLayout showAd={true}>`; update sidebar to use collapsible categories |
| `frontend/src/features/transform/operationCategories.js` | **New** — static category → operation map |
| `frontend/src/features/history/history.css` | Remove patterns moved to `components.css`; update to use tokens |
| `frontend/src/features/history/History.jsx` | Wrap in `<PageLayout showAd={false}>` |
| `frontend/src/features/auth/Login.jsx` | Wrap in `<PageLayout showAd={false}>` |
| `frontend/src/features/auth/Register.jsx` | Wrap in `<PageLayout showAd={false}>` |
| `frontend/src/components/Footer.css` | Remove `position: fixed`; update to static |
| `frontend/src/components/Navbar.css` | Update z-index to `var(--z-navbar)` |

## Out of scope

- Dark mode
- CSS Modules migration
- Any backend changes
- Mobile ad placements
- AdSense account setup / script tags (infrastructure, not UI)
