# PTT - Docker Deployment Guide

Complete guide for running PTT (Powerful Text Transformer) with Docker.

## 🐳 Docker Architecture

The application consists of 3 services:
- **PostgreSQL** (Database) - Port 5432
- **Django Backend** (API) - Port 8000
- **React Frontend** (Nginx) - Port 80

```
┌─────────────┐
│   Frontend  │ :80
│   (Nginx)   │
└──────┬──────┘
       │ /api/*
       ▼
┌─────────────┐
│   Backend   │ :8000
│  (Django)   │
└──────┬──────┘
       │
       ▼
┌─────────────┐
│  PostgreSQL │ :5432
│     (DB)    │
└─────────────┘
```

---

## 🚀 Quick Start

### Prerequisites
- Docker 20.10+
- Docker Compose 2.0+

### 1. Start All Services

```bash
# Using Makefile (recommended)
make build
make up

# Or using docker-compose directly
docker-compose build
docker-compose up -d
```

### 2. Access the Application

- **Frontend**: http://localhost
- **Backend API**: http://localhost:8000
- **API Docs**: http://localhost:8000/api/

### 3. Create First User

Open http://localhost/register and create an account!

---

## 📋 Available Commands

### Using Makefile

```bash
make build      # Build all Docker images
make up         # Start all containers (detached)
make down       # Stop all containers
make logs       # View logs from all containers
make restart    # Restart all containers
make clean      # Stop and remove all volumes
make test       # Run backend tests
make shell      # Access Django shell
make migrate    # Run database migrations
make superuser  # Create Django admin user
```

### Using docker-compose

```bash
# Start services
docker-compose up -d

# View logs
docker-compose logs -f
docker-compose logs -f backend   # Backend only
docker-compose logs -f frontend  # Frontend only

# Stop services
docker-compose down

# Rebuild images
docker-compose build --no-cache

# Remove volumes (clears database!)
docker-compose down -v
```

---

## 🔧 Configuration

### Environment Variables

Backend configuration is in `backend/.env.docker`:

```env
# Django
SECRET_KEY=your-secret-key
DEBUG=False
ALLOWED_HOSTS=backend,localhost,127.0.0.1

# Database
DB_ENGINE=postgresql
DB_NAME=ptt_db
DB_USER=ptt_user
DB_PASSWORD=ptt_password
DB_HOST=db
DB_PORT=5432

# CORS
CORS_ALLOWED_ORIGINS=http://localhost,http://127.0.0.1
```

### Database Configuration

Database settings in `docker-compose.yml`:

```yaml
environment:
  - POSTGRES_DB=ptt_db
  - POSTGRES_USER=ptt_user
  - POSTGRES_PASSWORD=ptt_password
```

---

## 🗄️ Database Management

### Run Migrations

```bash
make migrate
# Or
docker-compose exec backend python manage.py migrate
```

### Create Superuser

```bash
make superuser
# Or
docker-compose exec backend python manage.py createsuperuser
```

### Access Database

```bash
docker-compose exec db psql -U ptt_user -d ptt_db
```

### Backup Database

```bash
docker-compose exec db pg_dump -U ptt_user ptt_db > backup.sql
```

### Restore Database

```bash
cat backup.sql | docker-compose exec -T db psql -U ptt_user -d ptt_db
```

---

## 🧪 Testing

### Run Backend Tests

```bash
make test
# Or
docker-compose exec backend python manage.py test
```

### Health Checks

```bash
# Check backend health
curl http://localhost:8000/api/transform/operations/

# Check frontend health
curl http://localhost/

# Check all services
docker-compose ps
```

---

## 🐛 Troubleshooting

### Services Won't Start

```bash
# Check logs
docker-compose logs

# Check specific service
docker-compose logs backend

# Rebuild from scratch
docker-compose down -v
docker-compose build --no-cache
docker-compose up -d
```

### Database Connection Errors

```bash
# Wait for database to be ready
docker-compose up -d db
sleep 10
docker-compose up -d backend frontend

# Check database is running
docker-compose exec db pg_isready -U ptt_user
```

### Permission Errors

```bash
# Reset volumes
docker-compose down -v
docker volume prune -f
docker-compose up -d
```

### Port Already in Use

```bash
# Change ports in docker-compose.yml
ports:
  - "8080:80"      # Frontend
  - "8001:8000"    # Backend
  - "5433:5432"    # Database
```

---

## 🔄 Development vs Production

### Development Mode

For development, you can mount volumes for hot-reload:

```yaml
# docker-compose.override.yml
services:
  backend:
    volumes:
      - ./backend:/app
    environment:
      - DEBUG=True

  frontend:
    build:
      target: development
    volumes:
      - ./frontend/src:/app/src
```

### Production Mode

For production:

1. **Use secure secrets**
   ```bash
   # Generate new SECRET_KEY
   python -c 'from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())'
   ```

2. **Set DEBUG=False** in `.env.docker`

3. **Use environment-specific settings**
   ```bash
   docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
   ```

4. **Enable HTTPS** with nginx SSL configuration

---

## 📊 Monitoring

### View Logs

```bash
# All services
make logs

# Specific service
docker-compose logs -f backend

# Last 100 lines
docker-compose logs --tail=100
```

### Container Stats

```bash
docker stats
```

### Service Status

```bash
docker-compose ps
```

---

## 🔐 Security

### Change Default Passwords

1. Update `docker-compose.yml` database credentials
2. Update `backend/.env.docker` to match
3. Rebuild and restart:
   ```bash
   docker-compose down -v
   docker-compose up -d
   ```

### Generate New SECRET_KEY

```bash
docker-compose exec backend python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

---

## 🚢 Deployment

### Docker Hub

```bash
# Tag images
docker tag ptt_backend:latest yourusername/ptt-backend:latest
docker tag ptt_frontend:latest yourusername/ptt-frontend:latest

# Push to Docker Hub
docker push yourusername/ptt-backend:latest
docker push yourusername/ptt-frontend:latest
```

### Production Server

```bash
# On production server
git clone https://github.com/yourusername/ptt.git
cd ptt
cp backend/.env.docker.example backend/.env.docker
# Edit .env.docker with production values
docker-compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

---

## 📦 Volumes

### List Volumes

```bash
docker volume ls
```

### Inspect Volume

```bash
docker volume inspect ptt_postgres_data
```

### Backup Volume

```bash
docker run --rm -v ptt_postgres_data:/data -v $(pwd):/backup ubuntu tar czf /backup/postgres_backup.tar.gz /data
```

---

## 🎯 Next Steps

1. **Access the app**: http://localhost
2. **Create a user**: Register at /register
3. **Transform text**: Use the main interface
4. **Check API**: http://localhost:8000/api/
5. **Admin panel**: http://localhost:8000/admin/ (after creating superuser)

---

## 📞 Support

For issues:
1. Check logs: `make logs`
2. Restart services: `make restart`
3. Clean rebuild: `make clean && make build && make up`
