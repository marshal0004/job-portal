.PHONY: help run dev test lint migrate seed clean

help: ## Show this help
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "\033[36m%-20s\033[0m %s\n", $$1, $$2}'

run: ## Run production server
	uvicorn app.main:app --host 0.0.0.0 --port 8000

dev: ## Run dev server with reload
	uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload

test: ## Run tests
	pytest -v --tb=short

test-cov: ## Run tests with coverage
	pytest -v --cov=app --cov-report=term-missing

migrate: ## Run Alembic migration
	alembic upgrade head

migration: ## Create new migration (usage: make migration msg="add table")
	alembic revision --autogenerate -m "$(msg)"

downgrade: ## Downgrade one migration
	alembic downgrade -1

seed: ## Seed dev data
	python scripts/seed_dev_data.py

clean: ## Clean generated files
	rm -f job_portal.db
	find . -type d -name __pycache__ -exec rm -rf {} + 2>/dev/null || true
	find . -type f -name "*.pyc" -delete 2>/dev/null || true

install: ## Install dependencies
	pip install -e ".[dev]"

docker-up: ## Start docker services
	docker-compose up -d

docker-down: ## Stop docker services
	docker-compose down
