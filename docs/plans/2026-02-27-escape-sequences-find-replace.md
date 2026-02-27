# Escape Sequences in Find & Replace — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Make `find_replace` interpret `\n`, `\t`, `\r`, `\\` in both the find and replace fields, and show a hint in the UI.

**Architecture:** Backend decodes escape sequences in `execute()` before the existing replace logic. Frontend renders an optional `param.hint` string below each string input. No new parameters, no API changes.

**Tech Stack:** Python (Django), React 18, CSS custom properties.

---

### Task 1: Backend — escape sequence decoding

**Files:**
- Modify: `backend/apps/transformer/operations/find_replace.py`
- Modify: `backend/apps/transformer/tests/test_operations.py`

**Step 1: Write the failing tests**

Open `backend/apps/transformer/tests/test_operations.py`.

Add this import at the top alongside the existing ones:
```python
from apps.transformer.operations import FindReplaceOperation
```

Append this test class at the end of the file:
```python
class FindReplaceEscapeSequencesTest(TestCase):
    def test_newline_in_find(self):
        """\\n in find field matches actual newlines"""
        op = FindReplaceOperation(parameters={'find': r'\n', 'replace': ','})
        result = op.execute("a\nb\nc")
        self.assertEqual(result, "a,b,c")

    def test_newline_in_replace(self):
        """\\n in replace field inserts actual newlines"""
        op = FindReplaceOperation(parameters={'find': ',', 'replace': r'\n'})
        result = op.execute("a,b,c")
        self.assertEqual(result, "a\nb\nc")

    def test_tab_in_replace(self):
        """\\t in replace field inserts actual tabs"""
        op = FindReplaceOperation(parameters={'find': ',', 'replace': r'\t'})
        result = op.execute("a,b")
        self.assertEqual(result, "a\tb")

    def test_literal_backslash(self):
        """\\\\  decodes to a single backslash"""
        op = FindReplaceOperation(parameters={'find': r'\\', 'replace': '/'})
        result = op.execute(r"a\b")
        self.assertEqual(result, "a/b")

    def test_plain_text_unchanged(self):
        """Text with no escape sequences is unaffected (regression)"""
        op = FindReplaceOperation(parameters={'find': 'hello', 'replace': 'world'})
        result = op.execute("say hello")
        self.assertEqual(result, "say world")

    def test_case_insensitive_still_works(self):
        """case_sensitive=False still works after decoding"""
        op = FindReplaceOperation(parameters={
            'find': 'HELLO', 'replace': 'hi', 'case_sensitive': False
        })
        result = op.execute("say hello")
        self.assertEqual(result, "say hi")
```

**Step 2: Run tests to verify they fail**

```bash
cd backend
source venv/bin/activate
python manage.py test apps.transformer.tests.test_operations.FindReplaceEscapeSequencesTest -v 2
```

Expected: 6 failures — `\n` is not decoded yet, so `"a\nb\nc".replace("\\n", ",")` returns the original string unchanged.

**Step 3: Implement `_decode_escapes` and apply it**

Replace the full contents of `backend/apps/transformer/operations/find_replace.py` with:

```python
"""
Find and replace operation
"""
from ..base import BaseOperation
from ..registry import registry


@registry.register
class FindReplaceOperation(BaseOperation):
    """Find and replace text (plain text, not regex)"""

    name = "find_replace"
    description = "Find and replace text (plain text)"

    @classmethod
    def get_parameter_schema(cls):
        hint = r'Use \n (newline), \t (tab), \\ (backslash)'
        return [
            {
                'name': 'find',
                'type': 'string',
                'required': True,
                'description': 'Text to find',
                'hint': hint,
            },
            {
                'name': 'replace',
                'type': 'string',
                'default': '',
                'description': 'Text to replace with',
                'hint': hint,
            },
            {
                'name': 'case_sensitive',
                'type': 'boolean',
                'default': True,
                'description': 'Case-sensitive matching'
            }
        ]

    def _decode_escapes(self, s: str) -> str:
        """Decode \\n, \\t, \\r, \\\\ into their real characters."""
        sentinel = '\x00'
        return (
            s
            .replace('\\\\', sentinel)
            .replace('\\n', '\n')
            .replace('\\t', '\t')
            .replace('\\r', '\r')
            .replace(sentinel, '\\')
        )

    def validate_parameters(self):
        """Validate that 'find' parameter is provided"""
        if 'find' not in self.parameters:
            raise ValueError("Parameter 'find' is required for find_replace operation")

    def execute(self, text: str) -> str:
        """Find and replace text"""
        if not text:
            return text

        find = self._decode_escapes(self.parameters['find'])
        replace = self._decode_escapes(self.parameters.get('replace', ''))
        case_sensitive = self.parameters.get('case_sensitive', True)

        if not find:
            return text

        if case_sensitive:
            return text.replace(find, replace)
        else:
            import re
            pattern = re.compile(re.escape(find), re.IGNORECASE)
            return pattern.sub(replace, text)
```

**Step 4: Run tests to verify they pass**

```bash
python manage.py test apps.transformer.tests.test_operations.FindReplaceEscapeSequencesTest -v 2
```

Expected: `Ran 6 tests in 0.XXXs OK`

Also run the full test suite to check for regressions:

```bash
python manage.py test apps.transformer.tests -v 2
```

Expected: all tests pass.

**Step 5: Commit**

```bash
git add backend/apps/transformer/operations/find_replace.py
git add backend/apps/transformer/tests/test_operations.py
git commit -m "feat: decode escape sequences in find_replace operation

\\n, \\t, \\r, \\\\ are now decoded in both find and replace fields.
Schema gains a hint field to document this in the UI."
```

---

### Task 2: Frontend — render param hint

**Files:**
- Modify: `frontend/src/features/transform/Transform.jsx:533-546`
- Modify: `frontend/src/features/transform/transform.css`

**Step 1: Add `param.hint` rendering in Transform.jsx**

Find this block (around line 533):

```jsx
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
```

Replace it with:

```jsx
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
                          {param.hint && <span className="param-hint">{param.hint}</span>}
                        </div>
                      )}
```

**Step 2: Add `.param-hint` style to transform.css**

Append after the `.param-field input[type="text"]:focus` block (around line 657):

```css
.param-hint {
  display: block;
  font-size: 0.72rem;
  color: var(--text-secondary);
  opacity: 0.7;
  margin-top: 4px;
}
```

**Step 3: Verify in browser**

```bash
# From project root
make build && make up
```

Open `http://localhost`, select **Find & Replace**, check that both the Find and Replace inputs show the hint text `Use \n (newline), \t (tab), \\ (backslash)` below them.

Test manually: paste `a,b,c`, set Find to `,`, Replace to `\n`, click Transform. Result should be three separate lines.

**Step 4: Commit**

```bash
git add frontend/src/features/transform/Transform.jsx
git add frontend/src/features/transform/transform.css
git commit -m "feat: show param hint below string inputs in find & replace"
```
