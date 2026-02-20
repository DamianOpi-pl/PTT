# Theme Reorganization Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Expand the CSS design token foundation, extract shared component styles, and restructure the page layout to support a right-rail AdSense slot and a collapsible sidebar for up to 30 operations.

**Architecture:** Token layer in `index.css` → shared patterns in a new `components.css` → `PageLayout` wrapper component with optional ad-rail slot → collapsible operations sidebar driven by a static category config file. No backend changes. No React logic changes except the sidebar and page wrappers.

**Tech Stack:** React 18, Vite, plain CSS (no modules), no test framework in frontend — verification is visual via `npm run dev` and `npm run lint`.

---

## Task 1: Token layer — expand `index.css` and fix `App.css`

**Files:**
- Modify: `frontend/src/index.css`
- Modify: `frontend/src/App.css`

**Step 1: Add token groups to `:root` in `index.css`**

Append the following blocks inside the existing `:root {}` block, after the existing `--border-hover` line:

```css
  /* Spacing scale */
  --space-1: 0.25rem;
  --space-2: 0.5rem;
  --space-3: 0.75rem;
  --space-4: 1rem;
  --space-6: 1.5rem;
  --space-8: 2rem;
  --space-12: 3rem;
  --space-16: 4rem;

  /* Z-index scale */
  --z-base: 1;
  --z-sticky: 100;
  --z-navbar: 200;
  --z-modal: 300;

  /* Border radius */
  --radius-sm: 4px;
  --radius-md: 8px;
  --radius-full: 9999px;

  /* Shadows */
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.06);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.10);
  --shadow-lg: 0 20px 60px rgba(0, 0, 0, 0.20);

  /* Transitions */
  --transition-fast: 0.15s cubic-bezier(0.4, 0, 0.2, 1);
  --transition-base: 0.25s cubic-bezier(0.4, 0, 0.2, 1);
  --transition-slow: 0.4s cubic-bezier(0.4, 0, 0.2, 1);

  /* Layout */
  --sidebar-width: 220px;
  --ad-rail-width: 300px;
  --page-max-width: 1400px;
```

Also update `--success` to differentiate it from `--accent` (currently both `#5f8d7d`):

```css
  --success: #4a9268;
```

**Step 2: Fix stale hardcoded color in `App.css`**

In `frontend/src/App.css`, the `.loading` rule uses `#667eea` — a leftover from an old design. Replace it:

```css
/* Before */
.loading {
  color: #667eea;
}

/* After */
.loading {
  color: var(--accent);
}
```

**Step 3: Verify**

```bash
cd frontend && npm run dev
```

Open browser, navigate to `/login`. No visual change expected — these are additive tokens. Open DevTools → Elements → `:root` computed styles and confirm the new variables are present (e.g. `--space-4: 1rem`).

**Step 4: Commit**

```bash
git add frontend/src/index.css frontend/src/App.css
git commit -m "style: add design token foundation (spacing, z-index, shadow, transition, layout)"
```

---

## Task 2: Create shared component layer (`components.css`)

**Files:**
- Create: `frontend/src/components.css`
- Modify: `frontend/src/main.jsx`
- Modify: `frontend/src/features/auth/auth.css`
- Modify: `frontend/src/features/transform/transform.css`
- Modify: `frontend/src/features/history/history.css`

**Step 1: Create `frontend/src/components.css`**

This file owns every cross-cutting UI pattern. Create it with the following content:

```css
/* =============================================================
   Shared Component Layer
   Canonical definitions for buttons, forms, errors, modals.
   Feature CSS files keep only layout-specific overrides.
   ============================================================= */

/* ----- Buttons ----- */

/* Base primary button — full ripple effect, charcoal bg */
.btn-primary {
  padding: 1.5rem;
  background: var(--charcoal);
  color: var(--cream);
  border: none;
  font-size: 0.85rem;
  font-weight: 400;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  cursor: pointer;
  position: relative;
  overflow: hidden;
  transition: all var(--transition-slow);
}

.btn-primary::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  background: var(--accent);
  border-radius: var(--radius-full);
  transform: translate(-50%, -50%);
  transition: width 0.8s cubic-bezier(0.4, 0, 0.2, 1),
              height 0.8s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 0;
}

.btn-primary:hover:not(:disabled)::after {
  width: 600px;
  height: 600px;
}

.btn-primary:hover:not(:disabled) {
  transform: scale(1.02);
}

.btn-primary:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.btn-primary span {
  position: relative;
  z-index: 1;
}

/* Secondary button — transparent with border */
.btn-secondary {
  padding: var(--space-4) var(--space-6);
  background: transparent;
  color: var(--text-primary);
  border: 1px solid var(--border);
  font-size: 0.85rem;
  font-weight: 500;
  letter-spacing: 0.01em;
  cursor: pointer;
  transition: all var(--transition-fast);
}

.btn-secondary:hover:not(:disabled) {
  border-color: var(--text-primary);
  background: var(--bg-primary);
}

.btn-secondary:disabled {
  opacity: 0.25;
  cursor: not-allowed;
}

/* Small button — used in history item rows */
.btn-small {
  padding: 0.75rem var(--space-4);
  background: transparent;
  color: var(--text-primary);
  border: 1px solid var(--border);
  font-size: 0.7rem;
  font-weight: 400;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition: all var(--transition-base);
}

.btn-small:hover {
  color: var(--accent);
  border-color: var(--accent);
}

.btn-danger-small {
  color: var(--danger);
  border-color: rgba(212, 83, 79, 0.3);
}

.btn-danger-small:hover {
  background: var(--danger);
  color: var(--cream);
  border-color: var(--danger);
}

/* Action button — charcoal with ripple, used in history detail */
.btn-action {
  flex: 1;
  padding: 1.25rem;
  background: var(--charcoal);
  color: var(--cream);
  border: none;
  font-size: 0.8rem;
  font-weight: 400;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  cursor: pointer;
  transition: all var(--transition-slow);
  position: relative;
  overflow: hidden;
}

.btn-action::after {
  content: '';
  position: absolute;
  top: 50%;
  left: 50%;
  width: 0;
  height: 0;
  background: var(--accent);
  border-radius: var(--radius-full);
  transform: translate(-50%, -50%);
  transition: width 0.6s cubic-bezier(0.4, 0, 0.2, 1),
              height 0.6s cubic-bezier(0.4, 0, 0.2, 1);
  z-index: 0;
}

.btn-action:hover::after {
  width: 400px;
  height: 400px;
}

.btn-action:hover {
  transform: scale(1.02);
}

.btn-action span {
  position: relative;
  z-index: 1;
}

.btn-danger {
  background: transparent;
  color: var(--danger);
  border: 1px solid rgba(212, 83, 79, 0.3);
}

.btn-danger::after {
  background: var(--danger);
}

.btn-danger:hover {
  color: var(--cream);
}

/* ----- Feedback ----- */

@keyframes successPulse {
  0%   { transform: scale(1); }
  50%  { transform: scale(1.1); }
  100% { transform: scale(1); }
}

/* ----- Error / Status Messages ----- */

.error-message {
  background: rgba(212, 83, 79, 0.05);
  border: 1px solid rgba(212, 83, 79, 0.2);
  padding: 1.5rem;
  margin-bottom: var(--space-8);
  color: var(--danger);
  font-size: 0.9rem;
  font-weight: 300;
  line-height: 1.6;
}

/* ----- Form Primitives ----- */

.form-group {
  margin-bottom: 2.5rem;
}

.form-group label {
  display: block;
  margin-bottom: var(--space-4);
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.1em;
}

.form-group input {
  width: 100%;
  padding: 1.25rem 0;
  border: none;
  border-bottom: 1px solid var(--border);
  background: transparent;
  font-size: 1.05rem;
  font-weight: 300;
  color: var(--text-primary);
  transition: all var(--transition-base);
}

.form-group input:focus {
  outline: none;
  border-bottom-color: var(--accent);
}

.form-group input:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.form-group input::placeholder {
  color: var(--text-secondary);
  opacity: 0.6;
}

/* ----- Modals ----- */

.modal-overlay {
  position: fixed;
  top: 0;
  left: 0;
  right: 0;
  bottom: 0;
  background: rgba(0, 0, 0, 0.7);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: var(--z-modal);
  padding: var(--space-8);
  animation: fadeIn var(--transition-fast) ease-out;
}

@keyframes fadeIn {
  from { opacity: 0; }
  to   { opacity: 1; }
}

.modal-content {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  border-radius: var(--radius-md);
  max-width: 600px;
  width: 100%;
  max-height: 80vh;
  overflow-y: auto;
  padding: 2.5rem;
  position: relative;
  animation: slideUp var(--transition-base) ease-out;
  box-shadow: var(--shadow-lg);
}

@keyframes slideUp {
  from { transform: translateY(20px); opacity: 0; }
  to   { transform: translateY(0);    opacity: 1; }
}

.modal-close {
  position: absolute;
  top: var(--space-4);
  right: var(--space-4);
  background: transparent;
  border: none;
  color: var(--text-secondary);
  font-size: 1.5rem;
  cursor: pointer;
  padding: var(--space-2);
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all var(--transition-fast);
  border-radius: var(--radius-full);
  width: 36px;
  height: 36px;
}

.modal-close:hover {
  background: var(--bg-primary);
  color: var(--text-primary);
}

.modal-title {
  margin: 0 0 0.75rem 0;
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--text-primary);
  letter-spacing: 0.02em;
}

.modal-description {
  margin: 0 0 var(--space-8) 0;
  font-size: 0.95rem;
  color: var(--text-secondary);
  line-height: 1.6;
}

.modal-section {
  margin-bottom: var(--space-8);
}

.modal-section:last-child {
  margin-bottom: 0;
}

.modal-section h3 {
  margin: 0 0 var(--space-4) 0;
  font-size: 0.9rem;
  font-weight: 600;
  color: var(--text-primary);
  text-transform: uppercase;
  letter-spacing: 0.08em;
}

.use-cases-list {
  list-style: none;
  padding: 0;
  margin: 0;
}

.use-cases-list li {
  padding: 0.75rem 0;
  border-bottom: 1px solid var(--border);
  color: var(--text-primary);
  font-size: 0.9rem;
  line-height: 1.6;
}

.use-cases-list li:last-child {
  border-bottom: none;
}

.use-cases-list li::before {
  content: "▸";
  color: var(--accent);
  font-weight: bold;
  margin-right: 0.75rem;
}

.modal-example {
  background: var(--bg-primary);
  padding: 1.5rem;
  border-left: 3px solid var(--accent);
  border-radius: var(--radius-sm);
}

.modal-example p {
  margin: 0;
  font-size: 0.9rem;
  color: var(--text-primary);
  line-height: 1.6;
  font-style: italic;
}

/* Modal responsive */
@media (max-width: 768px) {
  .modal-overlay {
    padding: var(--space-4);
  }
  .modal-content {
    padding: var(--space-8) var(--space-6);
    max-height: 90vh;
  }
  .modal-title {
    font-size: 1.25rem;
  }
}
```

**Step 2: Import `components.css` in `main.jsx`**

In `frontend/src/main.jsx`, add the import after `./index.css`:

```js
import './index.css'
import './components.css'   // ← add this line
import App from './App.jsx'
```

**Step 3: Remove extracted patterns from `auth.css`**

Delete these blocks from `frontend/src/features/auth/auth.css` (they now live in `components.css`):
- `.form-group` and its nested rules (lines 36–75)
- `.btn-primary` and all its sub-rules (lines 83–132)
- `.error-message` (lines 134–143)

Keep `width: 100%` on the auth page button by adding this override at the bottom of `auth.css`:

```css
/* Auth-specific overrides */
.auth-card .btn-primary {
  width: 100%;
  margin-top: var(--space-8);
}
```

**Step 4: Remove extracted patterns from `transform.css`**

Delete these blocks from `frontend/src/features/transform/transform.css`:
- `@keyframes successPulse` and its enclosing rule (lines 238–248)
- `.error-message` (lines 747–755)
- The entire modal section: `.modal-overlay` through the last `@media (max-width: 768px)` block at the bottom (lines 829–988)

**Step 5: Remove extracted patterns from `history.css`**

Delete these blocks from `frontend/src/features/history/history.css`:
- `.btn-small`, `.btn-danger-small` (lines 159–187)
- `.btn-action` and all its sub-rules, `.btn-danger` and all its sub-rules (lines 292–348)

**Step 6: Verify**

```bash
cd frontend && npm run dev
```

Visit `/login`, `/register`, `/`, `/history`. All pages must look identical to before. Specifically check:
- Login and Register forms still render correctly
- Error message style is consistent on both auth and transform pages
- History page action buttons still have the ripple effect
- Open DevTools → confirm no "undefined" CSS variable warnings

```bash
cd frontend && npm run lint
```

Expected: no errors.

**Step 7: Commit**

```bash
git add frontend/src/components.css frontend/src/main.jsx \
        frontend/src/features/auth/auth.css \
        frontend/src/features/transform/transform.css \
        frontend/src/features/history/history.css
git commit -m "style: extract shared component layer into components.css"
```

---

## Task 3: Fix footer — `position: fixed` → `position: static`

**Files:**
- Modify: `frontend/src/components/Footer.css`

**Step 1: Change footer positioning**

In `frontend/src/components/Footer.css`, replace the `.footer` rule:

```css
/* Before */
.footer {
  position: fixed;
  bottom: 0;
  left: 0;
  right: 0;
  background: var(--bg-secondary);
  border-top: 1px solid var(--border);
  z-index: 999;
  padding: 0.75rem 0;
}

/* After */
.footer {
  background: var(--bg-secondary);
  border-top: 1px solid var(--border);
  padding: 0.75rem 0;
  margin-top: auto;
}
```

**Step 2: Verify**

```bash
cd frontend && npm run dev
```

Scroll to the bottom of the transform page and history page. Footer should now appear naturally below all content rather than floating over it. The bottom of the page content should no longer be hidden behind a fixed bar.

**Step 3: Commit**

```bash
git add frontend/src/components/Footer.css
git commit -m "fix: change footer from position fixed to static"
```

---

## Task 4: Create `PageLayout` component

**Files:**
- Create: `frontend/src/components/PageLayout.jsx`
- Create: `frontend/src/components/PageLayout.css`

**Step 1: Create `PageLayout.css`**

```css
/* =============================================================
   PageLayout — Max-width container with optional AdSense rail
   ============================================================= */

.page-layout {
  max-width: var(--page-max-width);
  margin: 0 auto;
  width: 100%;
  display: flex;
  align-items: flex-start;
}

.page-layout-content {
  flex: 1;
  min-width: 0; /* prevent flex child overflow */
}

/* ----- Ad rail (desktop right column) ----- */

.page-layout-ad-rail {
  width: var(--ad-rail-width);
  min-width: var(--ad-rail-width);
  padding: var(--space-16) var(--space-4) var(--space-4);
}

.ad-rail-sticky {
  position: sticky;
  top: 80px; /* clears fixed navbar */
}

.ad-slot {
  background: var(--bg-secondary);
  border: 1px solid var(--border);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.65rem;
  color: var(--text-secondary);
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.5;
}

.ad-slot-rectangle {
  width: 300px;
  height: 250px;
  margin-bottom: var(--space-4);
}

.ad-slot-halfpage {
  width: 300px;
  height: 600px;
}

/* ----- Leaderboard fallback (≤1024px) ----- */

.page-layout-leaderboard {
  display: none;
}

/* ----- Responsive ----- */

@media (max-width: 1024px) {
  .page-layout {
    max-width: 100%;
  }

  .page-layout-ad-rail {
    display: none;
  }

  .page-layout-leaderboard {
    display: flex;
    justify-content: center;
    padding: var(--space-4) 0;
    border-bottom: 1px solid var(--border);
  }

  .ad-slot-leaderboard {
    width: 728px;
    max-width: 100%;
    height: 90px;
  }
}
```

**Step 2: Create `PageLayout.jsx`**

```jsx
import './PageLayout.css';

/**
 * PageLayout — constrains page width and optionally renders
 * the right-rail AdSense column (desktop) and leaderboard (tablet).
 *
 * Props:
 *   showAd  — boolean, default false. Set true on the Transform page.
 *   children — page content
 */
export default function PageLayout({ children, showAd = false }) {
  return (
    <div className="page-layout">
      <div className="page-layout-content">
        {showAd && (
          <div className="page-layout-leaderboard">
            <div className="ad-slot ad-slot-leaderboard">
              {/* AdSense 728×90 — tablet fallback */}
            </div>
          </div>
        )}
        {children}
      </div>

      {showAd && (
        <aside className="page-layout-ad-rail">
          <div className="ad-rail-sticky">
            <div className="ad-slot ad-slot-rectangle">
              {/* AdSense 300×250 */}
            </div>
            <div className="ad-slot ad-slot-halfpage">
              {/* AdSense 300×600 — add script when traffic warrants */}
            </div>
          </div>
        </aside>
      )}
    </div>
  );
}
```

**Step 3: Verify the component exists (lint check)**

```bash
cd frontend && npm run lint
```

Expected: no errors.

**Step 4: Commit**

```bash
git add frontend/src/components/PageLayout.jsx frontend/src/components/PageLayout.css
git commit -m "feat: add PageLayout component with AdSense rail slot"
```

---

## Task 5: Wire up pages in `PageLayout`

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`
- Modify: `frontend/src/features/history/History.jsx`
- Modify: `frontend/src/features/auth/Login.jsx`
- Modify: `frontend/src/features/auth/Register.jsx`

**Step 1: Wrap Transform**

In `frontend/src/features/transform/Transform.jsx`:

Add the import at the top:
```jsx
import PageLayout from '../../components/PageLayout';
```

Wrap the return value:
```jsx
  return (
    <PageLayout showAd={true}>
      <div className="transform-container">
        {/* ... existing JSX unchanged ... */}
      </div>
    </PageLayout>
  );
```

**Step 2: Wrap History**

In `frontend/src/features/history/History.jsx`:

Add the import:
```jsx
import PageLayout from '../../components/PageLayout';
```

Wrap the loading state and the main return:
```jsx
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
        {/* ... existing JSX unchanged ... */}
      </div>
    </PageLayout>
  );
```

**Step 3: Wrap Login**

In `frontend/src/features/auth/Login.jsx`:

Add the import:
```jsx
import PageLayout from '../../components/PageLayout';
```

Wrap the return:
```jsx
  return (
    <PageLayout>
      <div className="auth-container">
        {/* ... existing JSX unchanged ... */}
      </div>
    </PageLayout>
  );
```

**Step 4: Wrap Register**

Same pattern as Login in `frontend/src/features/auth/Register.jsx`.

**Step 5: Verify**

```bash
cd frontend && npm run dev
```

Check each page:
- `/` (Transform): editor renders to the left, placeholder ad slots visible on the right at desktop width, leaderboard placeholder visible when browser is ≤1024px
- `/history`: no ad rail (showAd not set), layout full-width
- `/login` and `/register`: no ad rail, auth card centered as before

```bash
cd frontend && npm run lint
```

**Step 6: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx \
        frontend/src/features/history/History.jsx \
        frontend/src/features/auth/Login.jsx \
        frontend/src/features/auth/Register.jsx
git commit -m "feat: wrap all pages in PageLayout, enable ad rail on Transform"
```

---

## Task 6: Create `operationCategories.js`

**Files:**
- Create: `frontend/src/features/transform/operationCategories.js`

**Step 1: Create the static config**

```js
/**
 * Static mapping of category name → operation names.
 * Add new operations here when implementing them on the backend.
 * Order within each array controls display order in the sidebar.
 */
export const OPERATION_CATEGORIES = {
  Lines: [
    'remove_empty_lines',
    'remove_duplicate_lines',
    'sort_lines',
    'normalize_newlines',
  ],
  Text: [
    'find_replace',
    'filter_lines',
    'filter_contains',
    'trim_lines',
  ],
  Format: [
    // future: 'uppercase', 'lowercase', 'title_case'
  ],
  Encoding: [
    // future: 'base64_encode', 'base64_decode', 'url_encode'
  ],
};

/**
 * Fallback category for operations returned by the API
 * that are not listed in OPERATION_CATEGORIES.
 */
export const UNCATEGORIZED = 'Other';
```

**Step 2: Lint check**

```bash
cd frontend && npm run lint
```

**Step 3: Commit**

```bash
git add frontend/src/features/transform/operationCategories.js
git commit -m "feat: add static operation category config"
```

---

## Task 7: Sidebar redesign — collapsible categories + search

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Update Transform.jsx**

At the top of `Transform.jsx`, replace the existing import block and add the new imports and state. Add after the existing imports:

```jsx
import { OPERATION_CATEGORIES, UNCATEGORIZED } from './operationCategories';
```

Add two new state variables inside the `Transform` component (after the existing `const [viewMode, ...]`):

```jsx
  const [sidebarSearch, setSidebarSearch] = useState('');
  const [collapsedCategories, setCollapsedCategories] = useState(new Set());
```

Replace the `categorizeOperations` function with two new helpers:

```jsx
  // Build category groups from static config + live API operations.
  // Operations not in OPERATION_CATEGORIES go into UNCATEGORIZED.
  const buildCategoryGroups = (ops, search) => {
    const searchLower = search.trim().toLowerCase();

    // Assign each operation to its category
    const assigned = new Set();
    const groups = Object.entries(OPERATION_CATEGORIES).map(([category, opNames]) => {
      const catOps = ops
        .filter(op => opNames.includes(op.name))
        .filter(op => !searchLower || getOperationDisplay(op.name).toLowerCase().includes(searchLower));
      opNames.forEach(n => assigned.add(n));
      return { category, ops: catOps };
    });

    // Catch-all for operations added to backend but not yet in config
    const uncategorized = ops
      .filter(op => !assigned.has(op.name))
      .filter(op => !searchLower || getOperationDisplay(op.name).toLowerCase().includes(searchLower));
    if (uncategorized.length > 0) {
      groups.push({ category: UNCATEGORIZED, ops: uncategorized });
    }

    // When searching, hide empty categories; when not, show all (even empty future ones)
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
```

Add a `useEffect` to auto-expand the category of the selected operation (add after the existing `useEffect` that loads operations):

```jsx
  // Auto-expand the category containing the selected operation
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
```

Replace the entire sidebar JSX block (the `<div className="operations-sidebar">` and its contents) with:

```jsx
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
```

Remove the now-unused `categorizeOperations` function and `categorizedOps` variable from the component body.

**Step 2: Update `transform.css` for new sidebar elements**

Replace the existing `.operations-sidebar` width and add new rules. Find the `.operations-sidebar` rule and update its width:

```css
.operations-sidebar {
  width: var(--sidebar-width);   /* was 260px */
  min-width: var(--sidebar-width);
  /* ... rest of rule unchanged ... */
}
```

Update the `@media (max-width: 1200px)` breakpoint (was `width: 280px`):

```css
@media (max-width: 1200px) {
  .operations-sidebar {
    width: var(--sidebar-width);
  }
  /* ... rest unchanged ... */
}
```

Add new sidebar interaction styles after the existing `.operation-category` block:

```css
/* Sidebar search input */
.sidebar-search {
  padding: var(--space-4) var(--space-6);
  border-bottom: 1px solid var(--border);
}

.sidebar-search-input {
  width: 100%;
  padding: var(--space-2) var(--space-3);
  border: 1px solid var(--border);
  background: var(--bg-primary);
  font-size: 0.8rem;
  color: var(--text-primary);
  transition: border-color var(--transition-fast);
  border-radius: var(--radius-sm);
}

.sidebar-search-input:focus {
  outline: none;
  border-color: var(--accent);
}

/* Category toggle button */
.category-toggle {
  width: 100%;
  display: flex;
  align-items: center;
  gap: var(--space-2);
  padding: var(--space-2) var(--space-4) var(--space-2) var(--space-6);
  background: transparent;
  border: none;
  cursor: pointer;
  font-size: 0.65rem;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  opacity: 0.6;
  transition: opacity var(--transition-fast);
  text-align: left;
}

.category-toggle:hover {
  opacity: 1;
  color: var(--text-primary);
}

.category-count {
  margin-left: auto;
  margin-right: var(--space-1);
}

.category-chevron {
  font-size: 0.7rem;
  transition: transform var(--transition-fast);
  display: inline-block;
}

.category-chevron.collapsed {
  transform: rotate(-90deg);
}
```

Remove the old `.operation-category h3` rule (replaced by `.category-toggle`):

```css
/* DELETE this block: */
.operation-category h3 {
  margin: 0 0 1rem 0;
  font-size: 0.65rem;
  font-weight: 600;
  color: var(--text-secondary);
  text-transform: uppercase;
  letter-spacing: 0.12em;
  padding: 0 0.5rem;
  opacity: 0.6;
}
```

**Step 3: Verify**

```bash
cd frontend && npm run dev
```

Check the Transform page sidebar:
- Filter input is visible at the top of the sidebar
- Typing in the filter input narrows the visible operations
- Category headers are clickable — clicking collapses/expands the section
- The chevron `▾` rotates when a category is collapsed
- Selecting an operation in a collapsed category auto-expands it
- Selecting an operation with the filter active keeps the filter in place

```bash
cd frontend && npm run lint
```

**Step 4: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx \
        frontend/src/features/transform/transform.css
git commit -m "feat: collapsible sidebar with search filter for operations"
```

---

## Task 8: Replace magic numbers with tokens across all CSS files

**Files:**
- Modify: `frontend/src/components/Navbar.css`
- Modify: `frontend/src/features/auth/auth.css`
- Modify: `frontend/src/features/transform/transform.css`
- Modify: `frontend/src/features/history/history.css`

This task replaces hardcoded values with the tokens added in Task 1. Work through each file. The pattern is always the same — find the raw value, replace with the variable.

**Step 1: Update `Navbar.css`**

| Find | Replace with |
|------|-------------|
| `z-index: 1000` | `z-index: var(--z-navbar)` |
| `box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02)` | `box-shadow: var(--shadow-sm)` |
| `transition: color 0.2s cubic-bezier(...)` | `transition: color var(--transition-fast)` |
| `transition: all 0.2s cubic-bezier(...)` (all occurrences) | `transition: all var(--transition-fast)` |
| `box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1)` | `box-shadow: var(--shadow-sm)` |

**Step 2: Update `auth.css`**

| Find | Replace with |
|------|-------------|
| `border: 1px solid var(--border)` on `.auth-card` | unchanged (already uses var) |
| `animation: fadeInUp 0.8s cubic-bezier(...)` | `animation: fadeInUp var(--transition-slow)` |
| `transition: all 0.3s cubic-bezier(...)` | `transition: all var(--transition-base)` |
| `transition: color 0.3s cubic-bezier(...)` | `transition: color var(--transition-base)` |
| `transition: width 0.3s cubic-bezier(...)` | `transition: width var(--transition-base)` |
| `transition: all 0.4s cubic-bezier(...)` | `transition: all var(--transition-slow)` |
| `padding: 5rem 4rem` on `.auth-card` | `padding: var(--space-16) var(--space-16)` |
| `padding: 4rem 2rem` on `.auth-container` | `padding: var(--space-16) var(--space-8)` |
| `margin-bottom: 4rem` on `.auth-subtitle` | `margin-bottom: var(--space-16)` |
| `margin-top: 4rem` on `.auth-footer` | `margin-top: var(--space-16)` |
| `padding-top: 2rem` on `.auth-footer` | `padding-top: var(--space-8)` |
| `gap: 2rem` on `.form-row` | `gap: var(--space-8)` |

**Step 3: Update `transform.css`**

The highest-value replacements (there are many — focus on the repeated patterns):

| Find | Replace with |
|------|-------------|
| `transition: all 0.2s cubic-bezier(...)` (all) | `transition: all var(--transition-fast)` |
| `transition: all 0.15s cubic-bezier(...)` | `transition: all var(--transition-fast)` |
| `transition: all 0.3s cubic-bezier(...)` | `transition: all var(--transition-base)` |
| `transition: all 0.4s cubic-bezier(...)` | `transition: all var(--transition-slow)` |
| `border-radius: 4px` | `border-radius: var(--radius-sm)` |
| `border-radius: 8px` | `border-radius: var(--radius-md)` |
| `box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3)` on modal | `box-shadow: var(--shadow-lg)` |
| `box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05)` | `box-shadow: var(--shadow-sm)` |
| `padding: 2rem 3rem` | `padding: var(--space-8) var(--space-12)` |
| `padding: 2.5rem 3rem` | `padding: var(--space-8) var(--space-12)` |
| `gap: 0.75rem` | `gap: var(--space-3)` |
| `gap: 2.5rem` | no token (custom) — leave as-is |

**Step 4: Update `history.css`**

| Find | Replace with |
|------|-------------|
| `transition: all 0.4s cubic-bezier(...)` (all) | `transition: all var(--transition-slow)` |
| `transition: all 0.3s cubic-bezier(...)` (all) | `transition: all var(--transition-base)` |
| `border-radius: 8px` on `.modal-content` | already removed in Task 2 |
| `max-width: 1600px` | `max-width: var(--page-max-width)` |
| `padding: 8rem 4rem 4rem` | `padding: calc(var(--space-16) * 2) var(--space-16) var(--space-16)` |
| `gap: 6rem` on `.history-content` | leave as-is (no token for this) |
| `padding: 4rem` on `.history-detail` | `padding: var(--space-16)` |

**Step 5: Verify**

```bash
cd frontend && npm run dev
```

Visit all pages at both desktop (>1200px) and narrow (900px) widths. No visual changes expected — this is a refactor, not a redesign. Specifically confirm:
- Transition timing feels the same as before
- Border-radius corners are identical
- Shadow on modal is unchanged

```bash
cd frontend && npm run lint
```

**Step 6: Commit**

```bash
git add frontend/src/components/Navbar.css \
        frontend/src/features/auth/auth.css \
        frontend/src/features/transform/transform.css \
        frontend/src/features/history/history.css
git commit -m "style: replace magic numbers with design tokens across all CSS files"
```

---

## Completion Checklist

- [ ] `index.css` `:root` has spacing, z-index, shadow, transition, layout, and radius token groups
- [ ] `--success` is distinct from `--accent`
- [ ] `App.css` uses `var(--accent)` for `.loading`
- [ ] `components.css` exists and is imported in `main.jsx`
- [ ] No button, modal, error message, or form primitive is defined in more than one CSS file
- [ ] Footer no longer uses `position: fixed`
- [ ] `PageLayout` renders the 300×250 and 300×600 ad slot placeholders on the Transform page
- [ ] At ≤1024px the ad rail hides and the 728×90 leaderboard slot appears
- [ ] `operationCategories.js` exists with `OPERATION_CATEGORIES` and `UNCATEGORIZED`
- [ ] Sidebar has a working search filter
- [ ] Sidebar categories collapse and expand on click
- [ ] Selecting an operation auto-expands its category
- [ ] Operations not in `OPERATION_CATEGORIES` appear under "Other" automatically
- [ ] `npm run lint` passes with zero errors
