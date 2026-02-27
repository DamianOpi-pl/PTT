# Transform Improvements Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Improve the PTT text transformer with bug fixes, 13 new operations, and UX features (live preview, drag-and-drop, toast notifications, keyboard shortcut, clear button).

**Architecture:** Three independent layers executed in order. Layer 1 fixes existing bugs and adds UX polish with no backend changes. Layer 2 adds 13 new backend operations using the existing `BaseOperation` + `@registry.register` pattern, each in its own file. Layer 3 adds client-side live preview for simple ops and drag-and-drop file upload.

**Tech Stack:** Python 3.13, Django 5.0, React 18, Vite. Backend tests use Django's `TestCase`. Run tests with `python manage.py test` from `backend/`.

---

## Layer 1 — Bug Fixes & UX Polish

### Task 1: Fix operation name mismatches in frontend

**Files:**
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Fix `operationCategories.js`**

Change `'remove_duplicate_lines'` → `'remove_duplicates'` in the Lines array:

```js
// frontend/src/features/transform/operationCategories.js
export const OPERATION_CATEGORIES = {
  Lines: [
    'remove_empty_lines',
    'remove_duplicates',       // was: 'remove_duplicate_lines'
    'sort_lines',
    'normalize_newlines',
  ],
  // ...rest unchanged
};
```

**Step 2: Fix `displayMap` in Transform.jsx**

Two fixes — wrong key for remove_duplicates, wrong key for trim_lines:

```js
const getOperationDisplay = (opName) => {
  const displayMap = {
    'remove_empty_lines': 'REMOVE EMPTY',
    'remove_duplicates': 'REMOVE DUPLICATES',   // was: 'remove_duplicate_lines'
    'sort_lines': 'SORT LINES',
    'reverse_lines': 'REVERSE ORDER',
    'number_lines': 'ADD NUMBERS',
    'find_replace': 'FIND & REPLACE',
    'filter_lines': 'FILTER KEYWORDS',
    'filter_contains': 'ROW FILTER',
    'trim_lines': 'TRIM SPACES',                // was: 'trim_whitespace'
    'uppercase': 'UPPERCASE',
    'lowercase': 'LOWERCASE',
    'title_case': 'TITLE CASE',
  };
  return displayMap[opName] || opName.replace(/_/g, ' ').toUpperCase();
};
```

**Step 3: Start the dev server and verify**

```bash
cd frontend && npm run dev
```

Open http://localhost:5173. In the sidebar, the "Lines" category should show "REMOVE DUPLICATES" and "TRIM SPACES" correctly (no longer in "Other").

**Step 4: Commit**

```bash
git add frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "fix: align frontend op names with backend (remove_duplicates, trim_lines)"
```

---

### Task 2: Replace alert() with Toast notifications

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Add toast state and helper in Transform.jsx**

Add after the existing state declarations (after line with `const [collapsedCategories...]`):

```js
const [toast, setToast] = useState(null);

const showToast = (message) => {
  setToast(message);
  setTimeout(() => setToast(null), 2000);
};
```

**Step 2: Replace alert() calls**

Find `alert('Copied to clipboard!');` and replace with `showToast('Copied to clipboard');`

Find `alert('Saved to history!');` and replace with `showToast('Saved to history');`

**Step 3: Add Toast JSX**

Inside the `return (...)`, add immediately before `</PageLayout>`:

```jsx
{toast && (
  <div className="toast" role="status" aria-live="polite">
    {toast}
  </div>
)}
```

**Step 4: Add toast CSS in transform.css**

Append at the bottom of `transform.css`:

```css
/* Toast notification */
.toast {
  position: fixed;
  bottom: var(--space-8);
  right: var(--space-8);
  background: var(--charcoal);
  color: var(--cream);
  padding: var(--space-3) var(--space-6);
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.04em;
  border-radius: var(--radius-sm);
  z-index: 1000;
  animation: toastIn 0.2s ease-out;
  pointer-events: none;
}

@keyframes toastIn {
  from { opacity: 0; transform: translateY(8px); }
  to   { opacity: 1; transform: translateY(0); }
}
```

**Step 5: Test manually**

- Click "Copy" → small toast appears bottom-right, auto-dismisses after 2 seconds, no blocking dialog
- Save to History (when authenticated) → same behavior

**Step 6: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx \
        frontend/src/features/transform/transform.css
git commit -m "feat: replace alert() with non-blocking toast notifications"
```

---

### Task 3: Ctrl+Enter keyboard shortcut

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Add keydown handler to textarea**

Find the `<textarea>` element with `className="unified-text-area"` and add an `onKeyDown` prop:

```jsx
<textarea
  className="unified-text-area"
  value={currentText}
  onChange={(e) => handleTextChange(e.target.value)}
  onKeyDown={(e) => {
    if (e.ctrlKey && e.key === 'Enter' && !loading && selectedOperation && hasText) {
      e.preventDefault();
      handleTransform();
    }
  }}
  placeholder={activeStep === 0 ? 'Paste or type your text here...' : ''}
/>
```

**Step 2: Test manually**

Paste text into the textarea, press Ctrl+Enter → transformation executes, new step tab appears. No effect when textarea is empty or no operation selected.

**Step 3: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx
git commit -m "feat: add Ctrl+Enter keyboard shortcut to trigger transform"
```

---

## Layer 2 — New Operations

> Each task below adds one backend operation. The pattern is always: write test → run (fails) → implement → run (passes) → register → commit.

### Task 4: Create test infrastructure

**Files:**
- Create: `backend/apps/transformer/tests/__init__.py`
- Create: `backend/apps/transformer/tests/test_operations.py`

**Step 1: Create test directory**

```bash
mkdir -p backend/apps/transformer/tests
touch backend/apps/transformer/tests/__init__.py
```

**Step 2: Create test base file with first smoke test**

```python
# backend/apps/transformer/tests/test_operations.py
"""
Tests for transformer operations.
Run: python manage.py test apps.transformer.tests
"""
from django.test import TestCase
from apps.transformer.operations import (
    RemoveDuplicatesOperation,
    RemoveEmptyLinesOperation,
    TrimLinesOperation,
    SortLinesOperation,
)


class RemoveDuplicatesOperationTest(TestCase):
    def test_removes_duplicates(self):
        op = RemoveDuplicatesOperation()
        result = op.execute("apple\nbanana\napple\ncherry\nbanana")
        self.assertEqual(result, "apple\nbanana\ncherry")

    def test_empty_input(self):
        op = RemoveDuplicatesOperation()
        self.assertEqual(op.execute(""), "")

    def test_case_insensitive(self):
        op = RemoveDuplicatesOperation(parameters={'case_insensitive': True})
        result = op.execute("Apple\napple\nBANANA")
        self.assertEqual(result, "Apple\nBANANA")


class RemoveEmptyLinesTest(TestCase):
    def test_removes_empty_lines(self):
        from apps.transformer.operations import RemoveEmptyLinesOperation
        op = RemoveEmptyLinesOperation()
        result = op.execute("line1\n\nline2\n\n\nline3")
        self.assertEqual(result, "line1\nline2\nline3")
```

**Step 3: Run tests (should pass — these are existing ops)**

```bash
cd backend && python manage.py test apps.transformer.tests
```

Expected: `OK` with 4 tests passing.

**Step 4: Commit**

```bash
git add backend/apps/transformer/tests/
git commit -m "test: create transformer test infrastructure with smoke tests"
```

---

### Task 5: Add uppercase, lowercase, title_case, sentence_case operations

**Files:**
- Create: `backend/apps/transformer/operations/uppercase.py`
- Create: `backend/apps/transformer/operations/lowercase.py`
- Create: `backend/apps/transformer/operations/title_case.py`
- Create: `backend/apps/transformer/operations/sentence_case.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`

**Step 1: Write failing tests**

Add to `test_operations.py`:

```python
class UppercaseOperationTest(TestCase):
    def test_uppercase(self):
        from apps.transformer.operations.uppercase import UppercaseOperation
        op = UppercaseOperation()
        self.assertEqual(op.execute("hello world"), "HELLO WORLD")

    def test_empty(self):
        from apps.transformer.operations.uppercase import UppercaseOperation
        self.assertEqual(UppercaseOperation().execute(""), "")


class LowercaseOperationTest(TestCase):
    def test_lowercase(self):
        from apps.transformer.operations.lowercase import LowercaseOperation
        op = LowercaseOperation()
        self.assertEqual(op.execute("HELLO World"), "hello world")


class TitleCaseOperationTest(TestCase):
    def test_title_case(self):
        from apps.transformer.operations.title_case import TitleCaseOperation
        op = TitleCaseOperation()
        self.assertEqual(op.execute("hello world\nfoo bar"), "Hello World\nFoo Bar")


class SentenceCaseOperationTest(TestCase):
    def test_sentence_case(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        op = SentenceCaseOperation()
        result = op.execute("hello world. foo bar! baz qux?")
        self.assertEqual(result, "Hello world. Foo bar! Baz qux?")

    def test_empty(self):
        from apps.transformer.operations.sentence_case import SentenceCaseOperation
        self.assertEqual(SentenceCaseOperation().execute(""), "")
```

**Step 2: Run — verify they fail**

```bash
cd backend && python manage.py test apps.transformer.tests.test_operations.UppercaseOperationTest -v 2
```

Expected: `ImportError: cannot import name 'UppercaseOperation'`

**Step 3: Implement the four operations**

```python
# backend/apps/transformer/operations/uppercase.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class UppercaseOperation(BaseOperation):
    name = "uppercase"
    description = "Convert all text to uppercase"

    def execute(self, text: str) -> str:
        return text.upper()
```

```python
# backend/apps/transformer/operations/lowercase.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class LowercaseOperation(BaseOperation):
    name = "lowercase"
    description = "Convert all text to lowercase"

    def execute(self, text: str) -> str:
        return text.lower()
```

```python
# backend/apps/transformer/operations/title_case.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class TitleCaseOperation(BaseOperation):
    name = "title_case"
    description = "Capitalize the first letter of each word"

    def execute(self, text: str) -> str:
        return text.title()
```

```python
# backend/apps/transformer/operations/sentence_case.py
import re
from ..base import BaseOperation
from ..registry import registry

@registry.register
class SentenceCaseOperation(BaseOperation):
    name = "sentence_case"
    description = "Capitalize the first letter of each sentence"

    def execute(self, text: str) -> str:
        if not text:
            return text
        # Lowercase everything first, then capitalize after sentence-ending punctuation
        lowered = text.lower()
        result = re.sub(
            r'(^|(?<=[.!?])\s+)([a-z])',
            lambda m: m.group(1) + m.group(2).upper(),
            lowered
        )
        return result
```

**Step 4: Register in `__init__.py`**

Add to `backend/apps/transformer/operations/__init__.py`:

```python
from .uppercase import UppercaseOperation
from .lowercase import LowercaseOperation
from .title_case import TitleCaseOperation
from .sentence_case import SentenceCaseOperation
```

Also add to `__all__`:
```python
'UppercaseOperation',
'LowercaseOperation',
'TitleCaseOperation',
'SentenceCaseOperation',
```

**Step 5: Run tests — verify they pass**

```bash
cd backend && python manage.py test apps.transformer.tests
```

Expected: All tests pass.

**Step 6: Update frontend categories and display names**

In `frontend/src/features/transform/operationCategories.js`, populate Format:

```js
Format: [
  'uppercase',
  'lowercase',
  'title_case',
  'sentence_case',
],
```

In `Transform.jsx` `getOperationDisplay`, add:

```js
'sentence_case': 'SENTENCE CASE',
```

(The others — `uppercase`, `lowercase`, `title_case` — are already in the displayMap.)

In `getOperationInstruction`, add:

```js
'uppercase': 'Paste text to convert all letters to uppercase',
'lowercase': 'Paste text to convert all letters to lowercase',
'title_case': 'Paste text to capitalize the first letter of each word',
'sentence_case': 'Paste text to capitalize the first letter of each sentence',
```

**Step 7: Commit**

```bash
git add backend/apps/transformer/operations/uppercase.py \
        backend/apps/transformer/operations/lowercase.py \
        backend/apps/transformer/operations/title_case.py \
        backend/apps/transformer/operations/sentence_case.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add uppercase, lowercase, title_case, sentence_case operations"
```

---

### Task 6: Add reverse_lines and shuffle_lines operations

**Files:**
- Create: `backend/apps/transformer/operations/reverse_lines.py`
- Create: `backend/apps/transformer/operations/shuffle_lines.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Write failing tests**

```python
class ReverseLinesOperationTest(TestCase):
    def test_reverses_lines(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        op = ReverseLinesOperation()
        result = op.execute("a\nb\nc")
        self.assertEqual(result, "c\nb\na")

    def test_single_line(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        self.assertEqual(ReverseLinesOperation().execute("only"), "only")

    def test_empty(self):
        from apps.transformer.operations.reverse_lines import ReverseLinesOperation
        self.assertEqual(ReverseLinesOperation().execute(""), "")


class ShuffleLinesOperationTest(TestCase):
    def test_shuffle_preserves_lines(self):
        from apps.transformer.operations.shuffle_lines import ShuffleLinesOperation
        text = "a\nb\nc\nd\ne"
        op = ShuffleLinesOperation(parameters={'seed': 42})
        result = op.execute(text)
        self.assertEqual(sorted(result.splitlines()), sorted(text.splitlines()))

    def test_reproducible_with_seed(self):
        from apps.transformer.operations.shuffle_lines import ShuffleLinesOperation
        text = "a\nb\nc\nd\ne"
        op1 = ShuffleLinesOperation(parameters={'seed': 42})
        op2 = ShuffleLinesOperation(parameters={'seed': 42})
        self.assertEqual(op1.execute(text), op2.execute(text))
```

**Step 2: Run — verify they fail**

```bash
cd backend && python manage.py test apps.transformer.tests.test_operations.ReverseLinesOperationTest
```

**Step 3: Implement**

```python
# backend/apps/transformer/operations/reverse_lines.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class ReverseLinesOperation(BaseOperation):
    name = "reverse_lines"
    description = "Reverse the order of lines"

    def execute(self, text: str) -> str:
        if not text:
            return text
        return '\n'.join(reversed(text.splitlines()))
```

```python
# backend/apps/transformer/operations/shuffle_lines.py
import random
from ..base import BaseOperation
from ..registry import registry

@registry.register
class ShuffleLinesOperation(BaseOperation):
    name = "shuffle_lines"
    description = "Shuffle lines in random order"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'seed',
                'type': 'string',
                'default': '',
                'description': 'Optional seed for reproducible shuffle (leave empty for random)'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        lines = text.splitlines()
        seed_val = self.parameters.get('seed', '')
        rng = random.Random(seed_val if seed_val else None)
        rng.shuffle(lines)
        return '\n'.join(lines)
```

**Step 4: Register and update frontend** (same pattern as Task 5)

In `__init__.py`, add imports and `__all__` entries.

In `operationCategories.js`, add to Lines:

```js
Lines: [
  'remove_empty_lines',
  'remove_duplicates',
  'sort_lines',
  'normalize_newlines',
  'reverse_lines',
  'shuffle_lines',
],
```

In `Transform.jsx` displayMap, add:

```js
'reverse_lines': 'REVERSE ORDER',
'shuffle_lines': 'SHUFFLE LINES',
```

In `getOperationInstruction`, add:

```js
'reverse_lines': 'Paste text to reverse the order of lines',
'shuffle_lines': 'Paste text to shuffle lines into random order',
```

**Step 5: Run all tests**

```bash
cd backend && python manage.py test apps.transformer.tests
```

**Step 6: Commit**

```bash
git add backend/apps/transformer/operations/reverse_lines.py \
        backend/apps/transformer/operations/shuffle_lines.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add reverse_lines and shuffle_lines operations"
```

---

### Task 7: Add join_lines and split_into_lines operations

**Files:**
- Create: `backend/apps/transformer/operations/join_lines.py`
- Create: `backend/apps/transformer/operations/split_into_lines.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Write failing tests**

```python
class JoinLinesOperationTest(TestCase):
    def test_join_with_comma(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        op = JoinLinesOperation(parameters={'delimiter': ', '})
        self.assertEqual(op.execute("a\nb\nc"), "a, b, c")

    def test_join_default_delimiter(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        op = JoinLinesOperation()
        self.assertEqual(op.execute("a\nb\nc"), "a, b, c")

    def test_empty(self):
        from apps.transformer.operations.join_lines import JoinLinesOperation
        self.assertEqual(JoinLinesOperation().execute(""), "")


class SplitIntoLinesOperationTest(TestCase):
    def test_split_by_comma(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ','})
        self.assertEqual(op.execute("a,b,c"), "a\nb\nc")

    def test_trim_items(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ',', 'trim_items': True})
        self.assertEqual(op.execute("a , b , c"), "a\nb\nc")

    def test_no_trim(self):
        from apps.transformer.operations.split_into_lines import SplitIntoLinesOperation
        op = SplitIntoLinesOperation(parameters={'delimiter': ',', 'trim_items': False})
        self.assertEqual(op.execute("a , b"), "a \n b")
```

**Step 2: Implement**

```python
# backend/apps/transformer/operations/join_lines.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class JoinLinesOperation(BaseOperation):
    name = "join_lines"
    description = "Join all lines into a single line with a delimiter"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'delimiter',
                'type': 'string',
                'default': ', ',
                'description': 'Delimiter to join lines with'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        delimiter = self.parameters.get('delimiter', ', ')
        return delimiter.join(text.splitlines())
```

```python
# backend/apps/transformer/operations/split_into_lines.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class SplitIntoLinesOperation(BaseOperation):
    name = "split_into_lines"
    description = "Split text by a delimiter into separate lines"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'delimiter',
                'type': 'string',
                'default': ',',
                'description': 'Delimiter to split on'
            },
            {
                'name': 'trim_items',
                'type': 'boolean',
                'default': True,
                'description': 'Trim whitespace from each resulting item'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        delimiter = self.parameters.get('delimiter', ',')
        trim_items = self.parameters.get('trim_items', True)
        parts = text.split(delimiter)
        if trim_items:
            parts = [p.strip() for p in parts]
        return '\n'.join(parts)
```

**Step 3: Register and update frontend**

In `operationCategories.js` Lines, add `'join_lines'` and `'split_into_lines'`.

In `Transform.jsx` displayMap:

```js
'join_lines': 'JOIN LINES',
'split_into_lines': 'SPLIT TO LINES',
```

In `getOperationInstruction`:

```js
'join_lines': 'Paste multi-line text to join all lines into one (with delimiter)',
'split_into_lines': 'Paste text with a delimiter to split it into separate lines',
```

**Step 4: Run all tests**

```bash
cd backend && python manage.py test apps.transformer.tests
```

**Step 5: Commit**

```bash
git add backend/apps/transformer/operations/join_lines.py \
        backend/apps/transformer/operations/split_into_lines.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add join_lines and split_into_lines operations"
```

---

### Task 8: Add add_prefix_suffix operation

**Files:**
- Create: `backend/apps/transformer/operations/add_prefix_suffix.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Write failing tests**

```python
class AddPrefixSuffixOperationTest(TestCase):
    def test_add_prefix(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'prefix': '- '})
        self.assertEqual(op.execute("apple\nbanana"), "- apple\n- banana")

    def test_add_suffix(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'suffix': ';'})
        self.assertEqual(op.execute("apple\nbanana"), "apple;\nbanana;")

    def test_add_both(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        op = AddPrefixSuffixOperation(parameters={'prefix': '"', 'suffix': '"'})
        self.assertEqual(op.execute("apple\nbanana"), '"apple"\n"banana"')

    def test_empty_input(self):
        from apps.transformer.operations.add_prefix_suffix import AddPrefixSuffixOperation
        self.assertEqual(AddPrefixSuffixOperation().execute(""), "")
```

**Step 2: Implement**

```python
# backend/apps/transformer/operations/add_prefix_suffix.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class AddPrefixSuffixOperation(BaseOperation):
    name = "add_prefix_suffix"
    description = "Add prefix and/or suffix to each line"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'prefix',
                'type': 'string',
                'default': '',
                'description': 'Text to add before each line'
            },
            {
                'name': 'suffix',
                'type': 'string',
                'default': '',
                'description': 'Text to add after each line'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        prefix = self.parameters.get('prefix', '')
        suffix = self.parameters.get('suffix', '')
        return '\n'.join(f"{prefix}{line}{suffix}" for line in text.splitlines())
```

**Step 3: Register and update frontend**

In `operationCategories.js`, add `'add_prefix_suffix'` to the Text category:

```js
Text: [
  'find_replace',
  'filter_lines',
  'filter_contains',
  'trim_lines',
  'add_prefix_suffix',
],
```

In `Transform.jsx` displayMap: `'add_prefix_suffix': 'PREFIX / SUFFIX'`

In `getOperationInstruction`: `'add_prefix_suffix': 'Paste text and specify a prefix or suffix to add to each line'`

**Step 4: Run all tests, commit**

```bash
cd backend && python manage.py test apps.transformer.tests
git add backend/apps/transformer/operations/add_prefix_suffix.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add add_prefix_suffix operation"
```

---

### Task 9: Add base64_encode and base64_decode operations

**Files:**
- Create: `backend/apps/transformer/operations/base64_encode.py`
- Create: `backend/apps/transformer/operations/base64_decode.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Write failing tests**

```python
class Base64EncodeOperationTest(TestCase):
    def test_encode(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        op = Base64EncodeOperation()
        self.assertEqual(op.execute("hello"), "aGVsbG8=")

    def test_empty(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        self.assertEqual(Base64EncodeOperation().execute(""), "")

    def test_roundtrip(self):
        from apps.transformer.operations.base64_encode import Base64EncodeOperation
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        original = "hello world\nfoo bar"
        encoded = Base64EncodeOperation().execute(original)
        decoded = Base64DecodeOperation().execute(encoded)
        self.assertEqual(decoded, original)


class Base64DecodeOperationTest(TestCase):
    def test_decode(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        op = Base64DecodeOperation()
        self.assertEqual(op.execute("aGVsbG8="), "hello")

    def test_invalid_input_returns_error_message(self):
        from apps.transformer.operations.base64_decode import Base64DecodeOperation
        op = Base64DecodeOperation()
        result = op.execute("not valid base64!!!")
        self.assertIn("Error", result)
```

**Step 2: Implement**

```python
# backend/apps/transformer/operations/base64_encode.py
import base64
from ..base import BaseOperation
from ..registry import registry

@registry.register
class Base64EncodeOperation(BaseOperation):
    name = "base64_encode"
    description = "Encode text to Base64"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'url_safe',
                'type': 'boolean',
                'default': False,
                'description': 'Use URL-safe Base64 alphabet (replaces +/ with -_)'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        url_safe = self.parameters.get('url_safe', False)
        encoded_bytes = text.encode('utf-8')
        if url_safe:
            return base64.urlsafe_b64encode(encoded_bytes).decode('ascii')
        return base64.b64encode(encoded_bytes).decode('ascii')
```

```python
# backend/apps/transformer/operations/base64_decode.py
import base64
from ..base import BaseOperation
from ..registry import registry

@registry.register
class Base64DecodeOperation(BaseOperation):
    name = "base64_decode"
    description = "Decode Base64 encoded text"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'url_safe',
                'type': 'boolean',
                'default': False,
                'description': 'Use URL-safe Base64 alphabet'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        url_safe = self.parameters.get('url_safe', False)
        try:
            stripped = text.strip()
            if url_safe:
                decoded_bytes = base64.urlsafe_b64decode(stripped + '==')
            else:
                decoded_bytes = base64.b64decode(stripped + '==')
            return decoded_bytes.decode('utf-8')
        except Exception as e:
            return f"Error decoding Base64: {str(e)}"
```

**Step 3: Register and update frontend**

In `operationCategories.js`, populate Encoding:

```js
Encoding: [
  'base64_encode',
  'base64_decode',
  'url_encode',
  'url_decode',
],
```

(url_encode and url_decode will be added in Task 10, just add placeholder here or do it in that task)

For now, add only the base64 ones:

```js
Encoding: [
  'base64_encode',
  'base64_decode',
],
```

In `Transform.jsx` displayMap:

```js
'base64_encode': 'BASE64 ENCODE',
'base64_decode': 'BASE64 DECODE',
```

In `getOperationInstruction`:

```js
'base64_encode': 'Paste text to convert it to Base64 encoding',
'base64_decode': 'Paste Base64 encoded text to decode it back to plain text',
```

**Step 4: Run all tests, commit**

```bash
cd backend && python manage.py test apps.transformer.tests
git add backend/apps/transformer/operations/base64_encode.py \
        backend/apps/transformer/operations/base64_decode.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add base64_encode and base64_decode operations"
```

---

### Task 10: Add url_encode and url_decode operations

**Files:**
- Create: `backend/apps/transformer/operations/url_encode.py`
- Create: `backend/apps/transformer/operations/url_decode.py`
- Modify: `backend/apps/transformer/operations/__init__.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`
- Modify: `frontend/src/features/transform/operationCategories.js`
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Write failing tests**

```python
class UrlEncodeOperationTest(TestCase):
    def test_encode_spaces(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        op = UrlEncodeOperation()
        self.assertEqual(op.execute("hello world"), "hello%20world")

    def test_encode_special_chars(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        op = UrlEncodeOperation()
        self.assertEqual(op.execute("foo=bar&baz=1"), "foo%3Dbar%26baz%3D1")

    def test_empty(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        self.assertEqual(UrlEncodeOperation().execute(""), "")


class UrlDecodeOperationTest(TestCase):
    def test_decode(self):
        from apps.transformer.operations.url_decode import UrlDecodeOperation
        op = UrlDecodeOperation()
        self.assertEqual(op.execute("hello%20world"), "hello world")

    def test_roundtrip(self):
        from apps.transformer.operations.url_encode import UrlEncodeOperation
        from apps.transformer.operations.url_decode import UrlDecodeOperation
        original = "hello world & foo=bar"
        encoded = UrlEncodeOperation().execute(original)
        decoded = UrlDecodeOperation().execute(encoded)
        self.assertEqual(decoded, original)
```

**Step 2: Implement**

```python
# backend/apps/transformer/operations/url_encode.py
from urllib.parse import quote
from ..base import BaseOperation
from ..registry import registry

@registry.register
class UrlEncodeOperation(BaseOperation):
    name = "url_encode"
    description = "URL-encode text (percent-encoding)"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'safe_chars',
                'type': 'string',
                'default': '',
                'description': 'Characters to leave unencoded (e.g. "/" or "/:@")'
            }
        ]

    def execute(self, text: str) -> str:
        if not text:
            return text
        safe = self.parameters.get('safe_chars', '')
        return quote(text, safe=safe)
```

```python
# backend/apps/transformer/operations/url_decode.py
from urllib.parse import unquote
from ..base import BaseOperation
from ..registry import registry

@registry.register
class UrlDecodeOperation(BaseOperation):
    name = "url_decode"
    description = "Decode URL-encoded (percent-encoded) text"

    def execute(self, text: str) -> str:
        if not text:
            return text
        return unquote(text)
```

**Step 3: Register and update frontend**

In `operationCategories.js` Encoding, add url ops (expand from Task 9):

```js
Encoding: [
  'base64_encode',
  'base64_decode',
  'url_encode',
  'url_decode',
],
```

In `Transform.jsx` displayMap:

```js
'url_encode': 'URL ENCODE',
'url_decode': 'URL DECODE',
```

In `getOperationInstruction`:

```js
'url_encode': 'Paste text to percent-encode it for safe use in URLs',
'url_decode': 'Paste URL-encoded text to decode it back to readable form',
```

**Step 4: Run all tests, commit**

```bash
cd backend && python manage.py test apps.transformer.tests
git add backend/apps/transformer/operations/url_encode.py \
        backend/apps/transformer/operations/url_decode.py \
        backend/apps/transformer/operations/__init__.py \
        backend/apps/transformer/tests/test_operations.py \
        frontend/src/features/transform/operationCategories.js \
        frontend/src/features/transform/Transform.jsx
git commit -m "feat: add url_encode and url_decode operations"
```

---

## Layer 3 — UX Features

### Task 11: Client-side live preview

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Add client-side operation map**

Add this constant just above the `Transform` function declaration:

```js
// Client-side implementations of simple stateless operations
const CLIENT_SIDE_OPS = {
  uppercase: (text) => text.toUpperCase(),
  lowercase: (text) => text.toLowerCase(),
  title_case: (text) => text.replace(/\b\w/g, c => c.toUpperCase()),
  sentence_case: (text) => text.toLowerCase().replace(/(^|(?<=[.!?])\s+)([a-z])/g,
    (_, pre, ch) => pre + ch.toUpperCase()),
  remove_empty_lines: (text) => text.split('\n').filter(l => l.trim()).join('\n'),
  trim_lines: (text) => text.split('\n').map(l => l.trim()).join('\n'),
  remove_duplicates: (text) => [...new Set(text.split('\n'))].join('\n'),
  reverse_lines: (text) => text.split('\n').reverse().join('\n'),
};
```

**Note:** `sentence_case` uses a lookbehind — supported in all modern browsers (Chrome 62+, Firefox 78+, Safari 16.4+). If you need to support older browsers, replace with a sequential regex approach.

**Step 2: Add preview state and debounced computation**

Add after existing state declarations:

```js
const [previewText, setPreviewText] = useState(null);
```

Add a `useEffect` for debounced live preview (after the existing `useEffect` blocks):

```js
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
```

**Step 3: Show preview in textarea**

Update the textarea `value` prop:

```jsx
<textarea
  className={`unified-text-area${previewText !== null && previewText !== currentText ? ' preview-active' : ''}`}
  value={previewText !== null ? previewText : currentText}
  onChange={(e) => {
    setPreviewText(null);
    handleTextChange(e.target.value);
  }}
  onKeyDown={...}  // unchanged
  placeholder={...}
/>
```

Also add a preview badge just before the textarea:

```jsx
{previewText !== null && previewText !== currentText && (
  <div className="preview-badge">PREVIEW</div>
)}
```

**Step 4: Add preview CSS**

Append to `transform.css`:

```css
/* Live preview */
.preview-badge {
  font-size: 0.65rem;
  font-weight: 600;
  letter-spacing: 0.1em;
  color: var(--cream);
  background: var(--charcoal);
  padding: 2px 8px;
  border-radius: var(--radius-sm);
  margin-bottom: var(--space-2);
  display: inline-block;
  opacity: 0.7;
}

.unified-text-area.preview-active {
  border-color: var(--accent);
  opacity: 0.85;
}
```

**Step 5: Test manually**

1. Select "UPPERCASE" from sidebar, type text → text previews in uppercase instantly
2. Switch to "FIND & REPLACE" (no client-side impl) → no preview badge, text unchanged
3. Clicking Transform with live preview active: transform should use the **original** step text (from `steps[activeStep].text`), not `previewText`. Verify the Transform button's `onClick` calls `handleTransform` which already reads `currentText = steps[activeStep].text` — this is correct.

**Step 6: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx \
        frontend/src/features/transform/transform.css
git commit -m "feat: add client-side live preview for simple operations"
```

---

### Task 12: Drag-and-drop file upload

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Add drag state**

Add after existing state:

```js
const [isDragOver, setIsDragOver] = useState(false);
```

**Step 2: Add drag handlers**

Add these handler functions before the `return (...)`:

```js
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
  e.target.value = ''; // reset so same file can be re-uploaded
};
```

**Step 3: Wrap textarea in drop zone**

Find the textarea JSX and wrap it with a `<div>`:

```jsx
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
  <textarea ... />  {/* unchanged */}
</div>
```

**Step 4: Add upload button in text-header-actions**

In the `text-header-actions` div, add after the Download button:

```jsx
<label className="btn-text-action" title="Upload .txt file">
  ↑ .txt
  <input
    type="file"
    accept=".txt,text/plain"
    style={{ display: 'none' }}
    onChange={handleFileUpload}
  />
</label>
```

**Step 5: Add drop zone CSS**

Append to `transform.css`:

```css
/* Drag and drop */
.drop-zone {
  position: relative;
  flex: 1;
  display: flex;
  flex-direction: column;
}

.drop-overlay {
  position: absolute;
  inset: 0;
  background: rgba(95, 141, 125, 0.12);
  border: 2px dashed var(--accent);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
  pointer-events: none;
}

.drop-overlay span {
  font-size: 1rem;
  font-weight: 500;
  color: var(--accent);
  letter-spacing: 0.04em;
}

.drop-zone.drag-over .unified-text-area {
  opacity: 0.3;
}
```

**Step 6: Test manually**

1. Drag a `.txt` file onto the textarea → green dashed border overlay appears, release → file content populates textarea
2. Drag a `.jpg` file → toast "Only .txt files are supported"
3. Click "↑ .txt" button → file picker opens, select .txt → content populates

**Step 7: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx \
        frontend/src/features/transform/transform.css
git commit -m "feat: add drag-and-drop and click-to-upload file input"
```

---

### Task 13: Clear/Reset button

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx`

**Step 1: Add handleClear function**

Add before the `return (...)`:

```js
const handleClear = () => {
  const hasContent = steps.length > 1 || currentText.trim().length > 0;
  if (!hasContent) return;

  if (steps.length > 1 && !window.confirm('Clear all steps and text?')) return;

  setSteps([{ text: '' }]);
  setActiveStep(0);
  setStatistics(null);
  setPreviewText(null);
};
```

**Step 2: Add Clear button in text-header-actions**

In the `text-header-actions` div, add before the Copy button:

```jsx
<button
  className="btn-text-action"
  onClick={handleClear}
  disabled={steps.length === 1 && !currentText}
  title="Clear all text and steps"
>
  Clear
</button>
```

**Step 3: Test manually**

1. With empty textarea: Clear button is disabled
2. With text, single step: clicking Clear immediately resets (no confirm)
3. With multiple pipeline steps: clicking Clear shows confirm dialog → on yes, resets to empty #start

**Step 4: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx
git commit -m "feat: add clear/reset button to wipe text and pipeline steps"
```

---

## Verification

After all tasks complete, run the full backend test suite:

```bash
cd backend && python manage.py test
```

Expected: All tests pass. No failures.

Then verify the full API works end-to-end:

```bash
# Start backend
cd backend && python manage.py runserver

# In another terminal — list all operations (should show ~21 ops total)
curl -s http://localhost:8000/api/transform/operations/ | python -m json.tool | grep '"name"'

# Test a new operation
curl -s -X POST http://localhost:8000/api/transform/ \
  -H "Content-Type: application/json" \
  -d '{"text": "hello world", "operation": "uppercase", "parameters": {}}' \
  | python -m json.tool
```

Expected from the curl: `"output_text": "HELLO WORLD"`
