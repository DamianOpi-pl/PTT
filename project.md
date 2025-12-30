# Text Transformer — Django + React

A web application for advanced text processing and transformation, inspired by tools like aztekium.pl/texter, built with **Django REST Framework** and **React**.

The project is designed as a **portfolio-quality application**, focusing on:
- clean and readable code
- extensible architecture
- real-world usability
- clear API-first design

---

## ✨ Features

### Core
- Paste text and apply various transformations
- Dynamic operations with configurable parameters
- Result preview with statistics (lines, words, characters)
- Copy to clipboard and download as `.txt`

### Authentication
- User registration and login (JWT)
- Authenticated API access
- User-specific transformation history

### History
- Automatic saving of transformations for logged-in users
- Preview of input/output
- Re-run previous transformations
- Delete history entries

---

## 🧠 Supported Operations (MVP)

- Remove duplicate lines  
  - keep original order  
  - case-insensitive  
  - trim before comparison
- Remove empty lines
- Trim each line
- Sort lines (A → Z, Z → A)
- Find & replace (plain text)
- Normalize newlines (LF / CRLF)
- Keep only lines containing selected keywords

Each operation is implemented as a **separate, self-contained module**.

---

## 🏗 Architecture Overview

### Backend
- **Django**
- **Django REST Framework**
- JWT authentication
- PostgreSQL (production) / SQLite (local)

Key concepts:
- API-first design
- Stateless transformations
- Operation registry (plugin-like architecture)

### Frontend
- **React** (Vite)
- REST API integration
- Dynamic UI generated from backend schemas

---

## 📁 Repository Structure

```text
.
├── backend/
│   ├── apps/
│   │   ├── users/          # authentication & user management
│   │   ├── transformer/    # text operations & registry
│   │   ├── history/        # saved transformations
│   │   └── api/            # DRF views, serializers, routers
│   ├── config/
│   └── manage.py
│
├── frontend/
│   ├── src/
│   │   ├── features/
│   │   │   ├── auth/
│   │   │   ├── transform/
│   │   │   └── history/
│   │   ├── components/
│   │   └── services/api.ts
│   └── vite.config.ts
│
└── README.md