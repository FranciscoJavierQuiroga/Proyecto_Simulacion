# Cúpula de Hierro Naval · Frontend

Aplicación React + TypeScript + Vite + Three.js que consume la API FastAPI del motor de
simulación (`../sim`).

## Desarrollo

```bash
npm ci
npm run dev        # http://localhost:5173 con proxy /api -> 127.0.0.1:8000
```

El backend debe estar en el puerto 8000 (`make dev-backend` desde la raíz).

## Build

```bash
npm run build      # genera dist/ que FastAPI sirve en producción
npm run typecheck
npm run lint
```

## Variables de entorno

- `VITE_API_BASE`: URL del backend si el frontend se sirve desde otro origen. Por defecto se
  usa el mismo origen (`/api`).
