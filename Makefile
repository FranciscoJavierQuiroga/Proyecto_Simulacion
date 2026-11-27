.PHONY: install dev-backend dev-web build-web test lint up down docx

install:
	python3 -m venv .venv
	.venv/bin/pip install --upgrade pip
	.venv/bin/pip install -r requirements.txt
	cd web && npm ci

dev-backend:
	.venv/bin/uvicorn server.main:app --reload --host 127.0.0.1 --port 8000

dev-web:
	cd web && npm run dev

build-web:
	cd web && npm run build

test:
	.venv/bin/python -m pytest -q

lint:
	cd web && npm run lint

up:
	docker compose up --build

down:
	docker compose down

docx:
	.venv/bin/python scripts/make_docx.py
