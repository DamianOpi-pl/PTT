# PTT - Powerful Text Transformer

A full-stack web application for advanced text processing and transformation, built with **Django REST Framework** and **React + Vite**.

![Tech Stack](https://img.shields.io/badge/Django-5.0-green)
![Tech Stack](https://img.shields.io/badge/React-18-blue)
![Tech Stack](https://img.shields.io/badge/DRF-3.14-red)

## ✨ Features

### Core Functionality
- **11 Text Transformation Operations**
  - Remove duplicate lines (with keep order, case-insensitive, trim options)
  - Remove empty lines
  - Trim lines (left, right, or both)
  - Sort lines (A→Z or Z→A, case-sensitive or not)
  - Reverse line order
  - Number lines (add sequential numbering)
  - Find & replace (plain text with case sensitivity)
  - Normalize newlines (LF/CRLF)
  - Filter lines by keywords (AND/OR logic)
  - Filter lines by text contains/not contains (with case sensitivity)
  - Case transformations (uppercase, lowercase, title case)

### User Features
- **Multi-Stage Pipeline**: Chain multiple transformations sequentially with visual stage tabs
- **Stage Management**: Navigate, edit, or delete any stage in the pipeline
- **Authentication**: JWT-based user registration and login (optional - transform page is public)
- **Real-time Statistics**: Lines, words, and characters count with change tracking
- **History Management**: Save, view, re-run, and delete past transformations (requires login)
- **Line Numbers**: Always-visible line numbering with integrated copy/download actions
- **Operation Tooltips**: Built-in use case examples and documentation for each operation
- **Smart Export**:
  - Copy to clipboard with visual animation feedback
  - Download with intelligent naming: `ptt-YYYY-MM-DD-HH-MM-SS-linecount.txt`
- **Additional Operations**: Stack operations like trim and remove empty lines on top of main transformations
- **Responsive UI**: Clean, minimalist professional interface

### Architecture Highlights
- **API-First Design**: Complete REST API with OpenAPI-ready endpoints
- **Operation Registry**: Plugin-like architecture for easy operation additions
- **Stateless Transformations**: Pure functions with no side effects
- **JWT Authentication**: Secure token-based auth with automatic refresh
- **Protected Routes**: Frontend route guards for authenticated content

---

## 🚀 Quick Start

### 🐳 Docker (Recommended)

**Prerequisites:** Docker & Docker Compose

```bash
# Build and start all services
make build
make up

# Access the application
# Frontend: http://localhost
# Backend: http://localhost:8000
```

That's it! See [DOCKER.md](DOCKER.md) for detailed Docker documentation.

---

### 💻 Manual Setup

**Prerequisites:** Python 3.9+, Node.js 16+, npm

### Backend Setup

1. **Navigate to backend directory**
   ```bash
   cd backend
   ```

2. **Create and activate virtual environment**
   ```bash
   python3 -m venv venv
   source venv/bin/activate  # On Windows: venv\Scripts\activate
   ```

3. **Install dependencies**
   ```bash
   pip install -r requirements.txt
   ```

4. **Set up environment variables**
   ```bash
   cp .env.example .env
   # Edit .env with your settings (optional for development)
   ```

5. **Run migrations**
   ```bash
   python manage.py migrate
   ```

6. **Create superuser (optional)**
   ```bash
   python manage.py createsuperuser
   ```

7. **Start development server**
   ```bash
   python manage.py runserver
   ```

   Backend will be available at `http://localhost:8000`

### Frontend Setup

1. **Navigate to frontend directory**
   ```bash
   cd frontend
   ```

2. **Install dependencies**
   ```bash
   npm install
   ```

3. **Start development server**
   ```bash
   npm run dev
   ```

   Frontend will be available at `http://localhost:5173`

---

## 📖 Usage

### Quick Start (No Registration Required!)
The transform page is **public** - you can use all transformation features without creating an account. Registration is only needed for saving history.

### Transform Text with Multi-Stage Pipeline

1. **Enter Your Text**
   - Paste or type text in the "Original" stage
   - Line numbers are always visible on the left

2. **Select Operation**
   - Click an operation button (e.g., "REMOVE DUPLICATES")
   - Click the ℹ️ icon to see use cases and examples
   - Configure parameters if needed

3. **Add Additional Operations** (Optional)
   - Check boxes for: Remove empty lines, Remove duplicates, Trim left/right
   - These apply after the main operation

4. **Transform**
   - Click "Transform" button
   - New stage tab appears with results
   - Statistics show before/after comparison

5. **Chain More Transformations**
   - Select another operation on the new stage
   - Click "Transform" to add another stage
   - Build a pipeline: Original → Op1 → Op2 → Op3 → ...

6. **Navigate Stages**
   - Click any stage tab to view its result
   - Delete stages with the ✕ button
   - Re-run a stage by clicking it, changing params, and transforming

7. **Export Results**
   - **Copy**: Click 📋 icon in line numbers (shows ✓ animation)
   - **Download**: Click 💾 icon (saves as `ptt-2025-12-30-14-30-45-150.txt`)
   - **Save to History**: Login required - click "Save to History"

### Optional: Register & Use History

1. **Register** at `/register` or click "Register" in navbar
2. **Login** at `/login`
3. **Save transformations** to history for later
4. **View History** at `/history` to see all saved transformations
5. **Rerun or delete** saved transformations

---

## 🏗 Architecture

### Backend Structure
```
backend/
├── apps/
│   ├── users/              # User management & authentication
│   │   ├── serializers.py  # User & registration serializers
│   │   ├── views.py        # Register & profile views
│   │   └── urls.py         # User endpoints
│   ├── transformer/        # Text transformation engine
│   │   ├── base.py         # Base operation class
│   │   ├── registry.py     # Operation registry
│   │   ├── operations/     # Individual operations
│   │   ├── views.py        # Transform & operation list views
│   │   └── urls.py         # Transform endpoints
│   └── history/            # Transformation history
│       ├── models.py       # History database model
│       ├── serializers.py  # History serializers
│       ├── views.py        # History CRUD views
│       └── urls.py         # History endpoints
├── config/
│   ├── settings.py         # Django configuration
│   ├── urls.py             # Main URL routing
│   ├── wsgi.py            # WSGI config
│   └── asgi.py            # ASGI config
├── manage.py
└── requirements.txt
```

### Frontend Structure
```
frontend/
└── src/
    ├── features/
    │   ├── auth/           # Login & register pages
    │   │   ├── Login.jsx
    │   │   ├── Register.jsx
    │   │   └── auth.css
    │   ├── transform/      # Multi-stage transformation pipeline
    │   │   ├── Transform.jsx     # Main component with pipeline logic
    │   │   └── transform.css     # Styles for stages, line numbers, etc.
    │   └── history/        # History management
    │       ├── History.jsx
    │       ├── HistoryItem.jsx
    │       └── history.css
    ├── components/
    │   ├── Navbar.jsx      # Navigation bar
    │   ├── Footer.jsx      # Footer with author credit
    │   └── Navbar.css / Footer.css
    ├── services/
    │   ├── api.js          # API client with axios
    │   └── authContext.jsx # Authentication context
    ├── App.jsx             # Main app with routing & protected routes
    └── main.jsx            # Entry point
```

---

## 🔌 API Endpoints

### Authentication
```
POST   /api/token/                  # Login (get JWT tokens)
POST   /api/token/refresh/          # Refresh access token
POST   /api/users/register/         # Register new user
GET    /api/users/profile/          # Get user profile
PATCH  /api/users/profile/          # Update profile
```

### Transformation
```
GET    /api/transform/operations/   # List all available operations
POST   /api/transform/transform/    # Execute a transformation
```

### History
```
GET    /api/history/                # List user's transformations
POST   /api/history/                # Save transformation to history
GET    /api/history/<id>/           # Get specific transformation
DELETE /api/history/<id>/           # Delete transformation
POST   /api/history/<id>/rerun/     # Get data to rerun transformation
```

---

## 🛠 Adding New Operations

The operation registry makes it easy to add new transformations:

1. **Create operation file** in `backend/apps/transformer/operations/`

```python
from ..base import BaseOperation
from ..registry import registry

@registry.register
class MyOperation(BaseOperation):
    name = "my_operation"
    description = "Description of what it does"

    @classmethod
    def get_parameter_schema(cls):
        return [
            {
                'name': 'param1',
                'type': 'boolean',
                'default': True,
                'description': 'Parameter description'
            }
        ]

    def execute(self, text: str) -> str:
        # Your transformation logic
        return transformed_text
```

2. **Import in** `operations/__init__.py`
3. **Restart server** - Operation auto-registers!

---

## 🧪 Testing

### Backend Tests
```bash
cd backend
source venv/bin/activate
python manage.py test
```

### Manual API Testing
```bash
# Test operations list
curl http://localhost:8000/api/transform/operations/

# Test transformation
curl -X POST http://localhost:8000/api/transform/transform/ \
  -H "Content-Type: application/json" \
  -d '{"text":"test\ntest","operation":"remove_duplicates","parameters":{}}'
```

---

## 🎨 Technology Stack

### Backend
- **Django 5.0**: Web framework
- **Django REST Framework**: API framework
- **Simple JWT**: JWT authentication
- **CORS Headers**: Cross-origin support
- **SQLite/PostgreSQL**: Database

### Frontend
- **React 18**: UI framework
- **Vite**: Build tool & dev server
- **React Router**: Client-side routing
- **Axios**: HTTP client
- **CSS3**: Styling with gradients

---

## 📝 Configuration

### Environment Variables (.env)

```env
# Django
SECRET_KEY=your-secret-key-here
DEBUG=True
ALLOWED_HOSTS=localhost,127.0.0.1

# Database
DB_ENGINE=sqlite3  # or postgresql
DB_NAME=db.sqlite3
DB_USER=
DB_PASSWORD=
DB_HOST=
DB_PORT=

# CORS
CORS_ALLOWED_ORIGINS=http://localhost:5173,http://127.0.0.1:5173
```

---

## 🐛 Troubleshooting

### Backend won't start
- Ensure virtual environment is activated
- Check all dependencies are installed: `pip list`
- Run migrations: `python manage.py migrate`

### Frontend won't start
- Delete `node_modules` and run `npm install` again
- Check Node version: `node --version` (should be 16+)

### CORS errors
- Ensure backend CORS settings include frontend URL
- Check frontend is running on port 5173
- Verify Vite proxy configuration in `vite.config.js`

### Authentication issues
- Clear browser localStorage and cookies
- Check JWT tokens in browser dev tools
- Verify token hasn't expired (1 hour default)

---

## 📄 License

This is a portfolio project created for demonstration purposes.

---

## 👨‍💻 Author

Created as a portfolio-quality full-stack application demonstrating:
- RESTful API design
- JWT authentication
- React state management
- Clean, maintainable code architecture
- Plugin-based extensibility

---

## 🚀 Future Enhancements

Potential features to add:
- [ ] Regex support for find & replace
- [x] ~~Batch operations (chain multiple transformations)~~ ✅ **Implemented as multi-stage pipeline**
- [ ] Custom operation builder
- [ ] Export history as CSV/JSON
- [ ] Dark mode toggle
- [ ] Operation templates/presets
- [ ] Real-time collaborative editing
- [ ] File upload support (.txt, .csv drag & drop)
- [ ] API rate limiting
- [ ] Comprehensive test suite
- [ ] Undo/Redo functionality
- [ ] Keyboard shortcuts
- [ ] Export pipeline as shareable link
