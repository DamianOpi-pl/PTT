# PTT — Powerful Text Transformer

A full-stack web application for text processing and transformation, built with **Django REST Framework** and **React + Vite**.

![Django](https://img.shields.io/badge/Django-5.0-green)
![React](https://img.shields.io/badge/React-19-blue)
![DRF](https://img.shields.io/badge/DRF-3.14-red)

---

## ✨ Features

### 40 text tools that run in your browser

Text is processed on the user's own computer (in a Web Worker), so it is never
uploaded and files of hundreds of thousands of lines stay responsive.

**Lines** — remove empty lines, remove duplicates, count repeats, compare two lists,
sort (natural order, locale-aware: `ą` sorts next to `a`, `item 2` before `item 10`),
reverse, shuffle, add line numbers, keep / remove first or last lines, join, split,
fix line endings

**Text** — find & replace (plain text, whole word, or regular expression), filter rows
by keywords or content, extract e-mails / links / numbers / IP addresses, clean up
whitespace, trim, add prefix / suffix, remove accents, remove HTML

**Data** — pick columns, filter rows by a column (contains / equals / greater than…), sort by column, unique by column, count by column, add up a column
(sum / average / smallest / largest), fill a template once per row (mail merge), change separator
(`;` ↔ `,` ↔ tab), turn a list into a quoted list (for SQL `IN (...)`), align a table,
format JSON

**Format** — uppercase, lowercase, title case, sentence case (Unicode-aware)

**Encoding** — Base64 encode / decode, URL encode / decode

### UX Features
- **Live result** — input on the left, result on the right; it updates as you type, no button to press
- **Plain-language search** — "What do you want to do?" finds tools by everyday words
- **Try an example** — every tool can fill in a sample so you see what it does
- **Steps** — "Use as input →" (`Ctrl/Cmd+Enter`) chains tools; go back to any step
- **Shareable links** — each tool has its own address (`/?tool=sort_lines`)
- **Big files** — open or drop any text file up to 150 MB; the encoding is detected (UTF-8, UTF-16,
  Windows-1250, ISO-8859-2) and can be changed with one click if letters look wrong;
  very large texts are processed in full and shown as a preview
- **Copy / download** — one-click copy (`Ctrl/Cmd+Shift+C`); downloads keep the original file name and extension
- **Text statistics** — lines / words / characters, and how many lines a tool added or removed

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

1. Pick a tool from the sidebar (or search for what you want to do)
2. Paste text, or open / drop a file
3. The result appears on the right — adjust the options if needed
4. Copy or download it, or press **Use as input →** to run another tool on the result
5. Logged-in users can save a result to history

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

The backend API still offers its 21 operations for scripts and other clients
(throttled, 60 requests per minute by default). The web page does not call it:
its tools live in the frontend engine described below.

---

### Frontend (`frontend/src/`)

```
features/
  transform/      Main page
    Transform.jsx          Page state: tool, options, steps, input
    OperationsSidebar.jsx  Tool list + search
    ParametersPanel.jsx    Options form built from a tool's parameter list
    ResultPane.jsx         Read-only result, copy / download / continue
    engine/
      registry.js          All tools; runOperation(), search, examples
      ops/*.js             Pure functions: lines, text, data, format, encoding
      textUtils.js         Line splitting that preserves CRLF and trailing newline
      transform.worker.js  Runs a tool off the main thread
      useTransformRunner.js  Debounce, latest-request-wins, timeout, fallback
      fileIO.js            File decoding and download
      engine.test.js       Tests (node --test)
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

**Adding a tool:** add an object to the matching file in `engine/ops/`
(`name`, `label`, `description`, `keywords`, `parameters`, `example`, `run(text, params)`)
and list it in that file's exported array. The sidebar, the options form, the help
page and the generic tests pick it up automatically.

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
python manage.py test apps.transformer   # API and backend operations

cd frontend
npm test                                 # browser engine (Node's built-in test runner)
npm run lint
```

---

## 📝 Environment Variables (`backend/.env`)

```env
SECRET_KEY=your-secret-key
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1
DB_ENGINE=sqlite3          # or postgresql
CORS_ALLOW_ALL=True        # set False in production
TRANSFORM_THROTTLE_RATE=60/min        # optional: public transform endpoint
TRANSFORM_MAX_TEXT_LENGTH=10000000    # optional: characters per API request
```

Docker uses `backend/.env.docker` automatically.

---

## 🎨 Tech Stack

| Layer | Technology |
|---|---|
| Backend | Django 5.0, Django REST Framework, Simple JWT |
| Frontend | React 19, Vite, React Router, Axios |
| Database | SQLite (dev) / PostgreSQL (prod) |
| Serving | nginx + gunicorn (Docker) |
| Auth | JWT — 1h access token, 7d refresh with rotation |

---

## 🚀 Future Ideas

- [ ] Diff view between pipeline steps
- [ ] Shareable pipeline link (state encoded in URL hash)
- [ ] Hash operations — MD5, SHA-256 via `hashlib`
- [ ] HTML encode / decode
- [ ] Word / character frequency analysis
- [ ] Saved pipeline presets

---

## 👨‍💻 Author

Portfolio-quality full-stack project demonstrating REST API design, JWT auth, React state management, plugin-based extensibility, and TDD.
