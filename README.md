# PTT — Powerful Text Transformer

A full-stack web application for text processing and transformation, built with **Django REST Framework** and **React + Vite**.

![Django](https://img.shields.io/badge/Django-5.0-green)
![React](https://img.shields.io/badge/React-18-blue)
![DRF](https://img.shields.io/badge/DRF-3.14-red)

---

## ✨ Features

### 21 Text Transformation Operations

**Lines**
- Remove duplicates — with keep-order, case-insensitive, and trim-before-compare options
- Remove empty lines
- Sort lines — A→Z or Z→A, case-sensitive or not
- Normalize newlines — unify LF / CRLF
- Reverse order
- Shuffle lines — optional seed for reproducible shuffle
- Join lines — collapse into one line with a configurable delimiter
- Split into lines — expand a delimited string into one item per line

**Text**
- Find & replace — plain text with case sensitivity; supports `\n`, `\t`, `\r`, `\\` escape sequences
- Filter lines by keywords — AND/OR logic
- Filter lines by content — contains / not-contains with case sensitivity
- Trim lines — strip leading and trailing whitespace from each line
- Add prefix / suffix — prepend or append text to every line

**Format**
- Uppercase / Lowercase
- Title Case
- Sentence Case

**Encoding**
- Base64 encode / decode — with optional URL-safe mode
- URL encode / decode — configurable safe characters

### UX Features
- **Pipeline view** — chain transformations into numbered steps; navigate, revisit, or branch from any step
- **Live preview** — 8 simple operations preview instantly in the browser as you type (300 ms debounce, no API call)
- **Keyboard shortcut** — `Ctrl+Enter` / `Cmd+Enter` to trigger Transform
- **Drag-and-drop upload** — drop a `.txt` file onto the text area; click-to-upload button also available
- **Toast notifications** — non-blocking feedback for copy, save, and file errors
- **Clear button** — two-click confirmation wipes text and resets the pipeline
- **Text statistics** — live line / word / character count in the footer

### User Features
- **Authentication** — JWT-based registration and login (transform page is public)
- **History** — save, view, re-run, and delete past transformations (requires login)
- **Export** — copy to clipboard or download as `.txt`

---

## 🚀 Quick Start

### 🐳 Docker (recommended)

**Prerequisites:** Docker & Docker Compose

```bash
make build   # build images
make up      # start frontend (:80) and backend (:8000)
```

Open `http://localhost`. That's it.

See [DOCKER.md](DOCKER.md) for detailed Docker docs.

---

### 💻 Manual Setup

**Prerequisites:** Python 3.9+, Node.js 20+

#### Backend

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env            # edit if needed
python manage.py migrate
python manage.py runserver      # http://localhost:8000
```

#### Frontend

```bash
cd frontend
npm install
npm run dev                     # http://localhost:5173
```

Vite proxies `/api` requests to `:8000` in development.

---

## 📖 Usage

The transform page is **public** — no account needed to use operations.

1. Select an operation from the sidebar
2. Paste or type text in the editor (or drop a `.txt` file)
3. Configure parameters if needed, then click **Transform** (or `Ctrl+Enter`)
4. A new step tab appears with the result — chain another operation on top
5. Copy, download, or save to history

---

## 🏗 Architecture

### Backend (`backend/apps/`)

```
users/          JWT auth — registration, login, profile
transformer/    Text transformation engine
  base.py       BaseOperation ABC
  registry.py   Global @registry.register singleton
  operations/   One file per operation (21 total)
  views.py      /operations/ list + /transform/ execute
history/        Per-user transformation history (CRUD)
config/         Django settings, root URLs, wsgi/asgi
```

**Adding an operation — 3 steps:**

```python
# 1. Create backend/apps/transformer/operations/my_op.py
from ..base import BaseOperation
from ..registry import registry

@registry.register
class MyOperation(BaseOperation):
    name = "my_op"
    description = "What it does"

    def execute(self, text: str) -> str:
        return text  # your logic here
```

```python
# 2. Import in operations/__init__.py
from .my_op import MyOperation
```

```js
// 3. Add to frontend/src/features/transform/operationCategories.js
Lines: [..., 'my_op'],
```

Restart — operation auto-registers.

---

### Frontend (`frontend/src/`)

```
features/
  transform/      Main page — pipeline, editor, sidebar
    Transform.jsx          Orchestration component
    OperationSelector.jsx  Sidebar category + search
    ParametersForm.jsx     Dynamic parameter inputs
    Statistics.jsx         Before/after stats
    operationCategories.js Category → operation name map
    transform.css
  auth/           Login & register
  history/        History list + items
components/
  PageLayout.jsx  Wrapper with ad slot
  Navbar.jsx / Footer.jsx
services/
  api.js          Axios instance, JWT interceptors
  authContext.jsx Auth state + token refresh
App.jsx           Routing, ProtectedRoute / PublicRoute
```

---

## 🔌 API Endpoints

```
# Auth
POST   /api/token/                  Get JWT tokens
POST   /api/token/refresh/          Refresh access token
POST   /api/users/register/         Register
GET    /api/users/profile/          Profile

# Transform
GET    /api/transform/operations/   List all operations
POST   /api/transform/transform/    Execute a transformation

# History (auth required)
GET    /api/history/                List saved transformations
POST   /api/history/                Save transformation
GET    /api/history/<id>/           Get one
DELETE /api/history/<id>/           Delete
POST   /api/history/<id>/rerun/     Get data for rerun
```

**Quick test:**
```bash
curl http://localhost:8000/api/transform/operations/

curl -X POST http://localhost:8000/api/transform/transform/ \
  -H "Content-Type: application/json" \
  -d '{"text":"a\nb\na","operation":"remove_duplicates","parameters":{}}'
```

---

## 🧪 Testing

```bash
cd backend
source venv/bin/activate
python manage.py test apps.transformer.tests -v 2
# Ran 45 tests in 0.007s OK
```

---

## 📝 Environment Variables (`backend/.env`)

```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DB_ENGINE=sqlite3          # or postgresql
CORS_ALLOW_ALL=True        # set False in production
```

Docker uses `backend/.env.docker` automatically.

---

## 🎨 Tech Stack

| Layer | Technology |
|---|---|
| Backend | Django 5.0, Django REST Framework, Simple JWT |
| Frontend | React 18, Vite, React Router, Axios |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Serving | nginx + gunicorn (Docker) |
| Auth | JWT — 1h access token, 7d refresh with rotation |

---

## 🚀 Future Ideas

- [ ] Full regex mode for find & replace (capture groups, lookaheads)
- [ ] Diff view between pipeline steps
- [ ] Shareable pipeline link (state encoded in URL hash)
- [ ] Hash operations — MD5, SHA-256 via `hashlib`
- [ ] HTML encode / decode
- [ ] Word / character frequency analysis
- [ ] Dark mode
- [ ] Saved pipeline presets

---

## 👨‍💻 Author

Portfolio-quality full-stack project demonstrating REST API design, JWT auth, React state management, plugin-based extensibility, and TDD.
