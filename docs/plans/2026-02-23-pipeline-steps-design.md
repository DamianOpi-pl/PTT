# Pipeline Steps View — Design Doc

**Date:** 2026-02-23
**Status:** Approved

## Goal

Replace the two-state Before/After toggle with a linear pipeline of numbered steps: `#start`, `#1`, `#2`, `#3`… Each step stores its own text, is always editable, and each Transform call chains from the current step to produce the next.

---

## State Model

Remove `inputText`, `outputText`, `viewMode`. Replace with:

```js
const [steps, setSteps] = useState([{ text: '' }]);
const [activeStep, setActiveStep] = useState(0);
```

- `steps[0]` is always `#start`
- `steps[i]` for `i >= 1` is `#i`
- `steps[activeStep].text` is the content shown in the textarea (always editable)

**Current text** (for stats, API call, display) = `steps[activeStep].text`

---

## Behaviors

### Text edit
```
update steps[activeStep].text
truncate steps array to steps[0..activeStep]   ← delete everything after
```

### Transform
```
call API with steps[activeStep].text + selectedOperation + parameters
append { text: result.output_text } to steps
set activeStep = steps.length  (the new last step)
```

### Tab click
```
set activeStep = clicked index
```
No data mutation — text for each step is already stored.

### History save
- `input_text` = `steps[0].text`
- `output_text` = `steps[activeStep].text`
- `statistics` = from last transform call

---

## UI Layout

### Text header row
```
[ #start ][ #1 ][ #2 ][ #3 ]        [Copy] [↓]
──────────────────────────────────────────────
│ textarea (always editable)                 │
──────────────────────────────────────────────
12 lines · 84 words · 512 chars
```

- **Step tabs** replace the Before/After toggle (left side of header)
- Active tab: charcoal fill + cream text
- Inactive tabs: bordered, full opacity (no disabled state for accessible past steps)
- Tabs scroll horizontally if the count grows large
- **Copy** and **Download** buttons (right side of header) — always visible, operate on `steps[activeStep].text`
- **Stats line** moves below the textarea as a subtle footer

### Controls area (below textarea)
- Parameters panel (unchanged)
- Transform button (unchanged, disabled when `steps[activeStep].text.trim()` is empty)
- Save to History (unchanged, authenticated users only)
- **Remove** the current action-bar section entirely (Copy/Download/stats moved up)

---

## CSS Changes

| Old | New |
|-----|-----|
| `.view-toggle` | `.step-tabs` |
| `.toggle-btn` | `.step-tab` |
| `.toggle-btn.active` | `.step-tab.active` |
| `.text-count` (in header) | removed from header, add `.text-stats-footer` below textarea |
| `.action-bar` | removed |

New rules needed: `.step-tabs` (flex, scrollable), `.step-tab` (tab button), `.text-header-actions` (Copy + Download cluster), `.text-stats-footer` (small stats below textarea).

---

## Files

- `frontend/src/features/transform/Transform.jsx` — state + logic rewrite
- `frontend/src/features/transform/transform.css` — tab bar + stats footer styles

No backend changes. No new components.
