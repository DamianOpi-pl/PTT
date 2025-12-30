# Deployment Guide

## Issue Fixed
The app was trying to connect to `localhost:8000` on the remote server, causing CORS errors and preventing operations from loading.

## What Changed

### Frontend (`frontend/src/services/api.js`)
- Changed API base URL from `http://localhost:8000/api` to `/api` (relative URL)
- This allows nginx proxy to correctly route API requests in production
- In development, Vite proxy handles the routing
- In production, nginx proxy (configured in `nginx.conf`) handles the routing

### Backend (`backend/config/settings.py`)
- Updated CORS settings to allow all origins by default
- This makes deployment more flexible
- Can be restricted by setting `CORS_ALLOW_ALL=False` in `.env` file

## How to Redeploy on Remote Server

### Option 1: Using Docker (Recommended)
```bash
# Stop existing containers
docker compose down

# Rebuild images with the changes
docker compose build

# Start containers
docker compose up -d

# Check logs to verify everything is working
docker compose logs -f
```

### Option 2: Using Makefile
```bash
# Stop, rebuild, and restart
make down
make build
make up

# Check status
make logs
```

### Verify Deployment
1. Open browser to `http://YOUR_SERVER_IP`
2. Operations should now be visible
3. Check browser console - no CORS errors should appear
4. Test a transformation to confirm API connection works

## Architecture Overview

### Development Mode
```
Browser → Vite Dev Server (localhost:5173) → Proxy → Django (localhost:8000)
```

### Production Mode (Docker)
```
Browser → nginx (port 80) → Proxy (/api/*) → Django Backend (backend:8000)
                          → Static Files (/*)
```

### Key Files
- `frontend/nginx.conf` - nginx proxy configuration (routes `/api/` to backend)
- `frontend/vite.config.js` - Vite dev proxy configuration
- `docker-compose.yml` - Container orchestration
- `backend/config/settings.py` - Django CORS settings

## Troubleshooting

### Operations still not loading
1. Check backend is running: `docker compose ps`
2. Check backend logs: `docker compose logs backend`
3. Verify backend responds: `curl http://localhost:8000/api/transform/operations/`
4. Check frontend logs: `docker compose logs frontend`

### CORS errors persist
1. Ensure you rebuilt the frontend image: `docker compose build frontend`
2. Check nginx is proxying: `docker compose exec frontend cat /etc/nginx/conf.d/default.conf`
3. Restart containers: `docker compose restart`

### Backend not accessible
1. Check backend health: `docker compose exec backend curl http://localhost:8000/api/transform/operations/`
2. Verify database connection: `docker compose logs db`
3. Check environment variables: `docker compose exec backend env | grep CORS`
