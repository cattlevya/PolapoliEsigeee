.PHONY: dev test lint seed fetch-data train evaluate

dev:
	@echo "Jalankan backend: cd services/api && uvicorn app.main:app --reload --port 8000"
	@echo "Jalankan frontend: cd apps/web && npm run dev"

test:
	cd services/api && pytest -v
	cd ml && pytest -v

lint:
	cd services/api && ruff check . && black --check .
	cd ml && ruff check . && black --check .
	cd apps/web && npm run lint && npx tsc --noEmit

seed:
	cd services/api && alembic upgrade head && python scripts/seed_posko.py

fetch-data:
	python ml/fetch_dataset.py

train:
	python ml/preprocess.py && python ml/train.py

evaluate:
	python ml/evaluate.py
