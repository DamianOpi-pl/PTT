.PHONY: help build up down logs restart clean test

help:
	@echo "PTT Docker Commands"
	@echo "==================="
	@echo "make build      - Build all Docker images"
	@echo "make up         - Start all containers"
	@echo "make down       - Stop all containers"
	@echo "make logs       - View logs from all containers"
	@echo "make restart    - Restart all containers"
	@echo "make clean      - Stop containers and remove volumes"
	@echo "make test       - Run backend tests"
	@echo "make shell      - Access backend shell"
	@echo "make migrate    - Run database migrations"
	@echo "make superuser  - Create Django superuser"

build:
	docker compose build

up:
	docker compose up -d
	@echo "Waiting for services to be ready..."
	@sleep 10
	@echo "✅ Services started!"
	@echo "Frontend: http://localhost"
	@echo "Backend API: http://localhost:8000"

down:
	docker compose down

logs:
	docker compose logs -f

restart:
	docker compose restart

clean:
	docker compose down -v
	@echo "✅ Containers stopped and volumes removed"

test:
	docker compose exec backend python manage.py test

shell:
	docker compose exec backend python manage.py shell

migrate:
	docker compose exec backend python manage.py migrate

superuser:
	docker compose exec backend python manage.py createsuperuser
