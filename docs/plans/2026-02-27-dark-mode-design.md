# Dark Mode — Design Doc

**Date:** 2026-02-27
**Status:** Approved

## Overview

Add a dark mode toggle to PTT. Defaults to the user's OS preference (`prefers-color-scheme`). Manual override persists in `localStorage`. The toggle lives in the Navbar (sun/moon icon).

---

## Approach

`html[data-theme="dark"]` attribute on `<html>` drives the entire theme via CSS custom property overrides. No context, no prop-drilling — CSS does all the work. JS is ~15 lines.

---

## CSS Palette — `frontend/src/index.css`

Add below the existing `:root` block:

```css
html[data-theme="dark"] {
  --bg-primary:     #1a1d1f;
  --bg-secondary:   #242729;
  --text-primary:   #f0eee9;
  --text-secondary: #b8b4ae;
  --accent:         #6fa090;
  --accent-hover:   #7db0a0;
  --border:         rgba(240, 238, 233, 0.12);
  --border-hover:   rgba(240, 238, 233, 0.25);
  --shadow-sm: 0 1px 3px rgba(0, 0, 0, 0.30);
  --shadow-md: 0 4px 12px rgba(0, 0, 0, 0.50);
  --shadow-lg: 0 20px 60px rgba(0, 0, 0, 0.70);
}
```

The palette inverts naturally: `--charcoal` (`#1a1d1f`) and `--cream` (`#f0eee9`) already exist at opposite ends of the current light palette. `--danger` and `--success` are visible on both backgrounds — no change needed.

---

## JS Initialization — `frontend/src/App.jsx`

One `useEffect` on mount, no deps:

```js
useEffect(() => {
  const saved = localStorage.getItem('theme');
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = saved ?? (prefersDark ? 'dark' : 'light');

  const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
  const handleChange = (e) => {
    if (!localStorage.getItem('theme')) {
      document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    }
  };
  mediaQuery.addEventListener('change', handleChange);
  return () => mediaQuery.removeEventListener('change', handleChange);
}, []);
```

The `change` listener only auto-applies OS changes when the user has no manual override stored.

---

## Toggle — `frontend/src/components/Navbar.jsx`

```jsx
const [isDark, setIsDark] = useState(
  document.documentElement.dataset.theme === 'dark'
);

const toggleTheme = () => {
  const next = isDark ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  localStorage.setItem('theme', next);
  setIsDark(!isDark);
};
```

Button: `☀` in dark mode (click → go light), `☾` in light mode (click → go dark). Class: `.btn-theme-toggle`. Placed on the right side of the navbar, next to the auth links.

---

## Styles — `frontend/src/components/Navbar.css`

```css
.btn-theme-toggle {
  background: none;
  border: none;
  cursor: pointer;
  font-size: 1.1rem;
  color: var(--text-primary);
  padding: var(--space-2);
  border-radius: var(--radius-sm);
  transition: opacity var(--transition-fast);
  line-height: 1;
}

.btn-theme-toggle:hover {
  opacity: 0.7;
}
```

---

## Files Changed

| File | Change |
|---|---|
| `frontend/src/index.css` | Add `html[data-theme="dark"]` block |
| `frontend/src/App.jsx` | Add theme init `useEffect` |
| `frontend/src/components/Navbar.jsx` | Add `isDark` state + toggle button |
| `frontend/src/components/Navbar.css` | Add `.btn-theme-toggle` styles |

No backend changes. No new files.
