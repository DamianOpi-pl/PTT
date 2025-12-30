# PTT Docker - Quick Start Guide

## 🚀 Get Started in 3 Steps

### 1. Build the containers
```bash
make build
```

### 2. Start the application
```bash
make up
```

### 3. Access the app
- **Frontend**: http://localhost
- **Backend**: http://localhost:8000

---

## 📝 Common Commands

```bash
make up         # Start all services
make down       # Stop all services
make logs       # View logs
make restart    # Restart services
make clean      # Clean everything (removes data!)
make superuser  # Create admin user
make migrate    # Run database migrations
make test       # Run tests
```

---

## 🎯 What's Running?

| Service    | Port | URL                              |
|------------|------|----------------------------------|
| Frontend   | 80   | http://localhost                 |
| Backend    | 8000 | http://localhost:8000           |
| PostgreSQL | 5432 | postgresql://localhost:5432      |

---

## 🔧 Useful Commands

### View logs for specific service
```bash
docker-compose logs -f backend
docker-compose logs -f frontend
docker-compose logs -f db
```

### Access Django shell
```bash
docker-compose exec backend python manage.py shell
```

### Access PostgreSQL
```bash
docker-compose exec db psql -U ptt_user -d ptt_db
```

### Check service status
```bash
docker-compose ps
```

---

## 🐛 Troubleshooting

### Services won't start?
```bash
make clean
make build
make up
```

### See what's wrong?
```bash
make logs
```

### Need fresh start?
```bash
make clean  # ⚠️ This deletes all data!
make build
make up
```

---

## 📚 Full Documentation

See [DOCKER.md](DOCKER.md) for complete documentation.
