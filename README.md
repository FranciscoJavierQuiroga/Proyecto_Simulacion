# LEEME — Cúpula de Hierro Naval (aplicación web)

Simulación de los subsistemas de **defensa**, **ataque** y **ambiente** de una cúpula de hierro
naval, con máquina de estados de amenazas, modo determinístico/estocástico y Monte Carlo.

- **Asignatura:** Simulación de Computadores
- **Programa:** Ingeniería de Sistemas y Computación
- **Docente:** Juan Camilo González Silva
- **Integrantes:** _(completar nombres)_
- **Repositorio / código fuente:** _(completar enlace al repositorio GitHub)_
- **Aplicación desplegada:** _(completar URL pública; debe seguir activa hasta la sustentación)_
- **Fecha:** _(completar)_

> La rúbrica permite entregar una **aplicación web desplegada y accesible**. El enlace público
> debe permanecer activo desde la entrega hasta la sustentación.

---

## 1. Requisitos

- Navegador con **WebGL 2** (Chrome, Edge o Firefox recientes).
- **Opción A (recomendada):** Docker 24+ y Docker Compose v2.
- **Opción B (código fuente):** Python 3.12+ (probado con 3.14) y Node.js 20+ (probado con 24/26).
- No se requiere IDE ni compilar el motor.

---

## 2. Ejecución rápida con Docker

```bash
docker compose up --build
```

Abrir **http://localhost:8000**. Un solo servicio sirve la API y el frontend compilado (mismo origen).

---

## 3. Ejecución desde el código fuente

```bash
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
npm --prefix web ci
```

En dos terminales:

```bash
# terminal 1: API
.venv/bin/uvicorn server.main:app --reload --port 8000

# terminal 2: frontend de desarrollo
npm --prefix web run dev
```

Abrir **http://localhost:5173** (Vite redirige `/api` al puerto 8000).

Alternativa de producción local (un solo origen):

```bash
npm --prefix web run build
.venv/bin/uvicorn server.main:app --port 8000
```

Abrir **http://localhost:8000**.

Con `make`: `make install`, `make dev-backend`, `make dev-web`.

---

## 4. Corrida de ejemplo

1. En **Escenario**, verifica la escena 3D y el HUD (tiempo, modo, semilla, `N_a`, estados e
   interceptores en vuelo).
2. Cambia `N_a` a **20**, el inventario de interceptores a **16**, selecciona **Estocástico** y pulsa
   **Aplicar y simular**.
3. Reproduce con play/pausa, velocidad 1x/2x/5x o arrastra la línea de tiempo. Observa el registro de
   eventos y el radar 2D.
4. Ve a **Monte Carlo** y pulsa **30 corridas / nivel** para la demo (o **100** para el informe).
   Revisa la tabla con IC, las gráficas y la sensibilidad; exporta CSV/JSON.
5. Ve a **Validación** para la tabla de convergencia y el Δt recomendado.
6. **Guardar JSON** y **Cargar JSON** permiten reutilizar la configuración sin recompilar.

También por consola:

```bash
python -m sim.validation
python main.py --cli --mode deterministic --na 5
python main.py --mc --runs 100 --out output --sensitivity
python -m pytest -q
```

---

## 5. Controles de la aplicación

- **Pestañas:** Escenario, Monte Carlo, Validación, Ayuda.
- **Reproducción:** play/pausa, reiniciar, línea de tiempo con marcas de eventos y velocidad 1x/2x/5x.
- **Cámara:** orbital con el mouse; presets *Cine*, *Cenital*, *Persec.* y *Seguir* (sigue la
  amenaza seleccionada). La cámara de impacto se puede desactivar desde la barra inferior.
- **Selección:** haz clic en un misil de la escena 3D o en un punto del radar 2D. El panel
  **Inspector** muestra velocidad, altitud, distancia, TTI, interceptor asignado e inventario.
- **Calidad gráfica:** Alta/Media/Baja (para GPUs integradas).
- **Teclado:** `Espacio` pausa/reanuda, `R` reinicia, `F` sigue la amenaza seleccionada,
  `C` vuelve a la cámara cinematográfica y `Esc` quita la selección.
- **Panel de control:** `N_a`, semilla, `TTI max`, `R_kill`, interceptores, salva, viento y oleaje,
  además del modo determinístico/estocástico. Las secciones son plegables.
- **Radar 2D**, **registro de eventos** e **inspector** complementan la escena 3D sin etiquetas
  flotantes sobre la simulación.

La escena 3D no dibuja etiquetas sobre los misiles: la identificación se hace por color de estado
en las estelas, el radar 2D, el HUD, el inspector y la línea de tiempo. Los impactos producen una
bola de fuego, columna de agua, chispas, escombros, sacudida de cámara y daño persistente en el
buque (fuego, humo y escora).

---

## 6. Configuración sin recompilar

- Los parámetros están en `configs/default.json` y en el panel de la aplicación.
- **Aplicar y simular** recalcula el escenario con los nuevos valores.
- **Guardar JSON** / **Cargar JSON** exporta e importa la configuración resuelta.
- La API es *stateless*: la configuración viaja en cada petición.

---

## 7. Estructura y API

```
sim/        motor Python (RK4, ambiente, radar, control de fuego, interceptor, estados, MC, validación)
server/     FastAPI (schemas, jobs asíncronos, endpoints, caché de resultados)
web/        React + TypeScript + Vite + Three.js + ECharts
configs/    default.json
tests/      motor + API
docs/       documento, figuras y guion de sustentación
```

Endpoints principales:

- `GET /api/health`
- `GET /api/config/default`
- `POST /api/simulate`
- `POST /api/jobs` y `GET /api/jobs/{id}`
- `GET /api/validation`
- `GET /api/cache/montecarlo`

Los resultados precalculados del informe están en `server/data/montecarlo.json`.

---

## 8. Pruebas

```bash
python -m pytest -q
cd web && npm run typecheck && npm run lint && npm run build
```

Para regenerar las figuras y el PDF del documento:

```bash
pip install -r requirements-dev.txt
python scripts/make_figures.py
python scripts/make_pdf.py
```

---

## 9. Despliegue

- El `Dockerfile` es multi-etapa: compila el frontend y sirve todo con FastAPI en un solo origen.
- Si separas frontend y API, define `VITE_API_BASE` al compilar y habilita CORS.
- Cualquier host con Docker o Python 3.12+ sirve; el Monte Carlo es CPU-bound (100 corridas por nivel
  con sensibilidad tardan aproximadamente 3–4 min). Ejecuta **un solo worker** (`--workers 1`)
  porque los jobs se guardan en memoria; si necesitas escalar, usa almacenamiento compartido.
- Verifica `GET /api/health` y la URL pública antes de entregar.

---

## 10. Solución de problemas

- **“Sin conexión”:** el backend no está en el puerto 8000. Prueba
  `curl http://localhost:8000/api/health`.
- **Escena 3D negra:** WebGL 2 deshabilitado o driver desactualizado; usa Chrome/Edge y baja la
  calidad gráfica.
- **Monte Carlo lento:** usa 30 corridas para la demo y 100 para el informe.
- **Puerto ocupado:** cambia `--port` en uvicorn y el proxy en `web/vite.config.ts`.
- **Docker:** el primer build descarga dependencias y requiere conexión a internet.

---

## 11. Declaración de uso de herramientas de IA

_(Describir qué partes se apoyaron con IA —redacción de borradores, generación de código base,
revisión— y cómo se verificaron: pruebas unitarias, validación numérica, revisión manual y
sustentación. El estudiante asume la responsabilidad de todo el contenido.)_
